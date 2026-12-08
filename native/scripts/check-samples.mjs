import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:390,height:844}});
await context.route('**/*',route=>{const u=new URL(route.request().url());return u.hostname==='localhost'&&u.port==='8094'?route.continue():route.abort();});
await context.addInitScript(()=>{if(!localStorage.getItem('muse.expo.sampleMode.v1'))localStorage.setItem('muse.expo.sampleMode.v1','populated');localStorage.setItem('muse.theme','iridescent');});
const page=await context.newPage();const errors=[],failures=[];page.on('pageerror',e=>errors.push(e.stack));
for(const path of ['/','/planner','/wellness','/mood','/wellness?tab=plan','/wellness?tab=grocery','/rituals','/routines','/money','/mindspace/board','/mindspace/spaces','/books','/journal','/dreams','/envision','/envision?view=bucket','/envision?view=inner-compass','/envision?view=vision-boards','/tarot','/observatory','/futurelog','/fortunes','/side-quests','/insights','/reflections','/intentions','/settings']){
 errors.length=0;await page.goto('http://localhost:8094'+path);await page.getByRole('button',{name:'Expo sample data controls'}).waitFor({timeout:90000});await page.waitForTimeout(500);const body=await page.locator('body').innerText();console.log(JSON.stringify({path,errors,text:body.slice(-650)}));if(errors.length)failures.push({path,errors:[...errors]});if(path==='/wellness?tab=plan'||path==='/mindspace/spaces'||path==='/insights')await page.screenshot({path:'/tmp/muse-sample-'+path.split('?')[0].replaceAll('/','')+'.png'});
}
await browser.close();if(failures.length)throw Error(JSON.stringify(failures));
