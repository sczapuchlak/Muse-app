import {useEffect,useRef,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {Routine} from '@/lib/routines/model';
/** Owner-scoped recovery. A server routine is never silently replaced by a local draft. */
export function useEditorDraft(owner:string,id:string,draft:Routine|null){
 const key=`muse.routines.editor.${owner}.${id}`;
 const [recovery,setRecovery]=useState<Routine|null>(null),[ready,setReady]=useState(false),[error,setError]=useState('');
 const stopped=useRef(false),baseline=useRef(''),pending=useRef<string|null>(null),queue=useRef(Promise.resolve());
 if(draft&&!baseline.current)baseline.current=JSON.stringify(draft);
 const enqueue=(operation:()=>Promise<void>)=>{queue.current=queue.current.then(operation).catch(()=>setError('The local draft could not be kept.'));return queue.current;};
 const flush=()=>{const value=pending.current;pending.current=null;if(value&&!stopped.current)void enqueue(()=>AsyncStorage.setItem(key,value));};
 useEffect(()=>{let live=true;stopped.current=false;setReady(false);void AsyncStorage.getItem(key).then(raw=>{if(!live)return;try{const value=raw?JSON.parse(raw):null;if(value&&typeof value.id==='string'&&typeof value.name==='string'&&['sequence','activity'].includes(value.kind)&&Array.isArray(value.steps)&&value.steps.length<=200)setRecovery(value);}catch{}setReady(true);}).catch(()=>{if(live){setReady(true);setError('The local draft could not be opened.');}});return()=>{live=false;flush();};},[key]);
 useEffect(()=>{if(!ready||recovery||!draft||stopped.current)return;const value=JSON.stringify(draft);pending.current=value===baseline.current?null:value;const timer=setTimeout(flush,400);return()=>clearTimeout(timer);},[key,ready,recovery,draft]);
 return {recovery,error,restore:()=>{const saved=recovery;setRecovery(null);return saved;},discard:async()=>{pending.current=null;await enqueue(()=>AsyncStorage.removeItem(key));setRecovery(null);},saved:async()=>{stopped.current=true;pending.current=null;await enqueue(()=>AsyncStorage.removeItem(key));setRecovery(null);}};
}
