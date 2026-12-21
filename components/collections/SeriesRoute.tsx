'use client';
import {useCallback,useEffect,useMemo,useRef,useState,type CSSProperties,type ReactNode} from 'react';
import {useRouter} from 'next/navigation';
import {MuseIcon} from '@/components/MuseIcon';
import {MuseModal} from '@/components/MuseModal';
import {GlassPopover} from '@/components/GlassPopover';
import {createMuseBrowserClient} from '@/lib/supabase/client';
import {deleteSeries,saveSeriesMember} from '@/lib/collections/persistence';
import type {Series,SeriesMember} from '@/lib/collections/models';
import type {SeriesCatalog} from '@/lib/books/series-discovery';
import {fetchSeriesCatalog,type QuickStatus} from '@/lib/books/add-book';
import {catalogNeedsRefresh,saveDiscoveredSeries} from '@/lib/books/series-save';
import {catalogSeriesView,primaryBasisNote,seriesCompletion,seriesShelf,shelfStateLabel,type ShelfEntry} from '@/lib/books/series-view';
import {useAdditionalFit} from './useAdditionalFit';
import {PageCrumbs} from '@/components/books/PageCrumbs';
import {bookHref,goBack,parseSeriesKey,rememberReturn} from '@/lib/books/return-nav';
import {todayForReading} from '@/lib/whimsy/books';
import {validTimeZone} from '@/lib/dates';
import {useWhimsyData} from '@/components/whimsy/WhimsyData';
import {QuickAddButton,QuickAddToast,useQuickAdd} from '@/components/whimsy/QuickAdd';
import {collectionsChanged,useCollectionsData} from './CollectionsData';
import {SeriesCover} from './SeriesCover';
import {BookSpines,BookSpinesSkeleton,type SpineEntry} from './BookSpines';
import {SeriesLibrary} from './SeriesLibrary';
import {publisherCollection} from '@/lib/books/comics';
import '@/components/whimsy/BookPage.css';
import './SeriesPage.css';

