'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {MuseModal} from '@/components/MuseModal';
import './ShareBookCard.css';
import {MuseIcon} from '@/components/MuseIcon';
import {MuseChoiceMenu} from '@/components/MuseChoiceMenu';
import type {Book,ReadingSession} from '@/lib/whimsy/models';
import {cardFileName,drawFinishCard,finishCardFor,finishTemplates,loadCover,readCardTheme,shareableReads,type CardTheme,type FinishTemplate} from '@/lib/books/finish-card';

const templateKey='muse.shareCard.template';
const readTemplate=():FinishTemplate=>{try{const v=localStorage.getItem(templateKey);return finishTemplates.some(t=>t.id===v)?v as FinishTemplate:'starlight';}catch{return 'starlight';}};

/**
 * Share a book to an Instagram Story (Dec 4): a finished read, or the read in progress. Four templates in the current
 * theme; the image is made on this device, and Share hands it to the phone's share sheet (Instagram → Story).
 * Nothing is uploaded or saved by Muse.
 */
export function ShareBookCard({book,sessions,today,onClose}:{book:Book;sessions:ReadingSession[];today:string;onClose:()=>void}){
 const reads=useMemo(()=>shareableReads(book),[book]);
 const [readId,setReadId]=useState(reads[0]?.id),[template,setTemplate]=useState<FinishTemplate>(readTemplate);
 const [theme,setTheme]=useState<CardTheme|null>(null),[cover,setCover]=useState<ImageBitmap|null|undefined>(undefined);
 const [status,setStatus]=useState<'drawing'|'ready'|'shared'|'saved'|'error'>('drawing');
 const canvas=useRef<HTMLCanvasElement>(null),file=useRef<File|null>(null);
 const read=reads.find(r=>r.id===readId)??reads[0];
 const card=useMemo(()=>read?finishCardFor(book,sessions,read,today):null,[book,sessions,read,today]);
 const canShare=typeof navigator!=='undefined'&&typeof navigator.canShare==='function';

 useEffect(()=>{let live=true;void (document.fonts?.ready??Promise.resolve()).then(()=>{if(live)setTheme(readCardTheme());});return ()=>{live=false;};},[]);
 useEffect(()=>{let live=true;void loadCover(book.coverUrl).then(img=>{if(live)setCover(img);});return ()=>{live=false;};},[book.coverUrl]);
 useEffect(()=>{try{localStorage.setItem(templateKey,template);}catch{/* the choice still holds for this visit */}},[template]);
 // Draw, then keep the PNG ready: iPhone Safari only opens the share sheet straight from the tap.
 useEffect(()=>{const el=canvas.current;if(!el||!card||!theme||cover===undefined)return;let live=true;
  drawFinishCard(el,card,template,cover,theme);file.current=null;
  el.toBlob(blob=>{if(!live)return;if(!blob){setStatus('error');return;}file.current=new File([blob],cardFileName(card,template),{type:'image/png'});setStatus('ready');},'image/png');
  return ()=>{live=false;};},[card,template,cover,theme]);

 async function share(){const f=file.current;if(!f)return;
  if(canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:book.title});setStatus('shared');}catch(e){if((e as Error).name!=='AbortError')setStatus('error');}return;}
  save();}
 function save(){const f=file.current;if(!f)return;const url=URL.createObjectURL(f),a=document.createElement('a');a.href=url;a.download=f.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);setStatus('saved');}

 const busy=status==='drawing'||!file.current;
 return <MuseModal id="book-share-card" label="Share this book" title={card?.state==='reading'?'Share where you are':'Share this book'} returnFocus={null} onClose={onClose} size="tall">
  <div className="muse-books-dialog muse-share-card">
   <div className="muse-share-card-preview"><canvas ref={canvas} role="img" aria-label={card?`${finishTemplates.find(t=>t.id===template)!.label} card for ${card.title}`:'Share card'}/>{busy&&<span className="muse-share-card-wait" role="status">Making your card…</span>}</div>
   <div className="muse-share-card-side">
    {reads.length>1&&<div className="muse-share-card-read"><span className="small-label">Which read</span><MuseChoiceMenu label="Which read" valueLabel={read?.open?'Reading now':`Read ${read?.number}`} options={reads.map(r=>({id:r.id,label:r.open?'Reading now':`Read ${r.number}${r.finishedOn?` · finished ${new Intl.DateTimeFormat('en-US',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(`${r.finishedOn}T12:00:00Z`))}`:''}`}))} selectedIds={read?[read.id]:[]} onSelect={setReadId}/></div>}
    <div className="muse-share-card-templates" role="radiogroup" aria-label="Template">{finishTemplates.map(t=><button key={t.id} type="button" role="radio" aria-checked={template===t.id} onClick={()=>setTemplate(t.id)}><strong>{t.label}</strong><small>{t.note}</small></button>)}</div>
    <p className="small-label">Colours follow your theme. {card?.state==='reading'?'Progress, sessions and time so far':'Pages, sessions, time read, your rating and emojis'} are on it; your review isn’t.{!book.coverUrl?' No cover saved, so the card draws one.':cover===null?' The cover couldn’t be loaded, so the card draws one.':''}</p>
    <div className="muse-books-actions"><button type="button" className="muse-button button-primary" disabled={busy} onClick={()=>void share()}><MuseIcon name="share" size={16}/>Share</button><button type="button" className="muse-button" disabled={busy} onClick={save}>Save image</button>
     <span role="status" className="small-label">{status==='shared'?'Shared ✦':status==='saved'?'Saved to your device.':status==='error'?'Couldn’t make the image. Try again.':''}</span></div>
    {canShare&&<p className="small-label muse-share-card-hint">On your phone: Share → Instagram → Story.</p>}
   </div>
  </div>
 </MuseModal>;
}
