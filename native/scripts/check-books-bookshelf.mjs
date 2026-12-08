// Local sample check: the Books setting "Show my current read on the Daily Edit" drives the Daily Edit Bookshelf card
// within one app session; Empty samples show no Bookshelf. Only localhost is reachable; every other request is aborted.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const port=process.env.PORT??'8133',origin=`http://localhost:${port}`,shots=process.env.SHOTS??'/tmp';
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const context=await browser.newContext({viewport:{width:390,height:844}});let external=0;
await context.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname==='localhost'&&u.port===port)return r.continue();external++;return r.abort();});
await context.addInitScript(()=>{if(!localStorage.getItem('muse.expo.sampleMode.v1'))localStorage.setItem('muse.expo.sampleMode.v1','populated');});
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
const toast=async()=>{const t=await page.locator('#error-toast').innerText().catch(()=>'');if(t.trim())console.log('toast:',t.slice(0,600));};
const shelf=()=>page.getByText('Bookshelf',{exact:true});
const toBooks=async()=>{await page.addStyleTag({content:'#error-toast{display:none!important}'});await page.getByRole('tab',{name:/More/}).click();await page.waitForTimeout(800);await page.getByText('MORE FROM MUSE',{exact:false}).waitFor();await page.getByText('Books',{exact:true}).last().click();await page.waitForTimeout(800);await page.screenshot({path:`${shots}/books-nav.png`});await page.getByRole('button',{name:'Books settings'}).last().waitFor();};
const toToday=async()=>{await toast();await page.addStyleTag({content:'#error-toast{display:none!important}'});await page.getByRole('tab',{name:/Today/}).click();await page.getByText('Preferences',{exact:true}).waitFor();await page.waitForTimeout(800);};
const setSwitch=async(on)=>{await page.getByRole('button',{name:'Books settings'}).last().click();const sw=page.getByRole('switch').first();await sw.waitFor();assert.equal(await sw.isChecked(),!on);await sw.click();for(let i=0;i<40&&await sw.isChecked()!==on;i++)await page.waitForTimeout(250);assert.equal(await sw.isChecked(),on,'switch saved');await page.getByRole('button',{name:/Cancel|Close/}).first().click();};
await page.goto(origin+'/');await shelf().waitFor({timeout:30000});
await page.screenshot({path:`${shots}/bookshelf-on.png`});
await toBooks();await toast();await setSwitch(false);await toToday();assert.equal(await shelf().count(),0,'Bookshelf hidden after the setting is off');
await toBooks();await setSwitch(true);await toToday();await shelf().waitFor();
await page.getByRole('button',{name:'Expo sample data controls'}).click();await page.getByRole('button',{name:'Use empty samples',exact:true}).click();await page.getByText('Sample data · Empty · Switch',{exact:true}).waitFor();await page.waitForTimeout(1500);
assert.equal(await shelf().count(),0,'Empty samples have no Bookshelf preference');
await page.getByRole('button',{name:'Expo sample data controls'}).click();await page.getByRole('button',{name:'Use populated samples',exact:true}).click();await shelf().waitFor();
assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:5,externalRequestsBlocked:external}));await browser.close();
