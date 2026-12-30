"use client";
import {createContext,useContext,useEffect,useId,useMemo,useRef,useState,type RefObject} from 'react';
import {GlassPopover} from './GlassPopover';
import {MuseIcon} from './MuseIcon';
import {MuseChoiceMenu} from './MuseChoiceMenu';
import {changeEmojiDraft} from '@/lib/daily-expression';
import './EmojiPicker.css';

type Emoji={unicode:string;label:string;group?:number;tags?:string[];skins?:Emoji[]};
type Vocabulary={items:Emoji[];groups:{id:number;label:string}[]};
type MultiSelection={values:string[];onChange:(values:string[])=>void;onConfirm:()=>void;initialIndex?:number};
let vocabulary:Promise<Vocabulary>|undefined;
const glyphCache=new Map<string,boolean>();
function canRenderEmoji(emoji:string){
 if(glyphCache.has(emoji))return glyphCache.get(emoji)!;
 const canvas=document.createElement('canvas');canvas.width=96;canvas.height=96;
 const context=canvas.getContext('2d');if(!context)return true;
 context.font='48px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
 context.textBaseline='middle';
 function pixels(value:string){context!.clearRect(0,0,96,96);context!.fillText(value,4,48);return context!.getImageData(0,0,96,96).data;}
 try{const actual=pixels(emoji),missing=pixels('\u{10FFFF}');let ink=false,same=true;for(let i=3;i<actual.length;i+=4){if(actual[i])ink=true;if(actual[i]!==missing[i]||actual[i-1]!==missing[i-1])same=false;}const supported=ink&&!same;glyphCache.set(emoji,supported);return supported;}catch{return true;}
}
/** Shared pages arrive finished, so they show the emoji straight away and only fall back if the device can't draw it. */
export const EmojiRightAway=createContext(false);
export function EmojiGlyph({value}:{value:string}){const now=useContext(EmojiRightAway);const [result,setResult]=useState<{value:string;supported:boolean}|null>(null);useEffect(()=>{const frame=requestAnimationFrame(()=>setResult({value,supported:canRenderEmoji(value)}));return()=>cancelAnimationFrame(frame);},[value]);const supported=result?.value===value?result.supported:now;return <span className={supported?'muse-emoji-glyph':'muse-emoji-fallback'} aria-hidden="true" title={supported?undefined:'Emoji unavailable on this device'}>{supported?value:'✦'}</span>;}
function loadVocabulary(){return vocabulary??=Promise.all([import('emojibase-data/en/compact.json'),import('emojibase-data/en/messages.json')]).then(([data,messages])=>({items:(data.default as Emoji[]).flatMap(item=>item.group===undefined||item.group===2?[]:[item,...(item.skins??[])]),groups:messages.default.groups.filter(group=>group.order!==2).map(group=>({id:group.order,label:group.message}))})).catch(error=>{vocabulary=undefined;throw error;});}

