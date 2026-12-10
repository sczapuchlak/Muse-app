// Read-only static reference: Production's own Stream JSX/CSS (components/stream/*) rendered with the same local sample
// social data the native preview uses (native/src/data/sampleSocial.ts). Writes /tmp/muse-production-stream-<case>.html.
// Effects don't run in static rendering, so the states a click or a load would reach (open comments, an open menu, the
// notifications popover, loaded settings) are set by seeding those components' own useState calls.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,dirname} from 'node:path';
import ts from 'typescript';
import {load} from '../../tests/helpers.mjs';
const require=createRequire(new URL('../../package.json',import.meta.url)),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),root=resolve(new URL('../..',import.meta.url).pathname);
const {createSampleSocial,sampleSocialTables}=load('native/src/data/sampleSocial');
let css=['app/globals.css','app/interactions.css','app/themes.css','app/typography.css','app/design-language.css','app/muse-magic-motion.css','app/solid-tags.css','app/surfaces.css','app/sky.css','app/materials.css','components/GlassPopover.css'].map(f=>existsSync(resolve(root,f))?readFileSync(resolve(root,f),'utf8'):'').join('\n');
const manifest=JSON.parse(readFileSync(new URL('../assets/fonts/production-fonts.json',import.meta.url),'utf8'));
for(const [family,style,alias] of [['Fraunces','Regular','ProductionFraunces'],['Fraunces','Italic','ProductionFrauncesItalic'],['Plus Jakarta Sans','Regular','ProductionJakarta']]){const role=manifest.roles.find(r=>r.sourceFamily===family&&r.style===style),font=readFileSync(resolve(existsSync(resolve(root,'.next'))?root:'/Users/zap/Documents/GitHub/Muse-app','.next/static/media',role.sources.find(s=>s.file.includes('.p.')).file)).toString('base64');css+=`\n@font-face{font-family:${alias};src:url(data:font/woff2;base64,${font});font-weight:100 900;font-style:normal}`;if(style==='Italic')css+=`\n@font-face{font-family:ProductionFraunces;src:url(data:font/woff2;base64,${font});font-weight:100 900;font-style:italic}`;}
css+='\n:root{--font-fraunces:ProductionFraunces;--font-interface:ProductionJakarta}body{padding:12px}main{container-type:inline-size;container-name:muse-content}';
const noop=()=>{};

function world(empty=false){
 const tables=empty?{}:sampleSocialTables('Stephanie'),rpc=createSampleSocial(tables),me=tables.social_identities?.[0];
 const call=(n,a={})=>rpc(n,a).data;
 return {tables,call,me:me?{publicId:me.public_id,username:me.username,displayName:me.display_name,avatarId:me.avatar_id,discoverable:true,participation:'active',usernameChangedAt:me.username_changed_at,creator:me.creator}:null};
}

