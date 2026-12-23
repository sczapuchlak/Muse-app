'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {DEFAULT_PAGE_SIZE,DEFAULT_ROWS,pageAfterResize,pageWindow,parsePage,parsePageSize,parseRows,rowsForSize,type PageSize,type RowChoice} from '@/lib/collections/pagination';

const readStored=(key?:string):PageSize=>{if(!key||typeof window==='undefined')return DEFAULT_PAGE_SIZE;try{return parsePageSize(localStorage.getItem(key));}catch{return DEFAULT_PAGE_SIZE;}};
const readStoredRaw=(key?:string):string|null=>{if(!key||typeof window==='undefined')return null;try{return localStorage.getItem(key);}catch{return null;}};
const writeStored=(key:string|undefined,size:number)=>{if(!key)return;try{localStorage.setItem(key,String(size));}catch{/* the size is only a per-device convenience */}};

/**
 * Page and page size for a long list. The page belongs to the filters that produced it: when `resetKey`
 * changes (search, filters, sort) the list returns to page 1, and a result that shrinks never strands the reader
 * past its last page. With `url`, `?page=` and `?size=` follow the list (replaceState, so history is not
 * flooded) which is what lets Back from a Book restore exactly where the reader was. `ready` holds the URL
 * untouched until the records have loaded, so a refresh never overwrites a deep link with page 1.
 *
 * Whole rows: when `columns` is given (a gallery grid) the page is `rows × columns` cards, `?rows=` replaces
 * `?size=`, and a width change that alters the column count keeps the first card the reader was looking at.
 * `columns: null` means a gallery not measured yet; the list size stands in until it is. An earlier per-page
 * choice with no saved row count becomes the nearest number of rows once the columns are known.
 */
export function usePagination({total,resetKey,ready=true,url=false,sizeStorageKey,columns,rowsStorageKey}:{total:number;resetKey:string;ready?:boolean;url?:boolean;sizeStorageKey?:string;/** the gallery's measured column count; undefined for a plain list */ columns?:number|null;rowsStorageKey?:string}){
 const [firstKey]=useState(resetKey);
 const [state,setState]=useState(()=>{
  const params=typeof window==='undefined'||!url?null:new URLSearchParams(window.location.search);
  const rows=parseRows(params?.get('rows'))??parseRows(readStoredRaw(rowsStorageKey));
  // A size from before whole rows (a saved choice or an old ?size= link) converts once the columns are measured.
  const legacy=rows===null?(params?.get('size')??readStoredRaw(sizeStorageKey)):null;
  return {key:firstKey,page:parsePage(params?.get('page')),size:parsePageSize(params?.get('size'),readStored(sizeStorageKey)),rows:rows as RowChoice|null,legacy:legacy?parsePageSize(legacy):null};
 });
 const gallery=columns!==undefined,measured=typeof columns==='number'&&columns>0;
 const rows:RowChoice|null=gallery&&measured?state.rows??(state.legacy?rowsForSize(state.legacy,columns):DEFAULT_ROWS):null;
 const size=rows!==null&&measured?rows*columns:state.size;
 const requested=state.key===resetKey?state.page:1,window_=pageWindow(total,requested,size),current=window_.page;
 // Width or view changes that resize the page keep the first card on screen (pageAfterResize), except the very
 // first measurement, which only replaces a stand-in.
 const shown=useRef<{size:number;real:boolean}|null>(null);
 useEffect(()=>{
  const real=!gallery||measured,previous=shown.current;shown.current={size,real};
  if(!previous||!previous.real||!real||previous.size===size)return;
  setState(s=>({...s,key:resetKey,page:pageAfterResize(current,previous.size,size)}));
 },[size,gallery,measured]); // eslint-disable-line react-hooks/exhaustive-deps
 // Keep a converted earlier choice, so it stays the reader's choice at every width.
 useEffect(()=>{if(rows!==null&&state.rows===null&&state.legacy){writeStored(rowsStorageKey,rows);setState(s=>({...s,rows,legacy:null}));}},[rows,state.rows,state.legacy,rowsStorageKey]);
 const setPage=useCallback((page:number)=>setState(s=>({...s,key:resetKey,page})),[resetKey]);
 const setSize=useCallback((next:PageSize)=>{writeStored(sizeStorageKey,next);shown.current={size:next,real:true};setState(s=>({...s,key:resetKey,page:pageAfterResize(current,size,next),size:next}));},[resetKey,current,size,sizeStorageKey]);
 const setRows=useCallback((next:RowChoice)=>{if(!measured)return;writeStored(rowsStorageKey,next);const nextSize=next*columns;shown.current={size:nextSize,real:true};setState(s=>({...s,key:resetKey,page:pageAfterResize(current,size,nextSize),rows:next,legacy:null}));},[resetKey,current,size,measured,columns,rowsStorageKey]);
 useEffect(()=>{
  if(!url||!ready||typeof window==='undefined')return;
  const params=new URLSearchParams(window.location.search);
  if(current>1)params.set('page',String(current));else params.delete('page');
  if(rows!==null){params.delete('size');if(rows!==DEFAULT_ROWS)params.set('rows',String(rows));else params.delete('rows');}
  else if(!gallery){params.delete('rows');if(state.size!==DEFAULT_PAGE_SIZE)params.set('size',String(state.size));else params.delete('size');}
  const next=`${window.location.pathname}${params.size?`?${params}`:''}`;
  if(next!==`${window.location.pathname}${window.location.search}`)window.history.replaceState(null,'',next);
 },[url,ready,current,state.size,rows,gallery]);
 return {window:window_,setPage,setSize,rows,columns:measured?columns:null,setRows};
}
