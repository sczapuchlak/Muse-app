/**
 * Planner → Reflections (#99): a modular memory book. Pure and versioned. A review is a period (week, month or
 * year), one of six starter layouts, and an ordered list of modules holding the person's own content. Reflections
 * never read from or write to other modules' records; a song or book mentioned here is the review's own memory.
 *
 * Safety: parsing drops unknown fields but never content it understands; switching layouts keeps every module that
 * has content (merging into a matching module or carrying it over), so nothing is silently lost.
 */
export const periods=[{id:'week',label:'Week'},{id:'month',label:'Month'},{id:'quarter',label:'Quarter'},{id:'year',label:'Year'}] as const;
export type ReflectionPeriod=typeof periods[number]['id'];
/** Level 10 Life is rated by week, month or year. A quarter shows the average of its ratings in Insights, never its own. */
export type RatingPeriod=Exclude<ReflectionPeriod,'quarter'>;
export const ratedPeriod=(p:ReflectionPeriod):p is RatingPeriod=>p!=='quarter';

// ---------- Images (private Muse storage, or an https artwork link) ----------
export type ReflectionImage={id:string;path:string;thumbnailPath:string;alt:string;width:number;height:number}|{id:string;url:string;alt:string};
const imgOk=(v:unknown):v is ReflectionImage=>{if(!v||typeof v!=='object')return false;const o=v as Record<string,unknown>;if(typeof o.id!=='string')return false;
 if(typeof o.url==='string')return /^https:\/\/\S{3,500}$/.test(o.url);return typeof o.path==='string'&&typeof o.thumbnailPath==='string'&&o.path.length<300&&o.thumbnailPath.length<300;};
const img=(v:unknown):ReflectionImage|undefined=>{if(!imgOk(v))return undefined;const o=v as Record<string,unknown>;const alt=str(o.alt,300);
 return typeof o.url==='string'?{id:o.id as string,url:o.url,alt}:{id:o.id as string,path:o.path as string,thumbnailPath:o.thumbnailPath as string,alt,width:num(o.width,1,16000)??1,height:num(o.height,1,16000)??1};};
const imgs=(v:unknown,max:number)=>Array.isArray(v)?v.map(img).filter((x):x is ReflectionImage=>!!x).slice(0,max):[];
export const storedImages=(list:ReflectionImage[])=>list.filter((i):i is Extract<ReflectionImage,{path:string}>=>'path' in i);

// ---------- Field helpers ----------
const str=(v:unknown,max:number)=>typeof v==='string'?v.slice(0,max):'';
const num=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,Math.round(v))):undefined;
const date=(v:unknown)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:undefined;
const link=(v:unknown)=>typeof v==='string'&&/^https:\/\/\S{3,500}$/.test(v)?v:undefined;
const idOk=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9-]{1,64}$/.test(v);

// ---------- Modules ----------
export type MemoryItem={id:string;title:string;text:string;date?:string;caption:string;photos:ReflectionImage[]};
export type PhotoItem={id:string;caption:string;photo?:ReflectionImage};
export type SongItem={id:string;title:string;artist:string;note:string;link?:string;art?:ReflectionImage};
export type BookItem={id:string;title:string;author:string;note:string;rating?:number;cover?:ReflectionImage};
export type WatchItem={id:string;title:string;kind:'movie'|'show';note:string;rating?:number;poster?:ReflectionImage};
export type FavoriteItem={id:string;name:string;category:string;description:string;image?:ReflectionImage};
export type HighlightItem={id:string;text:string;kind:'win'|'achievement'|'experience'|'moment'|'milestone'};
export type Entry={id:string;text:string};
export const guidedPrompts=[
 {id:'gratitude',label:'Gratitude',question:'What am I grateful for?'},
 {id:'lessons',label:'Lessons learned',question:'What did I learn?'},
 {id:'challenges',label:'Challenges',question:'What was hard, and how did I meet it?'},
 {id:'growth',label:'Personal growth',question:'How did I grow?'},
 {id:'happy',label:'What made me happy',question:'What made me happy?'},
 {id:'intentions',label:'Intentions',question:'What do I want to carry forward?'},
 {id:'custom',label:'Your own question',question:''},
] as const;
export type GuidedPrompt=typeof guidedPrompts[number]['id'];
export type ModuleContent={
 memories:{items:MemoryItem[]};photos:{variant:'single'|'pair'|'gallery';items:PhotoItem[]};music:{items:SongItem[]};books:{items:BookItem[]};
 watching:{items:WatchItem[]};favorites:{items:FavoriteItem[]};highlights:{items:HighlightItem[]};guided:{prompt:GuidedPrompt;question:string;entries:Entry[]};
 writing:{text:string};level10:Record<string,never>;
};
export type ModuleType=keyof ModuleContent;
export const moduleSizes=['full','wide','half','third'] as const;
export type ModuleSize=typeof moduleSizes[number];
export type ReflectionModule<T extends ModuleType=ModuleType>={id:string;type:T;title:string;size:ModuleSize;hidden?:boolean;content:ModuleContent[T]};

