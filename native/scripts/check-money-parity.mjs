import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox']}),ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];let external=0;
await ctx.route('**/*',r=>{const u=new URL(r.request().url());return ['file:','blob:','data:'].includes(u.protocol)||u.hostname==='localhost'&&u.port==='8094'?r.continue():(external++,r.abort());});
await ctx.addInitScript(()=>{localStorage.setItem('muse.expo.sampleMode.v1','populated');localStorage.setItem('muse.theme','nightbloom');localStorage.setItem('muse.magic','quiet');});
const page=await ctx.newPage();page.setDefaultTimeout(25000);page.setDefaultNavigationTimeout(90000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.error(m.text());});
try{
 await page.goto('http://localhost:8094/money');await page.getByRole('tab',{name:'Overview',exact:true}).waitFor({timeout:90000});await page.getByLabel('Recorded spending',{exact:true}).waitFor();
 for(const [id,name] of [['overview','Overview'],['paychecks','Paychecks'],['spending','Spending'],['recurring','Recurring'],['cards','Cards'],['categories','Categories']]){
  await page.getByRole('tab',{name,exact:true}).click();await page.waitForTimeout(400);await page.screenshot({path:`/tmp/muse-native-closeout/money-${id}-native.png`});
  const ref=await ctx.newPage();await ref.goto(`file:///tmp/muse-production-money-${id}.html`);await ref.evaluate(()=>document.fonts.ready);await ref.screenshot({path:`/tmp/muse-native-closeout/money-${id}-source.png`});await ref.close();console.log(`Captured ${name}`);
  if(id==='recurring'){
   const rows=page.getByLabel(/^Recurring row:/);assert.ok(await rows.count()>0);const box=await rows.first().boundingBox();assert.ok(box.height<=82,`Recurring rows must stay compact: ${box.height}`);
   await rows.first().screenshot({path:'/tmp/muse-native-closeout/money-recurring-row.png'});
  }
 }
 assert.deepEqual(errors,[]);assert.equal(external,0);console.log(JSON.stringify({pages:6,errors,externalRequests:external}));
}catch(e){await page.screenshot({path:'/tmp/muse-native-closeout/money-parity-error.png'});console.error((await page.locator('body').innerText()).slice(-3500));throw e;}finally{await browser.close();}
