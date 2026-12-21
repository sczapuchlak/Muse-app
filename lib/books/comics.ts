/**
 * Comics, graphic novels, collected editions and omnibuses (Dec 2026).
 *
 * A comic *issue* is the canonical unit of story content: a series identity plus an issue number. A collected
 * edition or omnibus is a *publication* that contains issues. Containment is only ever taken from verified text
 * — the publisher's own "Collects …" line (Google Books carries Marvel/DC solicitation text) or the reader's
 * manual correction — never from similar titles or shared ISBNs.
 *
 * Everything here is pure: no network, no storage. The shape is stored on the book record as `comic`.
 */

/** issue: one numbered comic · collected: a trade/volume collecting issues · omnibus: a large collection. */
export type ComicPublicationType='issue'|'collected'|'omnibus';
/** A contiguous run of one series' issues, e.g. Books of Doom #1–6. `to` equals `from` for a single issue. */
export type IssueRun={series:string;from:number;to:number;/** e.g. "Annual"; stored apart so #1 and Annual #1 differ. */label?:string};
export type ComicRole='writer'|'artist'|'penciler'|'inker'|'colorist'|'letterer'|'cover'|'editor';
export type ComicContributor={name:string;role:ComicRole};
/** Where containment came from: the publisher's description, or the reader. Only these two are trusted. */
export type ComicSource='description'|'manual';
export type ComicDetails={
 type:ComicPublicationType;
 /** For an issue: the issue itself. For a collection: what it collects. */
 issues?:IssueRun[];
 contributors?:ComicContributor[];
 imprint?:string;
 /** How `issues` was established. A collection without a source shows no contents. */
 source?:ComicSource;
 /** The reader removed the detected contents; detection must not re-add them. */
 unlinked?:boolean;
};

export const comicRoleLabel:Record<ComicRole,string>={writer:'Writer',artist:'Artist',penciler:'Penciler',inker:'Inker',colorist:'Colorist',letterer:'Letterer',cover:'Cover artist',editor:'Editor'};

const clean=(s:string)=>s.replace(/\s+/g,' ').trim();
/**
 * Series identity for matching issues across editions: case, punctuation, a leading "The" and "Vol." ignored.
 * A volume year stays part of the identity — Fantastic Four (1961) #67 and Fantastic Four (1998) #67 differ.
 */
export function seriesKey(series:string){
 return series.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/&/g,' and ').replace(/\((\d{4})\)/g,' $1 ').replace(/\bvol(?:ume)?\.?\s*\d+\b/g,' ').replace(/[^a-z0-9]+/g,' ').replace(/^the /,'').trim();
}
export const issueKey=(series:string,n:number,label?:string)=>`${seriesKey(series)}${label?` ${label.toLowerCase()}`:''}#${n}`;

/** Every issue key a run covers (bounded: a run never expands past 2,000 issues). */
export function runKeys(run:IssueRun){const out:string[]=[];for(let n=run.from;n<=run.to&&out.length<2000;n++)out.push(issueKey(run.series,n,run.label));return out;}
export function issueCount(runs:IssueRun[]=[]){return new Set(runs.flatMap(runKeys)).size;}

/** "Books of Doom #1–6", "Fantastic Four #1–30 and Annual #1". */
export function formatRuns(runs:IssueRun[]=[]){
 return runs.map(r=>`${r.series}${r.label?` ${r.label}`:''} #${r.from}${r.to>r.from?`–${r.to}`:''}`).join(', ');
}

/**
 * Parses an issue list: "Books of Doom #1-6", "FANTASTIC FOUR (1961) #1-30, ANNUAL #1", "X-Men #1-3 and 5".
 * A bare "#7" or "Annual #1" continues the previous series. Unparseable fragments are skipped, never guessed.
 */