export const moduleTypes:{id:ModuleType;glyph:string;tone:number;label:string;emoji:string;hint:string;defaultTitle:string;size:ModuleSize;repeatable:boolean}[]=[
 {id:'memories',glyph:'keepsake',tone:4,label:'Memories',emoji:'💌',hint:'Little stories with a date and photos.',defaultTitle:'Little memories',size:'wide',repeatable:true},
 {id:'photos',glyph:'palette',tone:6,label:'Photo moments',emoji:'📸',hint:'A single photo, a pair or a small gallery.',defaultTitle:'Photo moments',size:'wide',repeatable:true},
 {id:'music',glyph:'music',tone:7,label:'On repeat',emoji:'🎧',hint:'Songs and artists you kept coming back to.',defaultTitle:'On repeat',size:'half',repeatable:true},
 {id:'books',glyph:'openbook',tone:5,label:'Books & stories',emoji:'📚',hint:'What you read, with a note or rating.',defaultTitle:'Books & stories',size:'half',repeatable:true},
 {id:'watching',glyph:'film',tone:3,label:'Watching',emoji:'🎬',hint:'Movies and shows worth remembering.',defaultTitle:'What I watched',size:'half',repeatable:true},
 {id:'favorites',glyph:'heart',tone:2,label:'Favorites',emoji:'💖',hint:'Anything you loved: food, places, finds.',defaultTitle:'Favorite things',size:'half',repeatable:true},
 {id:'highlights',glyph:'trophy',tone:8,label:'Highlights',emoji:'🏆',hint:'Wins, milestones and meaningful moments.',defaultTitle:'Highlights',size:'half',repeatable:true},
 {id:'guided',glyph:'seedling',tone:1,label:'Guided reflection',emoji:'🌱',hint:'Gratitude, lessons, intentions or your own question.',defaultTitle:'Gratitude',size:'half',repeatable:true},
 {id:'writing',glyph:'quill',tone:5,label:'Freeform writing',emoji:'✍️',hint:'Write anything, in your own words.',defaultTitle:'Notes to self',size:'full',repeatable:true},
 {id:'level10',glyph:'compass',tone:3,label:'Level 10 Life',emoji:'🌈',hint:'Rate ten areas of life from 1 to 10.',defaultTitle:'Level 10 Life',size:'full',repeatable:false},
];
export const moduleType=(t:ModuleType)=>moduleTypes.find(m=>m.id===t)!;

export function emptyContent<T extends ModuleType>(type:T,opts:{prompt?:GuidedPrompt;variant?:'single'|'pair'|'gallery'}={}):ModuleContent[T]{
 const c:Record<ModuleType,unknown>={memories:{items:[]},photos:{variant:opts.variant??'gallery',items:[]},music:{items:[]},books:{items:[]},watching:{items:[]},favorites:{items:[]},highlights:{items:[]},
  guided:{prompt:opts.prompt??'gratitude',question:'',entries:[]},writing:{text:''},level10:{}};
 return c[type] as ModuleContent[T];
}
export function newModule<T extends ModuleType>(type:T,id:string,opts:{title?:string;size?:ModuleSize;prompt?:GuidedPrompt;variant?:'single'|'pair'|'gallery'}={}):ReflectionModule<T>{
 const meta=moduleType(type),prompt=opts.prompt?guidedPrompts.find(p=>p.id===opts.prompt):undefined;
 return {id,type,title:(opts.title??(type==='guided'&&prompt&&prompt.id!=='custom'?prompt.label:meta.defaultTitle)).slice(0,60),size:opts.size??meta.size,content:emptyContent(type,opts)};
}

