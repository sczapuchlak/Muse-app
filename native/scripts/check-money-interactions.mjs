import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox']});
const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];let external=0,checks=0;
await ctx.route('**/*',r=>{const u=new URL(r.request().url());return ['file:','blob:','data:'].includes(u.protocol)||u.hostname==='localhost'&&u.port==='8094'?r.continue():(external++,r.abort());});
await ctx.addInitScript(()=>{if(!localStorage.getItem('muse.expo.sampleMode.v1'))localStorage.setItem('muse.expo.sampleMode.v1','populated');localStorage.setItem('muse.magic','quiet');});
const p=await ctx.newPage();p.setDefaultTimeout(25000);p.setDefaultNavigationTimeout(90000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
const tab=name=>p.getByRole('tab',{name,exact:true});
const close=async()=>{await p.getByRole('button',{name:'Close',exact:true}).last().click();};
try {
 await p.goto('http://localhost:8094/money');await tab('Overview').waitFor({timeout:90000});
 for(const [theme,width] of [['nightbloom',390],['astral',320],['iridescent',440]]) {
  await p.evaluate(t=>localStorage.setItem('muse.theme',t),theme);await p.setViewportSize({width,height:844});await p.reload();await tab('Overview').waitFor();
  for(const name of ['Overview','Paychecks','Spending','Recurring','Cards','Categories']) {
   await tab(name).click();await p.waitForTimeout(150);assert.equal(await tab(name).getAttribute('aria-selected'),'true');checks++;
   if(name==='Recurring'){
    const rows=p.getByLabel(/^Recurring row:/);assert.ok(await rows.count());for(const el of await rows.all()){const box=await el.boundingBox();assert.ok(box.height<=82,`${theme}/${width}: ledger row ${box.height}`);assert.ok(box.x>=0&&box.x+box.width<=width+1,`${theme}/${width}: ledger fits`);}checks++;
    await rows.first().screenshot({path:`/tmp/muse-native-closeout/money-row-${theme}-${width}.png`});
   }
   await p.screenshot({path:`/tmp/muse-native-closeout/money-${name.toLowerCase()}-${theme}-${width}.png`,fullPage:true});
  }
 }
 await p.setViewportSize({width:390,height:844});await tab('Recurring').click();
 const search=p.getByLabel('Search recurring payments',{exact:true});await search.fill('no-such-sample-payment');await p.getByText('Nothing matches.',{exact:true}).waitFor();await search.fill('');checks++;
 await p.getByRole('button',{name:'Filters',exact:true}).click();await p.getByText('Filter recurring payments',{exact:true}).waitFor();await p.getByRole('button',{name:'Done',exact:true}).last().click();checks++;
 await p.getByRole('button',{name:/Details for Water/}).first().click();await p.getByText('Recent dates',{exact:true}).waitFor();await close();checks++;
 await tab('Categories').click();await p.getByRole('button',{name:'Next Categories',exact:true}).click();await p.getByRole('button',{name:'Previous Categories',exact:true}).waitFor();checks++;
 await tab('Paychecks').click();await p.getByRole('button',{name:'Edit paycheck',exact:true}).click();await p.getByRole('textbox',{name:'Name',exact:true}).waitFor();await close();checks++;
 await tab('Cards').click();await p.getByRole('button',{name:'Details for Chase Sapphire',exact:true}).click();await p.getByRole('button',{name:'Record payment',exact:true}).waitFor();await close();checks++;
 await p.evaluate(()=>localStorage.setItem('muse.expo.sampleMode.v1','empty'));await p.reload();await tab('Overview').waitFor();
 for(const name of ['Overview','Paychecks','Spending','Recurring','Cards','Categories']){await tab(name).click();await p.waitForTimeout(100);checks++;}
 assert.deepEqual(errors,[]);assert.equal(external,0);console.log(JSON.stringify({passed:checks,errors,externalRequests:external}));
} catch(e){await p.screenshot({path:'/tmp/muse-native-closeout/money-interactions-error.png'});console.error((await p.locator('body').innerText()).slice(-5000));throw e;}finally{await browser.close();}