export function parseIssueList(text:string):IssueRun[]{
 const runs:IssueRun[]=[];let series='';
 // Split on commas, semicolons and "and"/"&" between parts; keep "#1-6" ranges together.
 const parts=text.replace(/\bnos?\.\s*/gi,'#').replace(/\bissues?\s+/gi,'#').split(/\s*(?:[,;]|\band\b|&|\s[-–—]{2}\s|\s[–—]\s)\s*/i);
 for(const raw of parts){
  const part=clean(raw.replace(/\.$/,''));if(!part)continue;
  const m=part.match(/^(.*?)\s*#\s*(\d{1,4})(?:\s*[-–—]\s*#?\s*(\d{1,4}))?\s*$/);
  if(!m){const bare=part.match(/^(\d{1,4})(?:\s*[-–—]\s*(\d{1,4}))?$/);if(bare&&series)push(series,undefined,bare[1],bare[2]);continue;}
  // Keep only the series name: drop text before a sentence break and stray leading symbols.
  let name=clean(m[1].split(/[!?:]\s+/).pop()!.replace(/\b(?:collects?|collecting|material from|plus|and)\b:?/gi,'').replace(/^[^A-Za-z0-9]+/,''));
  if(name.split(' ').length>8)continue;
  let label:string|undefined;
  const special=name.match(/^(annual|giant-size|king-size|special)$/i);
  if(special&&series){label=titleCase(special[1]);name=series;}
  else if(!name&&series)name=series;
  if(!name)continue;
  series=name;push(name,label,m[2],m[3]);
 }
 function push(name:string,label:string|undefined,a:string,b?:string){
  const from=Number(a),to=b?Number(b):from;if(!(from>=0&&to>=from&&to-from<2000))return;
  const display=/[a-z]/.test(name)?name:titleCase(name);
  runs.push({series:display,from,to,...(label?{label}:{})});
 }
 return runs;
}
function titleCase(s:string){return s.toLowerCase().replace(/(^|[\s(-])([a-z])/g,(_,a,b)=>a+b.toUpperCase());}

/** The publisher's "Collects …" sentence, as Marvel, DC, Image and others print it. */
export function collectsFromDescription(description?:string):IssueRun[]{
 if(!description)return [];
 const m=description.match(/\b(?:collects|collecting|reprints|contains)\s*:?\s+([^.\n]*#\s*\d[^.\n]*)/i);
 return m?parseIssueList(m[1]):[];
}

const issueInTitle=/^(.*?)\s*(?:\(\d{4}\)\s*)?#\s*(\d{1,4})(?:\s*\(.*\))?\s*$/;
/** Comic detection from what providers already send. Ordinary books return undefined and stay unchanged. */
export function detectComic({title,subtitle,description,categories=[],pageCount}:{title:string;subtitle?:string;description?:string;categories?:string[];pageCount?:number}):ComicDetails|undefined{
 const full=clean(subtitle?`${title}: ${subtitle}`:title),cats=categories.join(' ').toLowerCase();
 const comicCategory=/comic|graphic novel|manga|superhero/.test(cats);
 const collects=collectsFromDescription(description);
 if(/\bomnibus\b/i.test(full))return {type:'omnibus',...(collects.length?{issues:collects,source:'description' as const}:{})};
 if(collects.length)return {type:'collected',issues:collects,source:'description'};
 const issue=full.match(issueInTitle);
 if(issue&&(comicCategory||(pageCount??0)<80)){const series=clean(issue[1].replace(/[:\-–]\s*$/,''));if(series)return {type:'issue',issues:[{series,from:Number(issue[2]),to:Number(issue[2])}],source:'description'};}
 if(comicCategory&&/\b(?:vol(?:ume)?\.?\s*\d|epic collection|complete collection|compendium|tpb|trade paperback|masterworks|deluxe edition|treasury)\b/i.test(full))return {type:'collected'};
 return undefined;
}

/** Collections hold more than one issue; an issue edition holds exactly one. */
export const isCollection=(c?:ComicDetails)=>c?.type==='collected'||c?.type==='omnibus';
/** The contents to trust: verified issues, unless the reader unlinked them. */
export const verifiedIssues=(c?:ComicDetails)=>c&&!c.unlinked&&c.source&&c.issues?.length?c.issues:[];

/**
 * Reader-entered contributors: "Ed Brubaker (Writer), Pablo Raimondi (Artist), Alex Ross (Cover)".
 * A name without a recognised role is skipped rather than filed under a guessed role.
 */
export function parseContributors(text:string):ComicContributor[]{
 const roles:[RegExp,ComicRole][]=[[/writer|script|story|plot/i,'writer'],[/cover/i,'cover'],[/pencil/i,'penciler'],[/ink/i,'inker'],[/colou?r/i,'colorist'],[/letter/i,'letterer'],[/editor/i,'editor'],[/art|illustrat|interior/i,'artist']];
 const out:ComicContributor[]=[];
 for(const part of text.split(/[;,\n]/)){
  const m=part.match(/^\s*([^()]+?)\s*\(([^)]+)\)\s*$/);if(!m)continue;
  const role=roles.find(([re])=>re.test(m[2]))?.[1];const name=clean(m[1]);
  if(role&&name&&!out.some(c=>c.name===name&&c.role===role))out.push({name:name.slice(0,120),role});
 }
 return out.slice(0,24);
}
export const formatContributors=(list:ComicContributor[]=[])=>list.map(c=>`${c.name} (${comicRoleLabel[c.role]})`).join(', ');

/** Validates an untrusted stored value; anything malformed is dropped, never repaired by guessing. */
export function cleanComic(value:unknown):ComicDetails|undefined{
 if(!value||typeof value!=='object')return undefined;const v=value as Record<string,unknown>;
 if(v.type!=='issue'&&v.type!=='collected'&&v.type!=='omnibus')return undefined;
 const issues=Array.isArray(v.issues)?v.issues.flatMap(r=>{const x=r as Record<string,unknown>;return typeof x?.series==='string'&&x.series.trim()&&Number.isInteger(x.from)&&Number.isInteger(x.to)&&(x.to as number)>=(x.from as number)&&(x.to as number)-(x.from as number)<2000?[{series:clean(x.series).slice(0,160),from:x.from as number,to:x.to as number,...(typeof x.label==='string'&&x.label?{label:x.label.slice(0,40)}:{})}]:[];}).slice(0,60):[];
 const contributors=Array.isArray(v.contributors)?v.contributors.flatMap(c=>{const x=c as Record<string,unknown>;return typeof x?.name==='string'&&x.name.trim()&&typeof x.role==='string'&&x.role in comicRoleLabel?[{name:clean(x.name).slice(0,120),role:x.role as ComicRole}]:[];}).slice(0,24):[];
 return {type:v.type,...(issues.length?{issues}:{}),...(contributors.length?{contributors}:{}),...(typeof v.imprint==='string'&&v.imprint.trim()?{imprint:clean(v.imprint).slice(0,120)}:{}),
  ...(v.source==='description'||v.source==='manual'?{source:v.source}:{}),...(v.unlinked===true?{unlinked:true}:{})};
}

type ReadableBook={id:string;title:string;status:string;archivedAt?:string;completions?:unknown[];comic?:ComicDetails};
const finishedOnce=(b:ReadableBook)=>b.status==='finished'||(b.completions?.length??0)>0;

/**
 * Content progress across a library: which issues have been read, and through which edition.
 * An issue counts once however many editions contain it — reading time, pages and streaks still come only
 * from the reader's real sessions, so nothing here adds activity.
 */
export function comicReadingIndex(books:ReadableBook[]){
 const readVia=new Map<string,{id:string;title:string}[]>();
 for(const b of books){
  if(b.archivedAt||!finishedOnce(b))continue;
  for(const key of verifiedIssues(b.comic).flatMap(runKeys)){const list=readVia.get(key)??[];if(!list.some(x=>x.id===b.id))list.push({id:b.id,title:b.title});readVia.set(key,list);}
 }
 return {
  readVia,
  /** Contents status for one edition: how many of its issues are read, and through which other editions. */
  contents(book:ReadableBook){
   const keys=[...new Set(verifiedIssues(book.comic).flatMap(runKeys))];
   const read=keys.filter(k=>readVia.has(k)),others=new Map<string,string>();
   for(const k of read)for(const via of readVia.get(k)!)if(via.id!==book.id)others.set(via.id,via.title);
   return {total:keys.length,read:read.length,allRead:keys.length>0&&read.length===keys.length,editionFinished:finishedOnce(book),
    /** Other editions in the library that share content with this one (finished or not). */
    via:[...others].map(([id,title])=>({id,title}))};
  },
  /** Every library edition that shares at least one issue with this one (for "Also in …"). */
  related(book:ReadableBook){
   const mine=new Set(verifiedIssues(book.comic).flatMap(runKeys));if(!mine.size)return [];
   return books.filter(b=>b.id!==book.id&&!b.archivedAt&&verifiedIssues(b.comic).flatMap(runKeys).some(k=>mine.has(k))).map(b=>({id:b.id,title:b.title,type:b.comic!.type}));
  },
  /** Distinct issues read across the library: each story counted once. */
  storiesRead:readVia.size,
 };
}

const typeLabel:Record<ComicPublicationType,string>={issue:'Single issue',collected:'Collected edition',omnibus:'Omnibus'};
/** "Collected edition · Books of Doom #1–6" — one line for search results and book pages. */
export function comicSummary(c?:ComicDetails){
 if(!c)return '';const runs=verifiedIssues(c),n=issueCount(runs);
 if(c.type==='issue')return runs.length?`Single issue · ${formatRuns(runs)}`:typeLabel.issue;
 return `${typeLabel[c.type]}${runs.length?` · ${runs.length===1?formatRuns(runs):`${n} issues`}`:''}`;
}
/**
 * Publisher lines and reprint libraries ("Marvel's Mightiest Heroes Graphic Novel Collection", Epic Collection,
 * Masterworks) are groupings, not reading orders: their catalog number is a shelf number, never "#120 of 125".
 */
export const publisherCollection=(seriesName:string)=>/\b(?:collection|library|essentials?|masterworks|omnibus|epic|treasury|archives?|classics?|ultimate collection|graphic novels?)\b/i.test(seriesName);
/** Whether a catalog series position should read as a reading order for this book. */
export const sequentialSeries=(seriesName:string,comic?:ComicDetails)=>!publisherCollection(seriesName)&&!isCollection(comic);

/**
 * The comic details to show for a stored book: what was saved, or — for a book added before comic detection —
 * what its own stored description verifies ("Collects Books of Doom #1–6"). Nothing is saved by showing it.
 */
export function bookComic(book:{title:string;description?:string;genre?:string;totalPages?:number;comic?:ComicDetails}):ComicDetails|undefined{
 if(book.comic)return book.comic;
 const found=detectComic({title:book.title,description:book.description,categories:book.genre?book.genre.split(','):[],pageCount:book.totalPages});
 // Only verified contents (from the description) are inferred for older books; a bare guess stays off the page.
 return found&&verifiedIssues(found).length?found:undefined;
}

export type ComicIssueTile={key:string;label:string;read:boolean;via:{id:string;title:string}[]};
export type ComicPanel={
 type:ComicPublicationType;summary:string;runsText:string;
 /** Issue tiles per run, capped at 60 overall; `truncated` says more exist. */
 runs:{series:string;label?:string;from:number;to:number;tiles:ComicIssueTile[]}[];truncated:boolean;
 total:number;read:number;allRead:boolean;editionFinished:boolean;
 /** "Edition finished" · "All included issues read" · "3 of 6 issues read" · "" */
 status:string;
 /** Other editions in the library sharing content with this one. */
 related:{id:string;title:string;type:ComicPublicationType}[];
 contributors:ComicContributor[];unlinked:boolean;
};
/** Everything the book page's comic panel needs, from the library alone. Ordinary books return null. */
export function comicPanel<B extends ReadableBook&{description?:string;genre?:string;totalPages?:number}>(book:B,books:B[]):ComicPanel|null{
 const comic=bookComic(book);if(!comic)return null;
 const withComic=books.map(b=>{const c=bookComic(b);return c===b.comic?b:{...b,comic:c};});
 const self={...book,comic};
 const index=comicReadingIndex(withComic.some(b=>b.id===book.id)?withComic:[...withComic,self]);
 const contents=index.contents(self),runsList=verifiedIssues(comic);
 let left=60;
 const runs=runsList.map(r=>{const tiles:ComicIssueTile[]=[];for(let n=r.from;n<=r.to&&left>0;n++,left--){const key=issueKey(r.series,n,r.label);const via=(index.readVia.get(key)??[]);tiles.push({key,label:`#${n}`,read:via.length>0,via:via.filter(v=>v.id!==book.id)});}return {series:r.series,...(r.label?{label:r.label}:{}),from:r.from,to:r.to,tiles};});
 const shown=runs.reduce((s,r)=>s+r.tiles.length,0);
 const status=!contents.total?(contents.editionFinished?'Edition finished':'')
  :contents.editionFinished?'Edition finished':contents.allRead?'All included issues read':contents.read?`${contents.read} of ${contents.total} issues read`:'';
 return {type:comic.type,summary:comicSummary(comic),runsText:formatRuns(runsList),runs,truncated:shown<contents.total,total:contents.total,read:contents.read,allRead:contents.allRead,editionFinished:contents.editionFinished,status,
  related:index.related(self),contributors:comic.contributors??[],unlinked:!!comic.unlinked};
}