const longDate=(iso:string)=>{const d=new Date(`${iso}T12:00:00Z`);return Number.isNaN(d.getTime())?iso:d.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'});};

/**
 * A book series in Collections (#136). A catalog series is shown as found, without saving anything; it is
 * saved the first time the reader adds or stars one of its books. Saved series keep every correction.
 */
export function SeriesRoute({seriesKey}:{seriesKey:string}){
 const router=useRouter();
 const parsed=useMemo(()=>parseSeriesKey(seriesKey),[seriesKey]);
 const {records,userId,loaded,error:loadError,retry}=useCollectionsData(),{records:whimsy,status:whimsyStatus,timeZone}=useWhimsyData();
 const books=useMemo(()=>(whimsy?.books??[]).filter(b=>!b.archivedAt),[whimsy]);
 const client=useMemo(()=>createMuseBrowserClient(),[]);
 const today=validTimeZone(timeZone)?todayForReading(timeZone):new Date().toISOString().slice(0,10);
 const [catalog,setCatalog]=useState<SeriesCatalog|null>(null),[state,setState]=useState<'loading'|'ready'|'missing'|'error'>('loading'),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[problem,setProblem]=useState('');
 const [menuOpen,setMenuOpen]=useState(false),[correcting,setCorrecting]=useState(false),[nonce,setNonce]=useState(0);
 const menuAnchor=useRef<HTMLButtonElement>(null);
 const quick=useQuickAdd();
 const [mountedAt]=useState(()=>Date.now());
 const [layout,setLayoutState]=useState<'list'|'grid'>('list');
 useEffect(()=>{const frame=requestAnimationFrame(()=>{try{const v=localStorage.getItem('muse.series.layout');if(v==='grid'||v==='list')setLayoutState(v);}catch{/* list by default */}});return()=>cancelAnimationFrame(frame);},[]);
 const setLayout=(v:'list'|'grid')=>{setLayoutState(v);try{localStorage.setItem('muse.series.layout',v);}catch{/* this visit only */}};
 const addSize=useAdditionalFit(),[addPage,setAddPage]=useState(0);

 // The saved series for this route: by id, or the saved copy of the catalog series it names.
 const saved:Series|null='savedId' in parsed?records.series.find(s=>s.id===parsed.savedId)??null:records.series.find(s=>s.catalog_source===parsed.source&&s.catalog_id===parsed.id)??null;
 const source='savedId' in parsed?saved?.catalog_source??null:parsed.source,catalogId='savedId' in parsed?saved?.catalog_id??null:parsed.id;
 const stale=!!saved&&catalogNeedsRefresh(saved,records.seriesMembers.filter(m=>m.series_id===saved.id),mountedAt);
 useEffect(()=>{
  if(!loaded)return;
  if('savedId' in parsed&&!saved){const frame=requestAnimationFrame(()=>setState('missing'));return()=>cancelAnimationFrame(frame);}
  if(saved&&!stale){const frame=requestAnimationFrame(()=>setState('ready'));return()=>cancelAnimationFrame(frame);}
  if(!source||!catalogId){const frame=requestAnimationFrame(()=>setState(saved?'ready':'missing'));return()=>cancelAnimationFrame(frame);}
  const controller=new AbortController();
  (async()=>{
   if(!saved)setState('loading');
   try{
    const found=await fetchSeriesCatalog(source,catalogId,saved?.title??'',false,controller.signal);
    if(controller.signal.aborted)return;
    if(!found){setState(saved?'ready':'missing');return;}
    setCatalog(found);
    // A saved series from before catalog artwork quietly gains covers, years and lengths; corrections stay.
    if(saved&&stale){await saveDiscoveredSeries(client,userId,found,records,books,saved).then(()=>{collectionsChanged();return retry();}).catch(()=>{});}
    setState('ready');
   }catch{if(!controller.signal.aborted)setState(saved?'ready':'error');}
  })();
  return()=>controller.abort();
 // Records change after a save; the fetch belongs to the route and its retry nonce.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[loaded,seriesKey,saved?.id,stale,nonce]);

 const view=useMemo(()=>saved?{series:saved,members:records.seriesMembers.filter(m=>m.series_id===saved.id)}:catalog?catalogSeriesView(catalog,books,userId):null,[saved,records.seriesMembers,catalog,books,userId]);
 const shelf=view?seriesShelf(view.series,view.members,books,today):null;

 function leave(){goBack(router,'/collections?tab=library');}
 function openBook(id:string){const href=bookHref(id);rememberReturn(href,view?.series.title??'series');router.push(href);}
 /** Saves the catalog series (the first add or star) and returns the saved row for one installment. */
 async function savedMember(entry:ShelfEntry):Promise<SeriesMember|null>{
  if(saved)return records.seriesMembers.find(m=>m.id===entry.member.id)??null;
  if(!catalog)return null;
  const series=await saveDiscoveredSeries(client,userId,catalog,records,books);
  const {data,error}=await client.from('collection_series_members').select('*').eq('user_id',userId).eq('series_id',series.id).eq('catalog_source',entry.member.catalog_source??'').eq('catalog_id',entry.member.catalog_id??'').maybeSingle();
  collectionsChanged();await retry();
  if(error)throw error;return data;
 }
 async function add(entry:ShelfEntry,status:QuickStatus){
  setProblem('');
  try{
   const member=await savedMember(entry);
   await quick.start({candidate:null,title:entry.title,author:entry.author,status,member,...(entry.member.catalog_source==='hardcover'&&entry.member.catalog_id?{hardcoverBookId:entry.member.catalog_id}:{}),catalog:{coverUrl:entry.coverUrl,pages:entry.pages}},entry.key);
  }catch(cause){setProblem(cause instanceof Error?cause.message:'This book could not be added. Nothing was changed.');}
 }
 async function star(entry:ShelfEntry){
  if(busy)return;setBusy(true);setProblem('');
  try{const member=await savedMember(entry);if(!member)throw Error('This installment could not be saved.');await saveSeriesMember(client,{...member,starred:!member.starred},member.revision);collectionsChanged();await retry();setNotice(member.starred?'Star removed.':'Starred for later.');}
  catch(cause){setProblem(cause instanceof Error?cause.message:'Could not save this star.');}finally{setBusy(false);}
 }
 async function refresh(){
  if(!saved||busy||!saved.catalog_source||!saved.catalog_id)return;setBusy(true);setProblem('');
  try{const found=await fetchSeriesCatalog(saved.catalog_source,saved.catalog_id,saved.title,true);if(!found)throw Error('No updated catalog was found. Your saved series is unchanged.');setCatalog(found);await saveDiscoveredSeries(client,userId,found,records,books,saved);collectionsChanged();await retry();setNotice('Series refreshed. Your corrections were kept.');}
  catch(cause){setProblem(cause instanceof Error?cause.message:'Series refresh failed.');}finally{setBusy(false);}
 }
 async function remove(){
  if(!saved||!window.confirm(`Remove ${saved.title} from your series? Its books stay in your Library.`))return;setBusy(true);
  try{await deleteSeries(client,userId,saved.id,saved.revision);collectionsChanged();await retry();leave();}catch(cause){setProblem(cause instanceof Error?cause.message:'Series could not be removed.');}finally{setBusy(false);}
 }

 const crumbs=<PageCrumbs current={view?.series.title??'Series'} label="Series navigation" className="muse-series-page-crumbs"/>;
 if(!loaded||!whimsyStatus.loaded||state==='loading')return <main className="muse-page muse-series-route" aria-busy="true">{crumbs}<SeriesSkeleton/>{loadError&&<p role="alert">{loadError}</p>}</main>;
 if(state==='missing'||state==='error'||!view||!shelf)return <main className="muse-page muse-series-route">{crumbs}<div className="muse-empty-state muse-series-page-empty" data-variant="editorial"><h1 className="type-display">{state==='error'?'This series is resting for a moment.':'We couldn’t find this series.'}</h1><p>{state==='error'?'The series catalog didn’t answer. Your Library and saved series are unchanged.':'It may have been removed, or the catalog no longer lists it.'}</p><div className="muse-books-actions">{state==='error'&&<button type="button" className="muse-button button-primary" onClick={()=>setNonce(n=>n+1)}>Try again</button>}<button type="button" className="muse-button button-ghost" onClick={leave}>Back to Books</button></div></div></main>;

 const {series}=view,description=series.description?.trim()??'';
 const statusChip=series.catalog_completed===true||series.conclusion_state==='concluded'?{label:'All books published',tone:'done'}:shelf.upcomingCount?{label:shelf.nextRelease?.releaseDate?`Next: ${longDate(shelf.nextRelease.releaseDate)}`:'More to come',tone:'upcoming'}:series.conclusion_state==='ongoing'||series.catalog_completed===false?{label:'Ongoing',tone:'upcoming'}:null;
 /** Ownership and reading are separate facts: on your shelf or not; read, reading, paused, not started, or wished for. */
 const signals=(entry:ShelfEntry)=>{
  const owned=!!entry.book;
  const reading=entry.state==='upcoming'?{tone:'upcoming',label:entry.releaseDate?`Coming ${longDate(entry.releaseDate)}`:'Upcoming'}:entry.state==='read'?{tone:'read',label:'Finished'}:entry.state==='reading'?{tone:'reading',label:'Reading now'}:entry.state==='paused'?{tone:'paused',label:'Paused'}:entry.state==='dnf'?{tone:'quiet',label:'Did Not Finish'}:entry.state==='planned'?{tone:'wish',label:'To Be Read'}:entry.starred?{tone:'wish',label:'Want to read'}:owned?{tone:'quiet',label:'Not started'}:null;
  return <span className="muse-series-signals"><span className="muse-series-own" data-owned={owned||undefined}>{owned?<><MuseIcon name="check" size={11}/>On your shelf</>:'Not on your shelf'}</span>{reading&&<span className="muse-series-status" data-tone={reading.tone}>{reading.tone==='read'&&<MuseIcon name="check" size={11}/>}{reading.tone==='wish'&&!owned&&<MuseIcon name="favorite" size={11}/>}{reading.label}</span>}</span>;
 };
 const actions=(entry:ShelfEntry)=>entry.book?<button type="button" className="muse-icon-button" aria-label={`Open ${entry.title}`} onClick={()=>openBook(entry.book!.id)}><MuseIcon name="arrow" size={16}/></button>:<>
  <button type="button" className="muse-icon-button muse-series-page-star" aria-pressed={entry.starred} aria-label={entry.starred?`Remove ${entry.title} from Want to read`:`Want to read ${entry.title}`} title={entry.starred?'On your wishlist':'Add to your wishlist'} disabled={busy} onClick={()=>void star(entry)}><MuseIcon name="favorite" size={17}/></button>
  {entry.state!=='upcoming'&&<QuickAddButton label={entry.title} busy={quick.pending===entry.key} disabled={!!quick.pending&&quick.pending!==entry.key} onAdd={status=>void add(entry,status)}/>}
 </>;
 const meta=(entry:ShelfEntry)=>[entry.year,entry.pages?`${entry.pages} pages`:null,entry.author&&entry.author!==shelf.authors?entry.author:null].filter(Boolean).join(' · ');
 const row=(entry:ShelfEntry)=>{const owned=!!entry.book;return <li key={entry.key} id={`installment-${entry.member.id}`} className="muse-series-page-row" data-state={entry.state} data-owned={owned||undefined}>
  <span className="muse-series-page-pos type-numeric">{entry.positionLabel||'·'}</span>
  <button type="button" className="muse-series-page-row-main" disabled={!owned} onClick={()=>entry.book&&openBook(entry.book.id)} aria-label={owned?`Open ${entry.title}`:undefined}>
   <SeriesCover title={entry.title} coverUrl={entry.coverUrl} color={entry.coverColor} ghost={!owned} size="sm"/>
   <span className="muse-series-page-row-copy"><strong className="type-title">{entry.title}</strong>{meta(entry)&&<span className="muse-series-page-row-meta">{meta(entry)}</span>}{signals(entry)}</span>
  </button>
  <span className="muse-series-page-row-actions">{actions(entry)}</span>
 </li>;};
 const card=(entry:ShelfEntry)=>{const owned=!!entry.book,facts=[entry.year,entry.pages?`${entry.pages} pp`:null].filter(Boolean).join(' · ');return <li key={entry.key} id={`installment-${entry.member.id}`} className="muse-series-card" data-state={entry.state} data-owned={owned||undefined}>
  <div className="muse-series-card-art">
   <button type="button" className="muse-series-card-cover" disabled={!owned} onClick={()=>entry.book&&openBook(entry.book.id)} aria-label={owned?`Open ${entry.title}`:entry.title}>
    <SeriesCover title={entry.title} coverUrl={entry.coverUrl} color={entry.coverColor} ghost={!owned} size="md"/>
    {entry.positionLabel&&<span className="muse-book-series-badge-pos">{entry.positionLabel}</span>}
    {entry.state==='read'&&<span className="muse-book-series-mark" data-mark="read" aria-hidden="true"><MuseIcon name="check" size={12}/></span>}
   </button>
   {!owned&&<button type="button" className="muse-series-card-wish" aria-pressed={entry.starred} aria-label={entry.starred?`Remove ${entry.title} from Want to read`:`Want to read ${entry.title}`} title={entry.starred?'On your wishlist':'Add to your wishlist'} disabled={busy} onClick={()=>void star(entry)}><MuseIcon name="favorite" size={14}/></button>}
  </div>
  <div className="muse-series-card-copy"><strong className="type-title">{entry.title}</strong>{facts&&<span className="muse-series-card-facts">{facts}</span>}{signals(entry)}</div>
  {!owned&&entry.state!=='upcoming'&&<div className="muse-series-card-actions"><QuickAddButton size="sm" label={entry.title} busy={quick.pending===entry.key} disabled={!!quick.pending&&quick.pending!==entry.key} onAdd={status=>void add(entry,status)}/></div>}
 </li>;};
 const list=(entries:ShelfEntry[],label:string)=>layout==='grid'?<ShelfCarousel label={label}>{entries.map(card)}</ShelfCarousel>:<ol className="muse-series-page-rows">{entries.map(row)}</ol>;
 const spines=shelf.primary,basisNote=primaryBasisNote(shelf);
 // Spines shrink only moderately as a series grows (never below a comfortably tappable 34px); the shelf scrolls beyond that.
 const spineWidth=Math.round(Math.max(34,Math.min(56,56-(spines.length-6)*2.4)));
 function selectSpine(key:string){
  const entry=spines.find(e=>e.key===key);if(!entry)return;
  if(entry.book){openBook(entry.book.id);return;}
  const id=`installment-${entry.member.id}`,el=document.getElementById(id);
  if(el){window.history.replaceState(null,'',`#${id}`);el.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});}
 }
 const spineEntries:SpineEntry[]=spines.map(e=>({key:e.key,title:e.title,positionLabel:e.positionLabel,coverUrl:e.coverUrl,coverColor:e.coverColor,owned:!!e.book,state:e.state}));
 const core=seriesCompletion(shelf);
 // A publisher's numbered line (Marvel's Mightiest Heroes Graphic Novel Collection, Epic Collection…) has shelf
 // numbers, not a reading order: no Next in order, no series progress, no "primary books".
 const pub=publisherCollection(series.title),everything=[...shelf.primary,...shelf.additional,...shelf.collections];
 const layoutToggle=<div className="muse-segmented muse-series-layout" role="group" aria-label="Show books as"><button type="button" aria-pressed={layout==='list'} onClick={()=>setLayout('list')}>List</button><button type="button" aria-pressed={layout==='grid'} onClick={()=>setLayout('grid')}>Grid</button></div>;

 return <main className="muse-page muse-series-route">
  {crumbs}
  <header className="muse-series-hero2">
   <div className="muse-series-page-identity muse-series-page-head">
   <h1 className="type-title">{series.title}</h1>
   <p className="muse-book-page-author">{shelf.authors?<>by <strong>{shelf.authors}</strong></>:null}{shelf.firstYear?<span className="muse-series-page-since">{shelf.authors?' · ':''}since {shelf.firstYear}</span>:null}</p>
    <div className="muse-series-page-chips">{pub?<><span className="muse-book-chip" data-tone="accent"><MuseIcon name="series" size={13}/>Publisher collection</span><span className="muse-book-chip">{everything.length} volumes listed</span></>:<span className="muse-book-chip" data-tone="accent"><MuseIcon name="series" size={13}/>{shelf.primaryCount} primary {shelf.primaryCount===1?'book':'books'}</span>}{!pub&&shelf.additional.length>0&&<span className="muse-book-chip">+{shelf.additional.length} additional {shelf.additional.length===1?'work':'works'}</span>}{statusChip&&<span className="muse-book-chip" data-tone={statusChip.tone}>{statusChip.label}</span>}{!saved&&<span className="muse-book-chip" data-tone="quiet">From the catalog</span>}</div>
   {description&&<SeriesDescription text={description}/>}
   </div>
   <div className="muse-series-shelf" role="img" style={{'--count':spines.length,'--spine-w-d':`${spineWidth}px`} as CSSProperties} aria-label={`${series.title}: ${spines.filter(e=>e.book).length} of ${spines.length} primary books on your shelf`}>
    <span className="muse-series-shelf-backdrop" aria-hidden="true"/>
    <ShelfStrand/>
    <BookSpines entries={spineEntries} nextKey={pub?undefined:shelf.next?.key} onSelect={selectSpine}/>
    <span className="muse-series-shelf-plant" aria-hidden="true"/>
    <span className="muse-series-shelf-ledge" aria-hidden="true"/>
   </div>
  </header>
  {(notice||problem||quick.error)&&<p className="muse-series-page-message" role={problem||quick.error?'alert':'status'} data-tone={problem||quick.error?'error':undefined}>{problem||quick.error||notice}</p>}
  <div className="muse-series-columns">
   <div className="muse-series-col-main">
  <section className="muse-card muse-series-page-order" data-layout={layout} aria-labelledby="series-order-heading">
   <header className="muse-series-page-order-head"><div><h2 id="series-order-heading" className="muse-book-page-section-title">{pub?'Volumes':'Primary series'} <span className="muse-series-page-section-count type-numeric">{shelf.primaryCount}</span></h2><p>{pub?'Numbered by the publisher. Each volume stands alone.':'The main books in reading order. Series progress follows these.'}</p></div>
    <div className="muse-series-page-tools">{layoutToggle}{saved&&<><button ref={menuAnchor} type="button" className="muse-button button-ghost" aria-haspopup="menu" aria-expanded={menuOpen} onClick={()=>setMenuOpen(v=>!v)}>Manage <MuseIcon name="chevron" size={14}/></button>
    <GlassPopover id="series-manage" label="Manage series" open={menuOpen} anchorRef={menuAnchor} onClose={()=>setMenuOpen(false)} width={250} bare><div className="popover-choice-list">
     {saved.catalog_source&&<button type="button" className="popover-choice" disabled={busy} onClick={()=>{setMenuOpen(false);void refresh();}}><span><MuseIcon name="undo" size={14}/> Refresh from catalog</span></button>}
     <button type="button" className="popover-choice" onClick={()=>{setMenuOpen(false);setCorrecting(true);}}><span><MuseIcon name="edit" size={14}/> Correct installments</span></button>
     <button type="button" className="popover-choice" disabled={busy} onClick={()=>{setMenuOpen(false);void remove();}}><span><MuseIcon name="trash" size={14}/> Remove series</span></button>
    </div></GlassPopover></>}</div>
   </header>
   {shelf.primary.length?list(shelf.primary,'Primary series'):<p className="muse-series-page-empty-note">No primary books are listed for this series yet.</p>}
  </section>
  {shelf.collections.length>0&&<section className="muse-card muse-series-page-order muse-series-page-bundles" data-layout={layout} aria-label="Collections and box sets"><details className="muse-series-page-collections"><summary><span className="muse-book-page-section-title">Collections &amp; box sets</span> <span className="muse-series-page-section-count type-numeric">{shelf.collections.length}</span><small>Bundles and collected editions. Never counted toward progress.</small></summary>{list(shelf.collections,'Collections and box sets')}</details></section>}
   </div>
   <div className="muse-series-col-side">
   {pub?<aside className="muse-card muse-series-page-progress" aria-label="Publisher collection">
    <div className="muse-series-progress-head"><span className="small-label">Publisher collection · No required reading order</span></div>
    <p className="muse-series-page-owned">A publisher’s numbered line of standalone volumes. Its numbers are shelf numbers, so read them in any order; Muse doesn’t track a next book or progress here.</p>
    <p className="muse-series-page-owned"><strong>{everything.filter(e=>e.book).length}</strong> in your library · <strong>{everything.filter(e=>e.state==='read').length}</strong> read</p>
   </aside>:<aside className="muse-card muse-series-page-progress" aria-label="Your progress" data-complete={core.complete||undefined}>
    <div className="muse-series-progress-head"><span className="small-label">Primary series</span>{core.badge&&<span className="muse-series-core-badge" data-tone={core.all?'all':core.complete?'core':'caught-up'}><MuseIcon name="check" size={13}/>{core.badge}</span>}</div>
    <div className="muse-series-page-count"><strong className="type-numeric">{shelf.readCount}</strong><span>of {shelf.primaryCount} read</span><em className="type-numeric">{shelf.percent}%</em></div>
    <div className="muse-book-series-meter" data-complete={core.complete||undefined} role="meter" aria-label={`Primary series progress: ${shelf.readCount} of ${shelf.primaryCount} read`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={shelf.percent}><span style={{width:`${shelf.percent}%`}}/></div>
    <p className="muse-series-page-owned">{core.complete?`You’ve finished all ${shelf.primaryCount} primary ${shelf.primaryCount===1?'book':'books'}.`:core.caughtUp?`Every released primary book is read · ${shelf.primaryUpcoming} still to come.`:<>{shelf.primary.filter(e=>e.book).length} on your shelf{shelf.readingCount?` · ${shelf.readingCount} reading now`:''}{shelf.primaryUpcoming?` · ${shelf.primaryUpcoming} still to come`:''}</>}</p>
    {basisNote&&<p className="muse-series-page-basis" role="note">{basisNote}</p>}
    {shelf.additional.length>0&&<div className="muse-series-progress-extra"><div><strong>Additional works</strong><small>{shelf.additionalReadCount} of {shelf.additional.length} read · prequels, novellas and companions</small></div><div className="muse-series-progress-mini"><div className="muse-book-series-meter" data-tone="optional" role="meter" aria-label={`Additional works: ${shelf.additionalReadCount} of ${shelf.additional.length} read`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(shelf.additionalReadCount/shelf.additional.length*100)}><span style={{width:`${Math.round(shelf.additionalReadCount/shelf.additional.length*100)}%`}}/></div><small>Optional</small></div></div>}
    {shelf.collections.length>0&&<div className="muse-series-progress-extra"><div><strong>Collections &amp; box sets</strong><small>Bundles and collected editions</small></div><span className="muse-book-chip">Not counted</span></div>}
    {!core.complete&&!core.caughtUp&&shelf.next?<div className="muse-series-page-next"><span className="small-label">Next in order</span><div><SeriesCover title={shelf.next.title} coverUrl={shelf.next.coverUrl} color={shelf.next.coverColor} ghost={!shelf.next.book} size="sm"/><span><strong className="type-title">{shelf.next.title}</strong><small>{shelf.next.book?shelfStateLabel[shelf.next.state]:'Not on your shelf yet'}</small></span></div>{shelf.next.book?<button type="button" className="muse-button button-primary" onClick={()=>openBook(shelf.next!.book!.id)}>Open book</button>:<button type="button" className="muse-button button-primary" disabled={!!quick.pending} onClick={()=>void add(shelf.next!,'planned')}>{quick.pending===shelf.next.key?'Adding…':'Add to Want to Read'}</button>}</div>:null}
   </aside>}
  {shelf.additional.length>0&&<section className="muse-card muse-series-page-order muse-series-page-additional" data-layout={layout} data-total={shelf.additional.length} aria-labelledby="series-additional-heading">
   <header className="muse-series-page-order-head"><div><h2 id="series-additional-heading" className="muse-book-page-section-title">Additional works <span className="muse-series-page-section-count type-numeric">{shelf.additional.length}</span></h2><p>Prequels, novellas and companion stories, at their place in the order. Tracked on their own; they don’t change series progress.</p></div><span className="muse-book-chip">{shelf.additionalReadCount} of {shelf.additional.length} read</span></header>
   {layout==='grid'?list(shelf.additional,'Additional works'):(()=>{const pages=Math.max(1,Math.ceil(shelf.additional.length/addSize)),at=Math.min(addPage,pages-1),from=at*addSize;return <>{list(shelf.additional.slice(from,from+addSize),'Additional works')}{pages>1&&<nav className="muse-series-additional-nav" aria-label="Additional works pages"><span className="small-label type-numeric">{from+1}–{Math.min(shelf.additional.length,from+addSize)} of {shelf.additional.length}</span><button type="button" className="muse-button button-ghost" aria-label="Previous additional works" disabled={at===0} onClick={()=>setAddPage(at-1)}><MuseIcon name="chevron" size={15}/></button><button type="button" className="muse-button button-ghost" aria-label="Next additional works" disabled={at>=pages-1} onClick={()=>setAddPage(at+1)}><MuseIcon name="chevron" size={15}/></button></nav>}</>;})()}
  </section>}
   </div>
  </div>
  <section className="muse-series-page-footnote">
   <p className="small-label muse-series-page-source">{series.catalog_source?`Series details from ${series.catalog_source==='hardcover'?'Hardcover':series.catalog_source==='wikidata'?'Wikidata':'Open Library'}${series.catalog_refreshed_at?` · refreshed ${longDate(series.catalog_refreshed_at.slice(0,10))}`:''}. Counts follow the catalog and may change as books are announced.`:'A series you put together. Everything here follows your own order.'}</p>
  </section>
  {correcting&&saved&&<MuseModal id="series-corrections" label="Correct installments" title="Correct installments" returnFocus={null} onClose={()=>setCorrecting(false)} size="tall"><SeriesLibrary key={saved.id} initialSeriesId={saved.id} embedded onBack={()=>setCorrecting(false)} backLabel="Done"/></MuseModal>}
  {quick.sheet}<QuickAddToast toast={quick.toast} spark={quick.spark} onDismiss={quick.dismissToast} onOpen={book=>{quick.dismissToast();openBook(book.id);}}/>
 </main>;
}
/** The blurb is clamped to two lines; "Read more →" appears only when something is actually hidden. */
function SeriesDescription({text}:{text:string}){
 const [open,setOpen]=useState(false),[clipped,setClipped]=useState(false),ref=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{
  const el=ref.current;if(!el||open)return;
  const measure=()=>setClipped(el.scrollHeight>el.clientHeight+1);
  const frame=requestAnimationFrame(measure),observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(measure);observer?.observe(el);
  return()=>{cancelAnimationFrame(frame);observer?.disconnect();};
 },[text,open]);
 return <div className="muse-series-page-description"><p ref={ref} className="type-reading" data-open={open||undefined}>{text}</p>{(clipped||open)&&<button type="button" className="text-button" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'Show less':'Read more →'}</button>}</div>;
}
function SeriesSkeleton(){
 return <div className="muse-series-page-skeleton" aria-label="Opening series"><div className="muse-series-hero2"><div className="muse-skeleton-lines"><span/><span/><span/></div><div className="muse-series-shelf"><BookSpinesSkeleton/><span className="muse-series-shelf-ledge" aria-hidden="true"/></div></div></div>;
}
/** The same fixed-size book cards in one horizontal row; more than fit scrolls (swipe, arrows, arrow keys). */
function ShelfCarousel({label,children}:{label:string;children:ReactNode}){
 const ref=useRef<HTMLOListElement>(null),[edge,setEdge]=useState({start:true,end:true});
 const update=useCallback(()=>{const el=ref.current;if(!el)return;setEdge({start:el.scrollLeft<=2,end:el.scrollLeft+el.clientWidth>=el.scrollWidth-2});},[]);
 useEffect(()=>{const el=ref.current;if(!el)return;const frame=requestAnimationFrame(update),observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(update);observer?.observe(el);return()=>{cancelAnimationFrame(frame);observer?.disconnect();};},[update]);
 const page=(dir:1|-1)=>{const el=ref.current;if(!el)return;el.scrollBy({left:dir*Math.max(140,el.clientWidth*.85),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});};
 const overflowing=!(edge.start&&edge.end);
 return <div className="muse-series-carousel" role="group" aria-roledescription="carousel" aria-label={label} data-overflow={overflowing||undefined}>
  {overflowing&&<button type="button" className="muse-series-carousel-arrow" data-dir="prev" disabled={edge.start} aria-label={`Previous ${label.toLowerCase()}`} onClick={()=>page(-1)}><MuseIcon name="chevron" size={16}/></button>}
  <ol ref={ref} tabIndex={0} aria-label={`${label}, scroll sideways`} onScroll={update} onKeyDown={event=>{if((event.key==='ArrowRight'||event.key==='ArrowLeft')&&!(event.target as HTMLElement).closest('button,a,input')){event.preventDefault();page(event.key==='ArrowRight'?1:-1);}}}>{children}</ol>
  {overflowing&&<button type="button" className="muse-series-carousel-arrow" data-dir="next" disabled={edge.end} aria-label={`Next ${label.toLowerCase()}`} onClick={()=>page(1)}><MuseIcon name="chevron" size={16}/></button>}
 </div>;
}

/** The decorative fairy-light strand. It runs to the viewport's right edge (measured, so it is never cut short inside the page margin) and is clipped there by the page, never causing overflow. */
function ShelfStrand(){
 const ref=useRef<HTMLSpanElement>(null);
 useEffect(()=>{
  const el=ref.current,shelf=el?.parentElement;if(!el||!shelf)return;
  const place=()=>{el.style.right=`${-Math.max(0,Math.round(document.documentElement.clientWidth-shelf.getBoundingClientRect().right))}px`;};
  place();window.addEventListener('resize',place);const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(place);observer?.observe(shelf);
  return()=>{window.removeEventListener('resize',place);observer?.disconnect();};
 },[]);
 return <span ref={ref} className="muse-series-shelf-strand" aria-hidden="true"/>;
}
