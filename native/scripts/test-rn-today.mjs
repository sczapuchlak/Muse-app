// Real React Native components rendered through react-native-web, with in-memory preview stores.
// Start EXPO_PUBLIC_MUSE_PREVIEW=1 npx expo start --web --port 8094 --localhost separately.
// This is not physical iPhone verification. Remote requests are blocked or fixture-backed; no account writes.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { generatedThemes } from '../src/theme/themes.generated.ts';
const base=process.env.MUSE_RN_PREVIEW_URL ?? 'http://localhost:8094';
assert.ok(['localhost','127.0.0.1'].includes(new URL(base).hostname),'Use an isolated local preview');
const shots='/tmp/muse-rn-today-checks';mkdirSync(shots,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.MUSE_LAYOUT_BROWSER ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
let checks=0;
const check=(ok,label)=>{assert.ok(ok,label);console.log('PASS',label);checks++;};
try {
 for(const width of [390,440,320]){
  const p=await b.newPage({viewport:{width,height:844}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.pathname==='/api/astrology/forecast')return r.fulfill({json:{status:'ready',forecast:{preview:'A little room to grow, and a little magic in the ordinary.',sourceUrl:'https://example.test/forecast'}}});
    return u.origin===new URL(base).origin ? r.continue() : r.abort();
  });
  await p.goto(base,{waitUntil:'domcontentloaded'});
  await p.getByText('The Daily Edit',{exact:true}).waitFor();
  await p.getByText('Pilates',{exact:true}).waitFor(); // In-memory sample; never operate on a signed-in account.
  const forecast=p.getByRole('button',{name:'Read full forecast',exact:true});await forecast.waitFor();
  check(await forecast.evaluate(n=>!!n.querySelector('[style*="linear-gradient"]')),`${width}: forecast action uses the translucent selection gradient`);
  const source=p.getByText('A little room to grow, and a little magic in the ordinary.',{exact:true});
  check(await source.evaluate(n=>getComputedStyle(n).fontFamily.includes('Jakarta')),`${width}: forecast keeps the interface face`);
  const art=p.getByLabel(/This week: .* of 7 days written/).first();await art.scrollIntoViewIfNeeded();
  check(await art.evaluate(n=>{const width=n.getBoundingClientRect().width,parent=n.parentElement;return width>innerWidth*.7&&Math.abs(width/ n.getBoundingClientRect().height -220/64)<.02&&width<=parent.getBoundingClientRect().width+1;}),`${width}: Journal constellation fills its available width at web proportions`);
  if(width===390){
    await p.screenshot({path:`${shots}/journal.png`});
    await p.getByRole('button',{name:'Add feeling',exact:true}).click();
    await p.getByRole('button',{name:'Add your own feeling',exact:true}).click();
    await p.getByRole('textbox',{name:'Feeling name'}).fill('A little electric');await p.getByRole('radio',{name:'Pleasant, high energy',exact:true}).click();
    await p.getByRole('button',{name:'Add feeling',exact:true}).last().click();
    await p.getByRole('button',{name:'Favorite A little electric',exact:true}).click();
    await p.getByRole('button',{name:'Favorites',exact:true}).click();
    check(await p.getByRole('button',{name:'A little electric',exact:true}).count()===1,'custom feeling is searchable and favoritable');
    await p.getByRole('button',{name:'Your feelings',exact:true}).click();await p.getByRole('button',{name:'Edit',exact:true}).click();
    await p.getByRole('textbox',{name:'Feeling name'}).fill('Changed in my library');await p.getByRole('radio',{name:'Unpleasant, low energy',exact:true}).click();await p.getByRole('button',{name:'Save feeling',exact:true}).click();
    await p.getByRole('button',{name:'Done',exact:true}).click();
    check(await p.getByRole('button',{name:'Remove feeling: A little electric',exact:true}).count()===1,'library rename leaves the saved check-in snapshot intact');
    await p.getByRole('button',{name:'Add feeling',exact:true}).click();await p.getByRole('button',{name:'Your feelings',exact:true}).click();await p.getByRole('button',{name:'Delete',exact:true}).click();await p.getByRole('button',{name:'Confirm delete',exact:true}).click();await p.getByRole('button',{name:'Done',exact:true}).click();
    check(await p.getByRole('button',{name:'Remove feeling: A little electric',exact:true}).count()===1,'library deletion leaves the saved check-in snapshot intact');
    await p.screenshot({path:`${shots}/mood.png`});
    for(const id of (process.env.MUSE_RN_FAST ? [] : Object.keys(generatedThemes))){
      await p.evaluate(id=>localStorage.setItem('muse.theme',id),id);await p.reload({waitUntil:'domcontentloaded'});await forecast.waitFor();
      check(await forecast.evaluate(n=>!!n.querySelector('[style*="linear-gradient"]')),`${id}: native translucent action retains the selection gradient`);
      check(await forecast.evaluate((n,color)=>{const probe=document.createElement('span');probe.style.color=color;document.body.append(probe);const expected=getComputedStyle(probe).color;probe.remove();return [...n.querySelectorAll('[dir=auto]')].some(t=>getComputedStyle(t).color===expected);},generatedThemes[id].colors.selectedText),`${id}: translucent action uses tinted selection ink`);
    }
  }
  // Open the route directly: Expo's development warning toast can cover the bottom navigation in Chromium.
  await p.goto(`${base}/planner`,{waitUntil:'domcontentloaded'});
  const strip=p.getByRole('tablist',{name:'Week containing the selected day',exact:true});
  const selector=p.getByRole('button',{name:'Tasks view: Scheduled Board',exact:true});await selector.waitFor();
  const selectedDate=()=>strip.getByRole('tab').evaluateAll(ns=>ns.find(n=>n.querySelector('[style*="linear-gradient"]'))?.getAttribute('aria-label'));
  const original=await selectedDate();check(!!original,`${width}: one day is visually selected`);
  check(await strip.evaluate((n)=>n.getBoundingClientRect().bottom<=document.querySelector('[aria-label="Tasks view: Scheduled Board"]').getBoundingClientRect().top),`${width}: Planner view controls are beneath the dates`);
  await selector.click();await p.getByRole('menuitem',{name:'Running List',exact:true}).click();
  check(await strip.count()===1&&await selectedDate()===original,`${width}: switching to Running List keeps one shared strip and selected date`);
  check(await p.getByRole('button',{name:'Previous week',exact:true}).count()===0,`${width}: Running List has no duplicate date-range toolbar`);
  await p.getByRole('button',{name:'Next planning day',exact:true}).click();
  check(await selectedDate()!==original,`${width}: shared date arrows work in Running List`);
  await p.screenshot({path:`${shots}/running-${width}.png`});
  await p.getByRole('button',{name:'Tasks view: Running List',exact:true}).click();await p.getByRole('menuitem',{name:'Scheduled Board',exact:true}).click();
  check(await selectedDate()!==original,`${width}: returning to the board retains the new date`);
  check(errors.length===0,`${width}: no uncaught preview errors`);await p.close();
 }
 console.log(`${checks} real native-browser checks passed. Artifacts: ${shots}`);
}finally{await b.close();}
