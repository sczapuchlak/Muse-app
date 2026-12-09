import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {load} from '../../tests/helpers.mjs';
const {themes}=load('lib/themes'),browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox']});
const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[],results=[];let external=0;
await ctx.route('**/*',r=>{const u=new URL(r.request().url());return ['file:','data:','blob:'].includes(u.protocol)||u.hostname==='localhost'&&u.port==='8094'?r.continue():(external++,r.abort());});
await ctx.addInitScript(()=>{localStorage.setItem('muse.expo.sampleMode.v1','populated');localStorage.setItem('muse.magic','quiet');});
const p=await ctx.newPage(),ref=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(25000);
try{
 await p.goto('http://localhost:8094/journal');await p.getByLabel('Write or dictate',{exact:true}).waitFor({timeout:90000});
 await ref.goto('file:///tmp/muse-production-journal-analysis.html');await ref.evaluate(()=>document.fonts.ready);
 for(const theme of themes){
  await p.evaluate(id=>localStorage.setItem('muse.theme',id),theme.id);await p.goto('http://localhost:8094/journal?entry=sample-entry-0');await p.getByRole('tab',{name:'Analysis',exact:true}).click();const el=p.getByLabel('Entry analysis',{exact:true});await el.waitFor();await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:`/tmp/muse-native-closeout/journal-theme-${theme.id}-viewport.png`});
  await el.evaluate(el=>{for(let x=el.parentElement;x;x=x.parentElement){x.style.overflow='visible';x.style.maxHeight='none';x.style.height='auto';}});
  await el.screenshot({path:`/tmp/muse-native-closeout/journal-theme-${theme.id}-native.png`});
  await ref.evaluate(id=>document.documentElement.dataset.theme=id,theme.id);await ref.locator('main').screenshot({path:`/tmp/muse-native-closeout/journal-theme-${theme.id}-source.png`});
  const box=await el.boundingBox();assert.ok(box.width<=390&&box.width>=300,`${theme.id}: section fits phone`);results.push({theme:theme.id,width:box.width});console.log(`Captured ${theme.id}`);
 }
 assert.deepEqual(errors,[]);assert.equal(external,0);writeFileSync('/tmp/muse-native-closeout/journal-theme-matrix.json',JSON.stringify({results,errors,externalRequests:external},null,2));console.log(JSON.stringify({passed:results.length,errors,externalRequests:external}));
}finally{await browser.close();}