function EmojiResults({onSelect,onClose,selection}:{onSelect?:(emoji:string)=>void;onClose:()=>void;selection?:MultiSelection}){
 const searchId=useId(),[active,setActive]=useState<string|null>(null),[replacing,setReplacing]=useState<number|null>(selection?.initialIndex??null);
 const [data,setData]=useState<Vocabulary|null>(null),[query,setQuery]=useState(''),[group,setGroup]=useState('all'),[limit,setLimit]=useState(120),[error,setError]=useState(false);
 useEffect(()=>{let mounted=true;loadVocabulary().then(value=>{if(mounted)setData(value);}).catch(()=>{if(mounted)setError(true);});return()=>{mounted=false;};},[]);
 const filtered=useMemo(()=>data?.items.filter(item=>(group==='all'||String(item.group)===group)&&`${item.label} ${(item.tags??[]).join(' ')} ${item.unicode}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))??[],[data,group,query]);
 const shown=filtered.slice(0,limit),available=(emoji:string)=>!selection||replacing!==null||selection.values.length<3||selection.values.includes(emoji),activeEmoji=shown.some(item=>item.unicode===active&&available(item.unicode))?active:shown.find(item=>available(item.unicode))?.unicode;
 function select(emoji:string){if(selection){selection.onChange(changeEmojiDraft(selection.values,emoji,replacing));setReplacing(null);}else{onSelect?.(emoji);onClose();}}
 return <>
  {selection&&<div className="muse-emoji-selection"><div className="muse-emoji-selection-heading"><span className="editor-label">Your three</span><span className="small-label" role="status">{selection.values.length}/3 selected</span></div><ol>{selection.values.map((emoji,index)=><li key={index}><button type="button" className="muse-emoji-trigger muse-edge" aria-pressed={replacing===index} aria-label={`Replace selected emoji ${index+1}: ${emoji}`} onClick={()=>setReplacing(index)}><EmojiGlyph value={emoji}/></button><button className="muse-emoji-clear text-button" type="button" aria-label={`Remove selected emoji ${index+1}`} onClick={()=>{selection.onChange(selection.values.filter((_,i)=>i!==index));setReplacing(null);}}><MuseIcon name="close" size={12}/></button></li>)}</ol><p className="small-label">{replacing!==null?`Choose a replacement for emoji ${replacing+1}.`:selection.values.length===3?'Choose a selected emoji to replace, or remove one.':'Choose up to three. Changes apply when you choose Done.'}</p></div>}
  <div className="muse-emoji-controls"><div className="muse-emoji-find"><label className="editor-label" htmlFor={searchId}>Find an emoji</label><input id={searchId} className="muse-emoji-search" aria-label="Search emojis" type="search" placeholder="Search emojis" value={query} onChange={event=>{setQuery(event.target.value);setLimit(120);}}/></div>
  <MuseChoiceMenu label="Emoji category" valueLabel={group==='all'?'All categories':data?.groups.find(item=>String(item.id)===group)?.label??'Category'} options={[{id:'all',label:'All categories'},...(data?.groups.map(item=>({id:String(item.id),label:item.label}))??[])]} selectedIds={[group]} onSelect={value=>{setGroup(value);setLimit(120);}}/></div>
  <div className="muse-emoji-results" aria-label="Emoji results" onKeyDown={event=>{const grid=event.currentTarget.querySelector('.muse-emoji-grid'),columns=grid?getComputedStyle(grid).gridTemplateColumns.split(' ').length:1;const step=event.key==='ArrowRight'?1:event.key==='ArrowLeft'?-1:event.key==='ArrowDown'?columns:event.key==='ArrowUp'?-columns:0;if(!step&&event.key!=='Home'&&event.key!=='End')return;const buttons=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-emoji]:not(:disabled)')),index=buttons.indexOf(document.activeElement as HTMLButtonElement);if(index<0)return;event.preventDefault();buttons[event.key==='Home'?0:event.key==='End'?buttons.length-1:Math.max(0,Math.min(buttons.length-1,index+step))]?.focus();}}>
   {!data?<p className="small-label" role="status">{error?'Emoji names could not load. Close and try again.':'Opening the emoji library…'}</p>:<><div className="muse-emoji-grid">{shown.map(item=><button data-emoji tabIndex={item.unicode===activeEmoji?0:-1} disabled={!available(item.unicode)} aria-pressed={selection?selection.values.includes(item.unicode):undefined} onFocus={()=>setActive(item.unicode)} key={item.unicode} type="button" className="muse-emoji-option muse-edge" aria-label={item.label} title={item.label} onClick={()=>select(item.unicode)}><EmojiGlyph value={item.unicode}/></button>)}</div>{!filtered.length&&<p className="small-label">No matching emojis. Try another name.</p>}{filtered.length>limit&&<button className="text-button" type="button" onClick={()=>setLimit(value=>value+120)}>Show more ({filtered.length-limit} remaining)</button>}</>}
  </div>
  {selection?<div className="popover-footer muse-emoji-footer"><button type="button" className="muse-button" onClick={onClose}>Cancel</button><button type="button" className="muse-button button-primary" onClick={selection.onConfirm}>Done</button></div>:<p className="small-label muse-emoji-credit">Native emoji · appearance depends on your device.</p>}
 </>;
}

type EmojiPickerProps={open:boolean;anchorRef:RefObject<HTMLElement|null>;onClose:()=>void;label?:string}&({mode?:'single';onSelect:(emoji:string)=>void}|{mode:'multiple';values:string[];onChange:(values:string[])=>void;onConfirm:()=>void;initialIndex?:number});
export function EmojiPicker(props:EmojiPickerProps){const id=useId();return <GlassPopover id={id} open={props.open} anchorRef={props.anchorRef} onClose={props.onClose} label={props.label??'Choose an emoji'} width={400} scrollMode="content"><EmojiResults onClose={props.onClose} onSelect={props.mode==='multiple'?undefined:props.onSelect} selection={props.mode==='multiple'?{values:props.values,onChange:props.onChange,onConfirm:props.onConfirm,initialIndex:props.initialIndex}:undefined}/></GlassPopover>;}
export function EmojiButton({value,onChange,label}:{value:string|null;onChange:(value:string|null)=>void;label:string}){const anchor=useRef<HTMLButtonElement>(null),[open,setOpen]=useState(false);return <span className="muse-emoji-button-group"><button ref={anchor} className="muse-emoji-trigger muse-edge" type="button" title={label} aria-label={value?`${label}: ${value}`:label} aria-expanded={open} aria-haspopup="dialog" onClick={()=>setOpen(value=>!value)}>{value?<EmojiGlyph value={value}/>:<MuseIcon name="plus" size={15}/>}</button>{value&&<button className="muse-emoji-clear text-button" type="button" title="Clear emoji" aria-label={`Clear ${label.toLowerCase()}`} onClick={()=>onChange(null)}>×</button>}<EmojiPicker open={open} anchorRef={anchor} onClose={()=>{setOpen(false);anchor.current?.focus();}} onSelect={onChange} label={label}/></span>;}
