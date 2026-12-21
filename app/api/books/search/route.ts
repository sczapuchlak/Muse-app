import {NextResponse,type NextRequest} from 'next/server';
import {privateResponse} from '@/lib/auth/http';
import {bookLookup} from '@/lib/books/service';
import {lookupRequest} from '@/lib/books/route-guard';

export async function POST(request:NextRequest){
 try{
  const ready=await lookupRequest(request);if('error' in ready)return ready.error;
  const query=typeof ready.body.query==='string'?ready.body.query.trim():'';
  if(query.length<2||query.length>120)return privateResponse(NextResponse.json({error:'Enter at least two characters of a title, author, or ISBN.'},{status:400}));
  const page=typeof ready.body.page==='number'&&Number.isInteger(ready.body.page)&&ready.body.page>=0&&ready.body.page<5?ready.body.page:0;
  return ready.respond(await bookLookup.search(query,page));
 }catch{return privateResponse(NextResponse.json({error:'Book search is unavailable right now. You can still add your book manually.'},{status:503}));}
}