function parseContent(type:ModuleType,v:unknown):ModuleContent[ModuleType]{
 const o=v&&typeof v==='object'?v as Record<string,unknown>:{},list=(max:number)=>(Array.isArray(o.items)?o.items:[]).filter((x):x is Record<string,unknown>=>!!x&&typeof x==='object'&&idOk((x as Record<string,unknown>).id)).slice(0,max);
 switch(type){
  case 'memories':return {items:list(30).map(x=>({id:x.id as string,title:str(x.title,120),text:str(x.text,4000),...(date(x.date)?{date:date(x.date)}:{}),caption:str(x.caption,200),photos:imgs(x.photos,8)}))};
  case 'photos':return {variant:o.variant==='single'||o.variant==='pair'?o.variant:'gallery',items:list(12).map(x=>({id:x.id as string,caption:str(x.caption,200),...(img(x.photo)?{photo:img(x.photo)}:{})}))};
  case 'music':return {items:list(30).map(x=>({id:x.id as string,title:str(x.title,160),artist:str(x.artist,160),note:str(x.note,600),...(link(x.link)?{link:link(x.link)}:{}),...(img(x.art)?{art:img(x.art)}:{})}))};
  case 'books':return {items:list(30).map(x=>({id:x.id as string,title:str(x.title,200),author:str(x.author,160),note:str(x.note,600),...(num(x.rating,1,5)?{rating:num(x.rating,1,5)}:{}),...(img(x.cover)?{cover:img(x.cover)}:{})}))};
  case 'watching':return {items:list(30).map(x=>({id:x.id as string,title:str(x.title,200),kind:x.kind==='show'?'show' as const:'movie' as const,note:str(x.note,600),...(num(x.rating,1,5)?{rating:num(x.rating,1,5)}:{}),...(img(x.poster)?{poster:img(x.poster)}:{})}))};
  case 'favorites':return {items:list(30).map(x=>({id:x.id as string,name:str(x.name,120),category:str(x.category,60),description:str(x.description,600),...(img(x.image)?{image:img(x.image)}:{})}))};
  case 'highlights':return {items:list(40).map(x=>({id:x.id as string,text:str(x.text,400),kind:(['win','achievement','experience','moment','milestone'] as const).find(k=>k===x.kind)??'moment'}))};
  case 'guided':{const prompt=guidedPrompts.find(p=>p.id===o.prompt)?.id??'gratitude';return {prompt,question:str(o.question,200),entries:(Array.isArray(o.entries)?o.entries:[]).filter((x):x is Record<string,unknown>=>!!x&&typeof x==='object'&&idOk((x as Record<string,unknown>).id)).slice(0,40).map(x=>({id:x.id as string,text:str(x.text,1000)}))};}
  case 'writing':return {text:str(o.text,20000)};
  case 'level10':return {};
 }
}
export function parseModules(v:unknown):ReflectionModule[]{
 const seen=new Set<string>(),out:ReflectionModule[]=[];let level10=false;
 for(const raw of Array.isArray(v)?v:[]){if(!raw||typeof raw!=='object')continue;const o=raw as Record<string,unknown>;
  const type=moduleTypes.find(m=>m.id===o.type)?.id;if(!type||!idOk(o.id)||seen.has(o.id))continue;
  if(type==='level10'){if(level10)continue;level10=true;}seen.add(o.id);
  out.push({id:o.id,type,title:str(o.title,60)||moduleType(type).defaultTitle,size:moduleSizes.find(s=>s===o.size)??moduleType(type).size,...(o.hidden===true?{hidden:true}:{}),content:parseContent(type,o.content)});
  if(out.length>=40)break;}
 return out;
}
/** Whether a module holds anything the person wrote or added (level10 ratings live in their own table). */
export function hasContent(m:ReflectionModule):boolean{
 const c=m.content as Record<string,unknown>;
 if(m.type==='writing')return !!(c.text as string).trim();
 if(m.type==='guided')return (c.entries as Entry[]).some(e=>e.text.trim())||!!(c.question as string).trim();
 if(m.type==='level10')return false;
 return ((c.items as {[k:string]:unknown}[])??[]).some(it=>Object.entries(it).some(([k,val])=>k!=='id'&&k!=='kind'&&(typeof val==='string'?!!val.trim():Array.isArray(val)?val.length>0:val!==undefined)));
}
export function moduleImages(m:ReflectionModule):ReflectionImage[]{
 const c=m.content as unknown as Record<string,unknown>,items=(Array.isArray(c.items)?c.items:[]) as Record<string,unknown>[];
 return items.flatMap(it=>[...(Array.isArray(it.photos)?it.photos as ReflectionImage[]:[]),...['photo','art','cover','poster','image'].map(k=>it[k] as ReflectionImage|undefined).filter((x):x is ReflectionImage=>!!x)]);
}

