import {NextResponse,type NextRequest} from 'next/server';
import {privateResponse} from '@/lib/auth/http';
import {lookupRequest} from '@/lib/books/route-guard';
import {coverHostAllowed} from '@/lib/books/cover-hosts';

const MAX_BYTES=6*1024*1024,TYPES=/^image\/(jpeg|png|webp|gif|avif)$/;
const fail=(error:string,status:number)=>privateResponse(NextResponse.json({error},{status}));

/**
 * A book cover, fetched for the signed-in reader so a share card drawn on their device can include it (a cover drawn
 * straight from another site can't be saved from a canvas). Only known cover hosts, only https, only images, size
 * capped; each redirect is checked against the same list. Nothing is stored.
 */
export async function POST(request:NextRequest){
 const ready=await lookupRequest(request);if('error' in ready)return ready.error;
 let url=typeof ready.body.url==='string'?ready.body.url.trim():'';
 try{
  for(let hop=0;hop<4;hop++){
   if(!coverHostAllowed(url))return fail('That cover can’t be used in a share card.',400);
   const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(8000),headers:{accept:'image/*'}});
   if(response.status>=300&&response.status<400){const next=response.headers.get('location');if(!next)break;url=new URL(next,url).toString();continue;}
   const type=(response.headers.get('content-type')??'').split(';')[0].trim().toLowerCase();
   if(!response.ok||!TYPES.test(type))return fail('The cover couldn’t be loaded.',502);
   if(Number(response.headers.get('content-length')??0)>MAX_BYTES)return fail('That cover is too large.',413);
   const bytes=await response.arrayBuffer();if(bytes.byteLength>MAX_BYTES)return fail('That cover is too large.',413);
   return privateResponse(new NextResponse(bytes,{headers:{'content-type':type,'cache-control':'private, max-age=3600'}}));
  }
  return fail('The cover couldn’t be loaded.',502);
 }catch{return fail('The cover couldn’t be loaded.',502);}
}