function render(name,{seed={},empty=false,filter=null}={}){
 const w=world(empty),friends=w.me?w.call('social_overview').friends:[],posts=w.me?w.call('stream_feed',{p_category:filter,p_limit:20}):[];
 const counters=new Map(),cache=new Map();
 const seeded=file=>{const key=Object.keys(seed).find(k=>file.endsWith(k));if(!key)return React;
  return {...React,useState:initial=>{const i=counters.get(key)??0;counters.set(key,i+1);return React.useState(i in seed[key]?seed[key][i]:initial);}};};
 function component(relative){let file=resolve(root,relative);file=[file,`${file}.ts`,`${file}.tsx`].find(existsSync);if(!file)throw Error(relative);if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
  const output=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  const localRequire=id=>{
   if(id==='react')return seeded(file);
   if(id==='react/jsx-runtime')return require(id);
   if(id.endsWith('.json')){const p=id.startsWith('.')?resolve(dirname(file),id):resolve(root,id.replace(/^@\//,''));return {default:JSON.parse(readFileSync(p,'utf8')),__esModule:true};}
   if(id.endsWith('.css')){const path=id.startsWith('.')?resolve(dirname(file),id):resolve(root,id.replace(/^@\//,''));if(existsSync(path)&&!css.includes(readFileSync(path,'utf8').slice(0,200)))css+='\n'+readFileSync(path,'utf8');return {};}
   if(id.endsWith('/useStreamSources'))return {useStreamSources:()=>({bundle:{books:[],media:[],curated:[],curatedMembers:[],rituals:null,questCompletions:[],today:'',moods:[],dreams:[],tarot:[],fortunes:[],saved:[],chart:null,cards:[],bills:[],sessions:[],episodes:[],seasons:[],activity:[],aspirations:[],aspirationUpdates:[]},loaded:true})};
   if(id.endsWith('/GlassPopover'))return {GlassPopover:({open,label,width=340,children})=>open?React.createElement('div',{className:'muse-popover-panel',role:'dialog','aria-label':label,style:{'--popover-width':`${width}px`,position:'relative',inset:'auto',marginTop:8}},React.createElement('div',{className:'muse-popover-close'},React.createElement('p',{className:'muse-popover-title'},label),React.createElement('button',{className:'muse-close-button','aria-label':`Close ${label}`},'×')),children):null};
   if(id.endsWith('/daily/DailyData'))return {useDailyData:()=>({profile:{id:'preview',timeZone:'America/Los_Angeles'}})};
   if(id==='next/link')return {default:({children,href,...p})=>React.createElement('a',{href,...p},children),__esModule:true};
   if(id==='next/navigation')return {useRouter:()=>({push:noop,replace:noop}),useSearchParams:()=>new URLSearchParams(),usePathname:()=>'/stream'};
   if(id.startsWith('.'))return component(resolve(dirname(file),id));if(id.startsWith('@/'))return component(id.slice(2));return require(id);};
  new Function('require','module','exports',output)(localRequire,m,m.exports);return m.exports;}
 const h=React.createElement,{MusePageHeader}=component('components/MusePageHeader'),{MuseEmptyState}=component('components/design/MuseEmptyState'),{MuseIcon}=component('components/MuseIcon'),{MuseStar}=component('components/MuseStar');
 const {StreamEnvContext}=component('components/stream/StreamContext'),{StreamComposer}=component('components/stream/StreamComposer'),{StreamPostCard}=component('components/stream/StreamPostCard'),{StreamNotifications,StreamSettings}=component('components/stream/StreamNotifications'),{feedFilters}=component('lib/stream/model');
 component('components/stream/Stream');// its CSS
 let page;
 if(!w.me)page=h('main',{className:'muse-page muse-stream'},h(MusePageHeader,{title:'Stream of Consciousness',description:'A little window into your friends’ universes. Optional, private first, never a performance.'}),
  h(MuseEmptyState,{title:'Stream starts with your profile',headingLevel:2,glyph:h('span',{className:'muse-stream-orbit'},h('i'),h('i'),h('i'),h(MuseStar,{size:20})),action:h('a',{className:'muse-button button-primary muse-edge',href:'/profile'},'Create my profile')},'Stream is entirely optional. Create a profile to share little moments with friends you choose. Everything else in Muse stays exactly as private as it is now.'));
 else page=h(StreamEnvContext.Provider,{value:{client:{},me:w.me,friends}},h('main',{className:'muse-page muse-stream'},
  h(MusePageHeader,{title:'Stream of Consciousness',description:'A little window into your friends’ universes. Chronological, private first, never a performance.'},h('div',{className:'muse-stream-header-actions'},h(StreamNotifications),h('button',{type:'button',className:'muse-button muse-edge'},h(MuseIcon,{name:'gear',size:16}),'Settings'))),
  seed.settings?h(StreamSettings):null,
  h('div',{className:'muse-stream-layout'},
   h('aside',{className:'muse-stream-create'},h('h2',{className:'muse-stream-col-title'},'Share a moment'),h(StreamComposer,{onPublished:noop})),
   h('section',{className:'muse-stream-feedcol'},h('div',{className:'muse-stream-feedhead'},h('h2',{className:'muse-stream-col-title'},'The stream'),
     h('div',{className:'muse-chip-row muse-stream-filters','data-scroll':true,role:'group'},feedFilters.map(f=>h('button',{key:f.id??'all',type:'button','aria-pressed':filter===f.id},f.label)))),
    posts.length?h('ol',{className:'muse-stream-feed'},posts.map(p=>h('li',{key:p.id},h(StreamPostCard,{post:p})))):h(MuseEmptyState,{title:'Quiet in the universe today',headingLevel:2,glyph:h(MuseStar,{size:22})},'Nothing here under this filter yet.'),
    posts.length?h('p',{className:'small-label muse-stream-end'},h(MuseStar,{size:12}),' You’re all caught up.'):null))));
 const html=renderToStaticMarkup(page).replaceAll('src="/avatars/',`src="file://${root}/public/avatars/`);
 writeFileSync(`/tmp/muse-production-stream-${name}.html`,`<!doctype html><html data-theme="${process.env.THEME??'nightbloom'}"><style>${css}</style><body><main class="muse-page">${html}</main></body></html>`);console.log(`Rendered ${name}`);
}

const w=world(),notes=w.call('stream_notifications'),comments=w.call('stream_comments',{p_post:'sample-post-1'}),prefs=w.call('stream_preferences');
const cases={
 feed:{},
 empty:{empty:true},
 whimsy:{filter:'whimsy'},
 comments:{seed:{'StreamPostCard.tsx':{0:true},'StreamComments.tsx':{0:comments}}},
 menu:{seed:{'StreamPostCard.tsx':{2:true}}},
 notes:{seed:{'StreamNotifications.tsx':{0:true,1:notes}}},
 settings:{seed:{settings:true,'StreamNotifications.tsx':{2:prefs}}},
};
for(const [name,opts] of Object.entries(cases)){if(process.env.ONLY&&process.env.ONLY!==name)continue;try{render(name,opts);}catch(e){console.error(`${name}: ${e.stack?.split('\n').slice(0,5).join('\n')}`);process.exitCode=1;}}
