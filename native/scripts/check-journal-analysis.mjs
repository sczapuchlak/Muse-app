import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const records=JSON.parse(readFileSync(new URL('../src/data/sampleRecords.generated.json',import.meta.url),'utf8')),chapter=records.tables.inner_chapters[0];
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:390,height:844}});let external=0;const errors=[];
await context.route('**/*',r=>{const u=new URL(r.request().url());return ['file:','data:'].includes(u.protocol)||u.hostname==='localhost'&&u.port==='8094'?r.continue():(external++,r.abort());});
await context.addInitScript(()=>{localStorage.setItem('muse.expo.sampleMode.v1','populated');localStorage.setItem('muse.theme','nightbloom');});
const page=await context.newPage();page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));const button=name=>page.getByRole('button',{name,exact:true}),tab=name=>page.getByRole('tab',{name,exact:true});
try{
 await page.goto('http://localhost:8094/journal');await page.getByLabel('Write or dictate',{exact:true}).waitFor({timeout:90000});await tab('History').click();await page.getByRole('button',{name:/Sample · Little things that felt good,/}).click();await tab('Analysis').click();await page.getByText(/Sample overview: You made room/).waitFor();await page.getByText('Sample insight: A slower pace can make more room for what you enjoy.',{exact:true}).waitFor();assert.equal(await button('Write an analysis').count(),0);
 const section=page.getByLabel('Entry analysis',{exact:true}),styles=await section.evaluate(el=>{const saved=[];for(let p=el.parentElement;p;p=p.parentElement){saved.push(p.style.cssText);p.style.overflow='visible';p.style.maxHeight='none';p.style.height='auto';}return saved;});await section.screenshot({path:'/tmp/muse-native-closeout/journal-analysis-native.png'});await section.evaluate((el,styles)=>{let i=0;for(let p=el.parentElement;p;p=p.parentElement)p.style.cssText=styles[i++];},styles);
 const reference=await context.newPage();await reference.goto('file:///tmp/muse-production-journal-analysis.html');await reference.evaluate(()=>document.fonts.ready);await reference.waitForTimeout(2200);await reference.locator('main').screenshot({path:'/tmp/muse-native-closeout/journal-analysis-production-source.png'});await reference.close();

 await button('Edit your summary').click();await page.getByLabel('Summary',{exact:true}).fill('Sample · A summary in my own words.');await button('Save summary').click();await page.getByText('Sample · A summary in my own words.',{exact:true}).waitFor();
 await button('Dismiss “Sample reflection: Small enjoyable moments deserve a place in your plans.”').click();await page.getByText('Sample reflection: Small enjoyable moments deserve a place in your plans.',{exact:true}).waitFor({state:'hidden'});
 await button('Remember').click();await page.getByText('Remember this?',{exact:true}).waitFor({state:'hidden'});
 await button('Replace creativity on this entry').click();await page.getByLabel('Replace creativity',{exact:true}).fill('sample-new-tag');await button('Replace').click();await page.getByRole('button',{name:'#sample-new-tag',exact:true}).waitFor();await button('Remove creativity').waitFor({state:'hidden'});
 await button('Link chapters: Link…').click();await page.getByRole('menuitem',{name:chapter.title,exact:true}).click();await button(`Unlink ${chapter.title}`).waitFor();await button(`Unlink ${chapter.title}`).click();await button(`Unlink ${chapter.title}`).waitFor({state:'hidden'});
 await tab('Conversation').click();await tab('Analysis').click();await page.getByText('Sample · A summary in my own words.',{exact:true}).waitFor();assert.equal(await page.getByText('Sample reflection: Small enjoyable moments deserve a place in your plans.',{exact:true}).count(),0);assert.equal(await button('Remember').count(),0);
 await page.screenshot({path:'/tmp/muse-native-closeout/journal-analysis.png'});assert.deepEqual(errors,[]);assert.equal(external,0);console.log(JSON.stringify({passed:10,externalRequests:external,errors}));
}finally{await browser.close();}
