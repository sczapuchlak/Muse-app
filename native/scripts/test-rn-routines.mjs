// Actual React Native screens in the isolated in-memory web preview, not physical iPhone acceptance.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const base=process.env.MUSE_RN_PREVIEW_URL??'http://localhost:8094';
assert.ok(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
let checks=0;const check=(ok,label)=>{assert.ok(ok,label);console.log('PASS',label);checks++;};
try {
 const p=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
 await p.goto(`${base}/routines`,{waitUntil:'domcontentloaded'});
 await p.getByText('Save something you come back to',{exact:true}).waitFor();check(await p.getByText('Where time went',{exact:true}).count()===0,'Empty library follows the original first-use composition');await p.getByRole('button',{name:'Quick start',exact:true}).click();check(await p.getByRole('dialog').count()===0,'Quick start expands inline, not in a corner or popup');await p.getByRole('textbox',{name:'Custom length',exact:true}).fill('1:30');check(await p.getByRole('button',{name:'Start quick timer',exact:true}).innerText()==='Start 1:30','Quick start accepts original typed durations');await p.getByRole('button',{name:'Quick start',exact:true}).click();await p.getByRole('button',{name:'New routine',exact:true}).click();await p.getByRole('button',{name:'A routine',exact:true}).last().click();await p.getByRole('textbox',{name:'Routine name',exact:true}).fill('Evening ritual');await p.getByRole('textbox',{name:'Add a step',exact:true}).fill('Plank 2s');await p.getByRole('button',{name:'Add step',exact:true}).click();await p.getByText('Plank',{exact:true}).click();await p.getByRole('button',{name:'Save to My steps',exact:true}).click();await p.getByRole('button',{name:'Save',exact:true}).last().click();await p.getByRole('button',{name:'My steps',exact:true}).click();await p.getByText('Plank',{exact:true}).last().waitFor();check(await p.getByText('Plank',{exact:true}).count()>=2,'Reusable step is saved to the native My steps library');await p.getByRole('button',{name:'Cancel',exact:true}).last().click();await p.getByRole('button',{name:'Save',exact:true}).first().click();
 await p.getByRole('textbox',{name:'Search routines',exact:true}).fill('Evening');check(await p.getByText('Evening ritual',{exact:true}).count()===1,'Search finds the saved native routine');
 await p.getByText('Evening ritual',{exact:true}).click();await p.getByText('Practice history',{exact:true}).waitFor();check(await p.getByText('Practice history',{exact:true}).count()===1,'Routine opens read-only steps and its own saved history');
 await p.getByRole('button',{name:'Begin',exact:true}).click();await p.getByRole('button',{name:'Start',exact:true}).click();await p.getByRole('button',{name:'Finish',exact:true}).waitFor();await p.getByRole('button',{name:'Finish',exact:true}).click();await p.getByRole('button',{name:'Save session',exact:true}).click();
 await p.getByText(/1 step · 1 saved session/).waitFor();check(await p.getByText(/1 step · 1 saved session/).count()===1,'Finished session persists in native preview history');
 await p.getByText('Complete',{exact:true}).last().click();await p.getByRole('button',{name:'Correct it',exact:true}).click();await p.getByRole('textbox',{name:'Session note',exact:true}).fill('A calmer evening');await p.getByRole('button',{name:'Save correction',exact:true}).click();
 await p.getByText('Complete',{exact:true}).last().click();await p.getByText('A calmer evening',{exact:true}).waitFor();check(await p.getByText('A calmer evening',{exact:true}).count()===1,'Saved session correction keeps the note');await p.getByRole('button',{name:'Cancel',exact:true}).last().click();
 mkdirSync('/tmp/muse-rn-routines',{recursive:true});await p.screenshot({path:'/tmp/muse-rn-routines/detail.png'});
 check(errors.length===0,`No uncaught native preview errors: ${errors.join('; ')}`);
 console.log(`${checks} native Routines workflow checks passed.`);
} finally {await browser.close();}
