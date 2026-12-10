// Read-only static reference: Production's own Spaces JSX/CSS (components/lists/ListView.tsx + Spaces.css) rendered for every
// "New space" starter, built exactly the way createList builds it. Writes /tmp/muse-production-space-<starter>.html.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,dirname} from 'node:path';
import ts from 'typescript';
import {load} from '../../tests/helpers.mjs';
const require=createRequire(new URL('../../package.json',import.meta.url)),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),root=resolve(new URL('../..',import.meta.url).pathname);
const {starters,starterCard}=load('lib/lists/model'),{presetOf}=load('lib/lists/blocks'),{schedulePresets,anchorFor}=load('lib/lists/schedule'),{shiftDate}=load('lib/dates');
const today=new Date().toLocaleDateString('en-CA'),stamp=new Date().toISOString(),noop=()=>{};
let n=0;const uuid=()=>`00000000-0000-4000-8000-${String(++n).padStart(12,'0')}`;
let css=['app/globals.css','app/themes.css','app/typography.css','app/design-language.css','app/surfaces.css','app/sky.css','app/materials.css','components/lists/Lists.css','components/lists/Spaces.css'].map(f=>existsSync(resolve(root,f))?readFileSync(resolve(root,f),'utf8'):'').join('\n');
const manifest=JSON.parse(readFileSync(new URL('../assets/fonts/production-fonts.json',import.meta.url),'utf8'));
for(const [family,style,alias] of [['Fraunces','Regular','ProductionFraunces'],['Fraunces','Italic','ProductionFrauncesItalic'],['Plus Jakarta Sans','Regular','ProductionJakarta']]){const role=manifest.roles.find(r=>r.sourceFamily===family&&r.style===style),font=readFileSync(resolve(existsSync(resolve(root,'.next'))?root:'/Users/zap/Documents/GitHub/Muse-app','.next/static/media',role.sources.find(s=>s.file.includes('.p.')).file)).toString('base64');css+=`\n@font-face{font-family:${alias};src:url(data:font/woff2;base64,${font});font-weight:100 900;font-style:normal}`;if(style==='Italic')css+=`\n@font-face{font-family:ProductionFraunces;src:url(data:font/woff2;base64,${font});font-weight:100 900;font-style:italic}`;}
css+='\n:root{--font-fraunces:ProductionFraunces;--font-interface:ProductionJakarta}body{padding:12px}main{container-type:inline-size;container-name:muse-content}';

function build(st){
 const listId=uuid(),list={id:listId,title:st.title,description:st.id==='blank'?null:st.description,icon:st.icon,accent:st.accent,preset:st.preset,isTemplate:false,pinned:false,archivedAt:null,startDate:null,endDate:null,fields:st.fields??[],tableView:false,columns:st.columns??0,itemGroup:'section',itemSort:'manual',showInDaily:false,showInAgenda:false,aspirationId:null,position:0,createdAt:stamp,updatedAt:stamp};
 const sections=[],items=[],blocks=[];
 const block=(sectionId,kind,data,position,width='full')=>{const id=uuid();blocks.push({id,listId,sectionId,kind,position,width,data,createdAt:stamp,updatedAt:stamp});return id;};
 const addItems=(raw,sectionId,blockId)=>raw.forEach((r,ii)=>{const it=typeof r==='string'?{title:r}:r,preset=schedulePresets.find(p=>p.id===it.repeat),mode=it.mode??'flexible',rule=preset?.rule(today);
  const dayAnchor=typeof it.day==='number'?shiftDate(anchorFor({freq:'weekly',interval:1},'flexible',today),(it.day+6)%7):null;
  items.push({id:uuid(),listId,sectionId,blockId,title:it.title,notes:null,position:ii,priority:null,dueDate:null,completedAt:null,completedOn:null,schedule:rule?{rule,anchor:dayAnchor??anchorFor(rule,mode,today),mode,since:today}:null,fieldValues:it.fields??{},linkKind:null,linkId:null,createdAt:stamp,updatedAt:stamp});});
 if(st.rootItems)addItems(st.rootItems,null,block(null,'checklist',{},0));
 st.sections.forEach((sec,si)=>{const sid=uuid();sections.push({id:sid,listId,title:sec.title,...(sec.description?{description:sec.description}:{}),icon:sec.icon??null,accent:null,position:si,collapsed:false});let pos=0;
  if(sec.items)addItems(sec.items,sid,block(sid,'checklist',{},pos++));
  for(const b of sec.blocks??[]){if(b.kind==='checklist')addItems(b.items,sid,block(sid,'checklist',{title:b.title},pos++));else if(b.kind==='note')block(sid,'note',{title:b.title,doc:b.doc,text:''},pos++,b.width);else if(b.kind==='card')block(sid,'card',starterCard(b),pos++,b.width??presetOf(b.preset).width);else if(b.kind==='images')block(sid,'images',{title:b.title,images:[]},pos++,b.width);else if(b.kind==='link')block(sid,'link',{url:''},pos++,b.width??'half');else block(sid,'heading',{text:b.text,style:b.style??'title'},pos++);}});
 return {list,sections,items,blocks};
}

