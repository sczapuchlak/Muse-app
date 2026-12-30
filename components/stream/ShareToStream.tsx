"use client";
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import type {StreamCategory,StreamSourceKind} from '@/lib/stream/model';
import {MuseIcon} from '../MuseIcon';
import {isHidden} from '@/lib/module-visibility';
import {StreamEnvContext} from './StreamContext';
import {StreamComposer} from './StreamComposer';
import {useStreamEnvironment} from './Stream';
import './Stream.css';

function ShareDialogBody({kind,id,category,onDone}:{kind:StreamSourceKind;id:string;category?:StreamCategory;onDone:(message:string)=>void}){
 const {me,env}=useStreamEnvironment();
 if(me===undefined)return <p className="small-label" role="status">Opening Stream…</p>;
 if(!env)return <p className="small-label">Sharing to Stream starts with a profile. <Link href="/profile">Create my profile</Link></p>;
 return <StreamEnvContext.Provider value={env}><StreamComposer initial={{kind,id,category}} autoFocus onCancel={()=>onDone('')}
  onPublished={post=>onDone(post.audience==='private'?'Saved to Stream, just for you.':'Shared to Stream.')}/></StreamEnvContext.Provider>;
}

/**
 * Optional "Share to Stream" for a record that is already saved privately. Opens the composer over the current page,
 * so the person never loses their place; nothing is shared until they choose details, audience, preview and publish.
 */
type ShareProps={kind:StreamSourceKind;id:string;category?:StreamCategory;label?:string;className?:string};
/** While Stream is hidden (lib/module-visibility), no module offers to share into it. */
export function ShareToStream(props:ShareProps){return isHidden('stream')?null:<ShareToStreamButton {...props}/>;}
function ShareToStreamButton({kind,id,category,label='Share to Stream',className='muse-button muse-edge'}:ShareProps){
 const dialog=useRef<HTMLDialogElement>(null);const [open,setOpen]=useState(false);const [notice,setNotice]=useState('');
 // The dialog lives at the page root, so a share opened from inside another dialog (book details, a ritual editor…)
 // is centred and never inherits that dialog's form styles.
 const [host,setHost]=useState<HTMLElement|null>(null);useEffect(()=>{const t=window.setTimeout(()=>setHost(document.body),0);return ()=>window.clearTimeout(t);},[]);
 const close=(message:string)=>{dialog.current?.close();setOpen(false);setNotice(message);};
 return <>
  <button type="button" className={className} onClick={()=>{setNotice('');setOpen(true);requestAnimationFrame(()=>dialog.current?.showModal());}}><MuseIcon name="sparkle" size={15}/>{label}</button>
  {notice&&<span className="small-label" role="status">{notice} <Link href="/stream">Open Stream</Link></span>}
  {host&&createPortal(<dialog ref={dialog} className="muse-stream-dialog" aria-label="Share to Stream" onClose={e=>{e.stopPropagation();setOpen(false);}} onCancel={e=>{e.stopPropagation();setOpen(false);}} onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
   <div className="muse-stream-dialog-head"><h2 className="type-heading">Share to Stream</h2><button type="button" className="muse-icon-button" aria-label="Close" onClick={()=>close('')}><MuseIcon name="close" size={18}/></button></div>
   {open&&<ShareDialogBody kind={kind} id={id} category={category} onDone={close}/>}
  </dialog>,host)}
 </>;
}
