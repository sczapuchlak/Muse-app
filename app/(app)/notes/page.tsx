import {Suspense} from 'react';
import {redirect} from 'next/navigation';
import {Notes} from '@/components/notes/Notes';
export const metadata={title:'Sticky Notes · Muse'};
/** Spaces moved to its own destination (Spaces 2.0): old `/notes?view=lists` links, with any open space, land there. */
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const q=await searchParams,one=(k:string)=>{const v=q[k];return typeof v==='string'?v:undefined;};
 if(one('view')==='lists'||one('view')==='spaces'){const next=new URLSearchParams();const list=one('list');if(list)next.set('list',list);redirect(next.size?`/spaces?${next}`:'/spaces');}
 return <Suspense fallback={null}><Notes/></Suspense>;
}
