// Static reference from the actual Production-equivalent JSX/CSS. No app/server/account is opened.
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {load} from '../../tests/helpers.mjs';
const require=createRequire(new URL('../../package.json',import.meta.url)),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const {ReadingSection}=load('components/insights/glance/ReadingSection'),{readingGlance,currentlyReading,glanceRange}=load('lib/insights/glance'),{sampleRecords}=load('native/src/data/samples');
const records=sampleRecords().whimsy,today=new Date().toLocaleDateString('en-CA',{timeZone:'America/Los_Angeles'});
const html=renderToStaticMarkup(React.createElement(ReadingSection,{period:'week',reading:readingGlance(records.books,records.sessions,glanceRange('week',today)),nightstand:currentlyReading(records.books,records.sessions),status:{loaded:true},onRetry:()=>{},mode:'pages',saving:false,onMode:()=>{},wide:true}));
const files=['app/globals.css','app/themes.css','app/typography.css','app/design-language.css','app/surfaces.css','app/sky.css','components/insights/glance/Glance.css','components/insights/glance/GlanceGlow.css','components/design/EntryCarousel.css','components/whimsy/Bookshelf.css','components/whimsy/CoverGlow.css'];
let css=files.map(f=>{try{return readFileSync(new URL('../../'+f,import.meta.url),'utf8');}catch{return '';}}).join('\n');
const manifest=JSON.parse(readFileSync(new URL('../assets/fonts/production-fonts.json',import.meta.url),'utf8'));
for(const [family,style,alias] of [['Fraunces','Regular','ProductionFraunces'],['Fraunces','Italic','ProductionFrauncesItalic'],['Plus Jakarta Sans','Regular','ProductionJakarta']]){
 const role=manifest.roles.find(r=>r.sourceFamily===family&&r.style===style),source=role.sources.find(s=>s.file.includes('.p.'));if(!source)throw Error('Missing original Latin font');
 const font=readFileSync(new URL('../../.next/static/media/'+source.file,import.meta.url)).toString('base64');css+=`\n@font-face{font-family:${alias};src:url(data:font/woff2;base64,${font});font-weight:100 900;font-style:normal}`;
 if(style==='Italic')css+=`\n@font-face{font-family:ProductionFraunces;src:url(data:font/woff2;base64,${font});font-weight:100 900;font-style:italic}`;
}
css+='\n:root{--font-fraunces:ProductionFraunces;--font-interface:ProductionJakarta}body{padding:12px}main{container-type:inline-size;container-name:muse-content}';
writeFileSync('/tmp/muse-production-reading-reference.html',`<!doctype html><html data-theme="nightbloom"><style>${css}</style><body><main class="muse-glance">${html}</main><script>/* Same ResizeObserver column calculation as EntryCarousel; static reference only. */for(const track of document.querySelectorAll('.muse-entry-carousel-track')){const perPage=Math.max(1,Math.floor((track.clientWidth+12)/(150+12)));track.style.gridTemplateColumns='repeat('+perPage+',minmax(0,1fr))';}</script></body></html>`);
console.log('Rendered Production-equivalent Bookshelf JSX and CSS to a local reference.');