// ---------- Layouts ----------
export type LayoutId='little-moments'|'weekly-favorites'|'monthly-highlights'|'monthly-edit'|'season-highlights'|'season-edit'|'year-in-moments'|'yearbook'|'big-picture'|'gratitude-check-in'|'blank-page';
type Seed={type:ModuleType;title?:string;size?:ModuleSize;prompt?:GuidedPrompt;variant?:'single'|'pair'|'gallery'};
/**
 * #104: every layout is a fixed, concise page — one full-width story, two pairs, then Level 10 Life — so the page
 * reads as a whole with no gaps. Wins and memories hold three each (see MAX_ITEMS). Older pages keep their sections.
 */
export type Layout={id:LayoutId;periods:readonly ReflectionPeriod[];name:string;tagline:string;mood:string;/** Its tile. */ glyph:string;tone:number;seeds:Seed[]};
const every=['week','month','quarter','year'] as const;
export const layouts:Layout[]=[
 {id:'little-moments',periods:['week'],name:'Little Moments',tagline:'Three moments, three wins, one week.',mood:'cozy',glyph:'sparkle',tone:7,seeds:[
  {type:'memories',title:'Favorite moments',size:'full'},{type:'highlights',title:'Weekly wins',size:'half'},{type:'guided',prompt:'gratitude',size:'half'},
  {type:'guided',prompt:'lessons',size:'half'},{type:'guided',prompt:'intentions',title:'Next week’s intentions',size:'half'},{type:'level10',size:'full'}]},
 {id:'weekly-favorites',periods:['week'],name:'Weekly Favorites',tagline:'The week in pictures and favorites.',mood:'playful',glyph:'gem',tone:4,seeds:[
  {type:'photos',title:'This week in pictures',variant:'gallery',size:'full'},{type:'highlights',title:'Weekly wins',size:'half'},{type:'favorites',title:'Things that made me happy',size:'half'},
  {type:'music',title:'Song of the week',size:'half'},{type:'books',title:'What I read',size:'half'},{type:'level10',size:'full'}]},
 {id:'monthly-highlights',periods:['month'],name:'Monthly Highlights',tagline:'Three memories, three wins, one month.',mood:'editorial',glyph:'trophy',tone:4,seeds:[
  {type:'memories',title:'Favorite memories',size:'full'},{type:'highlights',title:'Biggest wins',size:'half'},{type:'guided',prompt:'gratitude',title:'Things I’m grateful for',size:'half'},
  {type:'guided',prompt:'challenges',title:'Challenges & lessons',size:'half'},{type:'favorites',title:'Favorite discoveries',size:'half'},{type:'level10',size:'full'}]},
 {id:'monthly-edit',periods:['month'],name:'The Monthly Edit',tagline:'What you listened to, read and loved.',mood:'magazine',glyph:'palette',tone:6,seeds:[
  {type:'photos',title:'Favorite photos',variant:'gallery',size:'full'},{type:'music',title:'Songs on repeat',size:'half'},{type:'books',title:'Books & stories',size:'half'},
  {type:'watching',title:'Movies & shows',size:'half'},{type:'memories',title:'Memorable moments',size:'half'},{type:'level10',size:'full'}]},
 {id:'year-in-moments',periods:['year'],name:'My Year in Moments',tagline:'The year, in its best three of everything.',mood:'sentimental',glyph:'keepsake',tone:2,seeds:[
  {type:'memories',title:'Favorite moments of the year',size:'full'},{type:'highlights',title:'Biggest milestones',size:'half'},{type:'guided',prompt:'growth',size:'half'},
  {type:'guided',prompt:'gratitude',size:'half'},{type:'guided',prompt:'intentions',title:'Carrying forward',size:'half'},{type:'level10',size:'full'}]},
 {id:'yearbook',periods:['year'],name:'The Yearbook',tagline:'Favorites of the year.',mood:'yearbook',glyph:'openbook',tone:4,seeds:[
  {type:'photos',title:'The year in pictures',variant:'gallery',size:'full'},{type:'music',title:'Songs & albums of the year',size:'half'},{type:'books',title:'Favorite books',size:'half'},
  {type:'watching',title:'Movies & shows',size:'half'},{type:'highlights',title:'Biggest wins',size:'half'},{type:'level10',size:'full'}]},
 {id:'season-highlights',periods:['quarter'],name:'The Season in Review',tagline:'The moments and wins that defined it.',mood:'sentimental',glyph:'trophy',tone:4,seeds:[
  {type:'memories',title:'Moments that defined the season',size:'full'},{type:'highlights',title:'Biggest wins',size:'half'},{type:'guided',prompt:'growth',size:'half'},
  {type:'guided',prompt:'lessons',size:'half'},{type:'guided',prompt:'intentions',title:'Carrying into next season',size:'half'}]},
 {id:'season-edit',periods:['quarter'],name:'The Season Edit',tagline:'What you listened to, read and loved.',mood:'magazine',glyph:'palette',tone:6,seeds:[
  {type:'photos',title:'The season in pictures',variant:'gallery',size:'full'},{type:'music',title:'Songs on repeat',size:'half'},{type:'books',title:'Books & stories',size:'half'},
  {type:'watching',title:'Movies & shows',size:'half'},{type:'favorites',title:'Favorite discoveries',size:'half'}]},
 {id:'big-picture',periods:every,name:'The Big Picture',tagline:'How it went, what was hard, what’s next.',mood:'editorial',glyph:'telescope',tone:5,seeds:[
  {type:'writing',title:'The big picture',size:'full'},{type:'highlights',title:'What went well',size:'half'},{type:'guided',prompt:'challenges',title:'What was hard',size:'half'},
  {type:'guided',prompt:'lessons',title:'What I learned',size:'half'},{type:'guided',prompt:'intentions',title:'What’s next',size:'half'},{type:'level10',size:'full'}]},
 {id:'gratitude-check-in',periods:every,name:'Gratitude Check-In',tagline:'What you’re thankful for, and why.',mood:'cozy',glyph:'heart',tone:2,seeds:[
  {type:'guided',prompt:'gratitude',title:'What I’m grateful for',size:'half'},{type:'guided',prompt:'happy',size:'half'},{type:'memories',title:'A moment I’m thankful for',size:'full'},
  {type:'writing',title:'A thank-you note',size:'full'},{type:'level10',size:'full'}]},
 {id:'blank-page',periods:every,name:'Blank Page',tagline:'One open page. Add only what helps.',mood:'cozy',glyph:'quill',tone:7,seeds:[{type:'writing',title:'My reflection',size:'full'}]},
];
/** #104: a set, concise page — wins and memories hold three each. Older pages with more keep them; only adding stops. */
export const MAX_ITEMS:Partial<Record<ModuleType,number>>={highlights:3,memories:3,music:3,books:3,watching:3,favorites:3,guided:3,photos:6};
export const canAddItem=(type:ModuleType,count:number)=>count<(MAX_ITEMS[type]??Infinity);
export const layoutsFor=(p:ReflectionPeriod)=>layouts.filter(l=>l.periods.includes(p));
/** The four on show; the rest are in All layouts. */
export const featuredLayouts=(p:ReflectionPeriod)=>layoutsFor(p).slice(0,4);
export const layoutById=(id:string)=>layouts.find(l=>l.id===id);
export function seedModules(layout:LayoutId,makeId:()=>string=()=>crypto.randomUUID(),period?:ReflectionPeriod):ReflectionModule[]{
 return layoutById(layout)!.seeds.filter(s=>s.type!=='level10'||period!=='quarter').map(s=>newModule(s.type,makeId(),{title:s.title,size:s.size,prompt:s.prompt,variant:s.variant}));
}
/**
 * Switching layouts never drops content. The new layout's modules come first; any old module with content fills an
 * empty new module of the same type (and same guided prompt), otherwise it is carried over after them, marked.
 * Returns the new modules plus what moved, for a preview before confirming.
 */