for(const st of [...starters,{id:'__new'}]){
 if(st.id==='__new'&&process.env.ONLY&&process.env.ONLY!=='__new')continue;
 const b=st.id==='__new'?{list:{id:'x'},sections:[],items:[],blocks:[]}:build(st),snap={loaded:true,error:'',saving:false,lists:st.id==='__new'?[]:[b.list],sections:b.sections,items:b.items,events:[],blocks:b.blocks,blocksReady:true,cardTemplates:[],templatesReady:true};
 const cache=new Map();
 function component(relative){let file=resolve(root,relative);file=[file,`${file}.ts`,`${file}.tsx`,`${file}/index.ts`].find(existsSync);if(!file)throw Error(relative);if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
  const source=readFileSync(file,'utf8')+(file.endsWith('/lists/Lists.tsx')?'\nexport { NewList };':'');const output=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  const localRequire=id=>{
   if(id==='react-dom')return {...require('react-dom'),createPortal:el=>el};
   if(id.endsWith('.css')){const path=id.startsWith('.')?resolve(dirname(file),id):resolve(root,id.replace(/^@\//,''));if(existsSync(path)&&!css.includes(path))css+='\n'+readFileSync(path,'utf8');return {};}
   if(/(^|\/)ListsStore$/.test(id)){const real=component(id.startsWith('.')?resolve(dirname(file),id):id.replace(/^@\//,''));return {...real,useLists:()=>snap,listsSnapshot:()=>snap};}
   if(/(^|\/)PlannerStore$/.test(id))return {usePlanner:()=>({state:{tasks:[],occurrences:[]},dispatch:noop,status:{loaded:true,error:null}})};
   if(id.endsWith('/useAspirations'))return {useAspirations:()=>({aspirations:[],updates:[]})};
   if(id.endsWith('/MuseSpark'))return {useMuseSpark:()=>noop,MuseSpark:()=>null};
   if(id==='next/link')return {default:({children,href,...p})=>React.createElement('a',{href,...p},children),__esModule:true};
   if(id==='next/navigation')return {useRouter:()=>({push:noop,replace:noop}),useSearchParams:()=>new URLSearchParams(),usePathname:()=>'/lists'};
   if(id.startsWith('.'))return component(resolve(dirname(file),id));if(id.startsWith('@/'))return component(id.slice(2));return require(id);};
  new Function('require','module','exports',output)(localRequire,m,m.exports);return m.exports;}
 try{const html=st.id==='__new'?`<dialog open id="lists-new" class="muse-modal" data-size="auto" style="position:static;margin:0 auto"><div class="muse-modal-universal-close"><h2 id="lists-new-heading">New space</h2><button class="muse-close-button" aria-label="Close New space">×</button></div>${renderToStaticMarkup(React.createElement(component('components/lists/Lists').NewList,{today,onDone:noop}))}</dialog>`:renderToStaticMarkup(React.createElement(component('components/lists/ListView').ListView,{listId:b.list.id,today,onBack:noop,onOpen:noop}));
  writeFileSync(`/tmp/muse-production-space-${st.id}.html`,`<!doctype html><html data-theme="${process.env.THEME??'nightbloom'}"><style>${css}</style><body><main class="muse-page">${html}</main></body></html>`);console.log(`Rendered ${st.id}`);}
 catch(e){console.error(`${st.id}: ${e.stack?.split('\n').slice(0,4).join('\n')}`);process.exitCode=1;}
}
