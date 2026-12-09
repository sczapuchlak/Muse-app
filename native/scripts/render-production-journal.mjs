// Read-only static reference from the Production-equivalent Journal JSX/CSS, with the same local records.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,dirname} from 'node:path';
import ts from 'typescript';
import {load} from '../../tests/helpers.mjs';
const require=createRequire(new URL('../../package.json',import.meta.url)),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),root=resolve(new URL('../..',import.meta.url).pathname);
const {createSampleBackend}=load('native/src/data/sampleBackend'),{loadJournal}=load('lib/journal/persistence'),{sampleRecords}=load('native/src/data/samples'),client=createSampleBackend(),state=await loadJournal(client,'preview'),today=sampleRecords().tables.journal_conversations[0].local_date;
const manifest=JSON.parse(readFileSync(new URL('../assets/fonts/production-fonts.json',import.meta.url),'utf8'));
let css=['app/globals.css','app/themes.css','app/typography.css','app/design-language.css','app/surfaces.css','app/sky.css','app/materials.css','components/journal/Journal.css','components/journal/JournalArt.css'].map(f=>existsSync(resolve(root,f))?readFileSync(resolve(root,f),'utf8'):'').join('\n');
for(const [family,style,alias] of [['Fraunces','Regular','ProductionFraunces'],['Fraunces','Italic','ProductionFrauncesItalic'],['Plus Jakarta Sans','Regular','ProductionJakarta']]){const role=manifest.roles.find(r=>r.sourceFamily===family&&r.style===style),source=role.sources.find(s=>s.file.includes('.p.')),font=readFileSync(resolve(root,'.next/static/media',source.file)).toString('base64');css+=`\n@font-face{font-family:${alias};src:url(data:font/woff2;base64,${font});font-weight:100 900;font-style:normal}`;if(style==='Italic')css+=`\n@font-face{font-family:ProductionFraunces;src:url(data:font/woff2;base64,${font});font-weight:100 900;font-style:italic}`;}
css+='\n:root{--font-fraunces:ProductionFraunces;--font-interface:ProductionJakarta}body{padding:12px}main{container-type:inline-size;container-name:muse-content}';
for(const period of ['week','month','year']){
 const cache=new Map();
 function component(relative){let file=resolve(root,relative);file=[file,`${file}.ts`,`${file}.tsx`].find(existsSync);if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);const source=readFileSync(file,'utf8').replace('useState<Period>("week")',`useState<Period>("${period}")`),output=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;const localRequire=id=>id.endsWith('.css')?{}:id==='./useJournal'?{useJournal:()=>({state,today,ai:{enabled:false,model:null},client,userId:'preview'})}:id==='next/link'?({default:({children,href})=>React.createElement('a',{href},children),__esModule:true}):id.startsWith('.')?component(resolve(dirname(file),id)):id.startsWith('@/')?component(id.slice(2)):require(id);new Function('require','module','exports',output)(localRequire,m,m.exports);return m.exports;}
 const {InsightsView}=component('components/journal/InsightsView'),html=renderToStaticMarkup(React.createElement(InsightsView,{open:()=>{}}));
 writeFileSync(`/tmp/muse-production-journal-${period}.html`,`<!doctype html><html data-theme="nightbloom"><style>${css}</style><body><main class="mj-page">${html}</main></body></html>`);
}
console.log('Rendered the original Journal Insights JSX/CSS for week, month and year; static local references, not authenticated Production interaction tests.');