export function switchLayout(current:ReflectionModule[],to:LayoutId,makeId:()=>string=()=>crypto.randomUUID(),period?:ReflectionPeriod){
 const next=seedModules(to,makeId,period),kept:ReflectionModule[]=[],merged:string[]=[];
 for(const m of current){if(!hasContent(m))continue;
  const slot=next.find(n=>n.type===m.type&&!hasContent(n)&&!merged.includes(n.id)&&(m.type!=='guided'||(n.content as ModuleContent['guided']).prompt===(m.content as ModuleContent['guided']).prompt));
  if(slot){const i=next.indexOf(slot);next[i]={...m,size:slot.size};merged.push(m.id);}else kept.push(m);}
 const rated=current.find(m=>m.type==='level10'),level10=!!rated&&!next.some(m=>m.type==='level10');
 if(level10)kept.push(rated);// its ratings live elsewhere, but the section that shows them stays
 return {modules:[...next,...kept].slice(0,40),carried:kept.filter(m=>m.type!=='level10').map(m=>m.title),merged:merged.length,level10Kept:level10};
}

// ---------- Level 10 Life ----------
export const defaultLifeAreas=[
 {label:'Health & fitness',color:'#2ec4b6'},{label:'Career',color:'#4d96ff'},{label:'Finances',color:'#7cb518'},{label:'Family',color:'#f4a259'},
 {label:'Friends',color:'#ffd166'},{label:'Romance',color:'#e85d75'},{label:'Personal growth',color:'#8050cf'},{label:'Fun & recreation',color:'#f45cad'},
 {label:'Home & environment',color:'#8d6e63'},{label:'Spirituality',color:'#c77dff'},
];
export type LifeArea={id:string;label:string;color:string;position:number;archived:boolean;revision:number};
export type LifeRating={id?:string;areaId:string;rating:number;note:string;revision:number};

// ---------- Reading a review at a glance (history, Overview, Your Story) ----------
const count=(n:number,one:string,many=`${one}s`)=>`${n} ${n===1?one:many}`;
const words=(m:ReflectionModule):string[]=>{const c=m.content as Record<string,unknown>;
 if(m.type==='writing')return [(c.text as string).trim()].filter(Boolean);
 if(m.type==='guided')return (c.entries as Entry[]).map(e=>e.text.trim()).filter(Boolean);
 return ((c.items as Record<string,unknown>[])??[]).map(i=>[i.title,i.name,i.text,i.caption].find((x):x is string=>typeof x==='string'&&!!x.trim())?.trim()??'').filter(Boolean);};
const filled=(ms:ReflectionModule[],t:ModuleType)=>ms.filter(m=>m.type===t).reduce((n,m)=>n+((m.content as {items?:unknown[]}).items??[]).filter(i=>hasContent({...m,content:{...m.content,items:[i]}} as ReflectionModule)).length,0);
/** What a review really holds, counted: "3 highlights · 2 memories". Two kinds at most; never a guess. */
export function reviewSummary(modules:ReflectionModule[]):string{
 const guided=modules.filter(m=>m.type==='guided').reduce((n,m)=>n+words(m).length,0),notes=modules.filter(m=>m.type==='writing'&&hasContent(m)).length;
 return [[filled(modules,'highlights'),'highlight'],[filled(modules,'memories'),'memory','memories'],[guided,'reflection'],[notes,'note'],[filled(modules,'photos'),'photo'],[filled(modules,'favorites'),'favorite'],[filled(modules,'music'),'song'],[filled(modules,'books'),'book'],[filled(modules,'watching'),'watch','watches']]
  .filter(([n])=>!!n).slice(0,2).map(([n,one,many])=>count(n as number,one as string,many as string|undefined)).join(' · ');
}
/** Their own first words, for a preview. A hidden section stays hidden. */
export function reviewExcerpt(modules:ReflectionModule[],max=140):string{
 const text=modules.filter(m=>!m.hidden).flatMap(words)[0]?.replace(/\s+/g,' ')??'';return text.length>max?`${text.slice(0,max-1).trimEnd()}…`:text;
}
export const reviewHasWords=(r:{title:string;modules:ReflectionModule[]})=>!!r.title.trim()||r.modules.some(hasContent);
