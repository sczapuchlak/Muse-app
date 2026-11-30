// Authenticated LOCAL browser QA for Wellness → Meals V2 (seven day columns) and the Rituals week (week at a glance,
// gradient side borders, compact table). Disposable accounts; localhost only. Needs local Supabase and `next dev`.
import assert from 'node:assert/strict';
import {seedAccount,openBrowser,removeAccount,wait,sql} from './qa/books-harness.mjs';
import {seedMeals,seedRituals} from './qa/meals-rituals-seed.mjs';
import {load} from '../tests/helpers.mjs';
const {shiftDate,todayInTimeZone,weekDates}=load('lib/dates'),{readWellness}=load('lib/data/wellness'),{readRituals}=load('lib/data/rituals');
const zone='America/Los_Angeles',today=todayInTimeZone(zone),week=weekDates(today);
let n=0;const check=(ok,label)=>{assert.ok(ok,label);n++;};
const a=await seedAccount();sql(`update public.profiles set time_zone='${zone}' where id='${a.userId}'`);
const seeded=await seedMeals(a.client,today);await seedRituals(a.client,today,{weekOf:shiftDate(today,-7)});
const meals=async()=>(await readWellness(a.client)).state.assignments;
const saved=async(fn,label)=>{for(let i=0;i<60;i++){const r=await meals();if(fn(r)){n++;return r;}await wait(150);}assert.fail(label);};
let ui;
try{
 ui=await openBrowser(a,{shots:process.env.SHOTS});const {evaluate,until,go,viewport,click,type}=ui;
 const openMeals=(d=today)=>go(`/nourish?date=${d}&view=plan`,'document.querySelectorAll(".muse-mw-day").length===7&&!!document.querySelector(".muse-mw-meal")','meals');
 await viewport(1440,1000);await openMeals();
 // Layout: seven columns, one row, one height, Monday first; no second weekday strip on desktop
 const cols=await evaluate(()=>[...document.querySelectorAll('.muse-mw-day')].map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)];}));
 check(cols.every(c=>c[1]===cols[0][1]&&c[3]===cols[0][3]&&Math.abs(c[2]-cols[0][2])<=1),'seven columns, one row, one height, one width');
 check(cols.every((c,i)=>!i||c[0]>cols[i-1][0]),'Monday to Sunday, left to right');
 check(await evaluate(()=>getComputedStyle(document.querySelector('.muse-mw-strip')).display==='none'&&!document.querySelector('.muse-week-strip')),'no second weekday strip on desktop');
 check(await evaluate(()=>/Mon/.test(document.querySelector('.muse-mw-day .muse-mw-dayhead').textContent)),'week starts Monday');
 check(await evaluate(x=>document.querySelector('.muse-mw-day[data-today]')?.getAttribute('aria-label').length>0&&document.querySelectorAll('.muse-mw-day[data-today]').length===1,today),'exactly one today column');
 // Every saved meal shows once, in its day and slot; several entries share a slot
 const shown=await evaluate(()=>[...document.querySelectorAll('.muse-mw-meal')].map(e=>e.closest('.muse-mw-slot').getAttribute('aria-label')+'|'+e.querySelector('.muse-mw-meal-title').textContent));
 const inWeek=seeded.assignments.filter(m=>week.includes(m.date));check(shown.length===inWeek.length,'every planned meal this week is shown');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-mw-slot')].some(s=>s.querySelectorAll('.muse-mw-meal').length===3)),'three breakfast items stack in one slot');
 // Natural height: an empty slot is compact, not a tall fixed box
 check(await evaluate(()=>{const e=document.querySelector('.muse-mw-slot[data-empty]');return e.getBoundingClientRect().height<70;}),'an empty meal is compact');
 check(!(await ui.overflow()),'no sideways page scroll');
 // Add on a past day (editable, never "missed")
 const past=shiftDate(week[0],-1)<today?week[0]:today;
 await evaluate(x=>document.querySelector(`.muse-mw-slot[aria-label^="Lunch"] .muse-mw-add[aria-label*="${x}"]`)?.click(),new Intl.DateTimeFormat('en-US',{month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(`${past}T12:00:00Z`)));
 await until(()=>!!document.querySelector('.muse-meal-form input[type=text]'),'editor opens');
 await type('.muse-meal-form input[type=text]','Grain bowl');await click('.muse-meal-form button[type=submit]');
 await saved(r=>r.some(m=>m.title==='Grain bowl'&&m.date===past&&m.slot==='lunch'),'added');
 await until(()=>[...document.querySelectorAll('.muse-mw-meal-title')].some(b=>b.textContent==='Grain bowl'),'appears');
 // Edit by its name
 await click('.muse-mw-meal-title','Grain bowl');await until(()=>!!document.querySelector('.muse-meal-form input[type=text]'),'edit opens');
 await type('.muse-meal-form input[type=text]','Grain bowl with tahini');await click('.muse-meal-form button[type=submit]','Save meal');
 await saved(r=>r.some(m=>m.title==='Grain bowl with tahini'),'edited');
 // Copy via ⋯ to three days, then Move one, then Remove
 const menu=async(title,label)=>{await evaluate(x=>[...document.querySelectorAll('.muse-mw-meal')].find(m=>m.querySelector('.muse-mw-meal-title').textContent===x).querySelector('.muse-overflow-trigger').click(),title);await until(()=>!!document.querySelector('[role=menu] .popover-choice'),'menu');await click('[role=menu] .popover-choice',label);};
 await menu('Lentil soup','Copy to other days');await until(()=>!!document.querySelector('.muse-meal-form legend'),'copy drawer');
 const lentil=seeded.assignments.find(m=>m.title==='Lentil soup');const before=(await meals()).filter(m=>m.title==='Lentil soup').length;
 await evaluate(()=>[...document.querySelectorAll('.muse-meal-form .choice-button[aria-label]')].slice(5,7).forEach(b=>b.click()));await click('.muse-meal-form button[type=submit]');
 await saved(r=>r.filter(m=>m.title==='Lentil soup').length===before+3,'copied (source day stays ticked, so a duplicate there too), new identities');
 check((await meals()).some(m=>m.id===lentil.id&&m.date===lentil.date),'the original stays');
 await menu('Dinner out','Move to another day');await until(()=>!!document.querySelector('.muse-meal-form input[type=date]'),'move drawer');
 await type('.muse-meal-form input[type=date]',week[6]);await click('.muse-meal-form button[type=submit]','Move meal');
 const out=seeded.assignments.find(m=>m.title==='Dinner out');await saved(r=>r.some(m=>m.id===out.id&&m.date===week[6]),'moved, same identity');
 await menu('Grain bowl with tahini','Remove from this day');await until(()=>!!document.querySelector('.muse-inline-editor'),'confirm');await click('.muse-inline-editor button','Remove from this day');
 await saved(r=>!r.some(m=>m.title==='Grain bowl with tahini'),'removed after confirming');
 // Drag a meal to another day's dinner (same records, identity kept)
 const leftovers=seeded.assignments.find(m=>m.title==='Leftovers');
 await evaluate(([id,label])=>{const dt=new DataTransfer();dt.setData('application/x-muse-meal',id);const t=[...document.querySelectorAll('.muse-mw-slot')].find(s=>s.getAttribute('aria-label').startsWith(label));for(const k of ['dragover','drop'])t.dispatchEvent(new DragEvent(k,{dataTransfer:dt,bubbles:true,cancelable:true}));},[leftovers.id,'Dinner, '+new Intl.DateTimeFormat('en-US',{weekday:'long',month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(`${week[5]}T12:00:00Z`))]);
 await saved(r=>r.some(m=>m.id===leftovers.id&&m.date===week[5]&&m.slot==='dinner'),'drag moves to Saturday dinner');
 // Week switching and back
 await click('.muse-mw-head .muse-ww-round','Next week');await until(()=>/Next week/.test(document.querySelector('.muse-mw-head h3').textContent),'next week');
 check(await evaluate(()=>document.querySelectorAll('.muse-mw-day').length===7&&!document.querySelector('.muse-mw-meal')),'an empty week still shows seven columns');
 await ui.shoot('meals-empty-week');
 await click('.muse-mw-head .muse-ww-link','Back to this week');await until(()=>/This week/.test(document.querySelector('.muse-mw-head h3').textContent),'back');
 // Day heading selects the day (Wellness date)
 await evaluate(()=>document.querySelectorAll('.muse-mw-dayhead button')[2].click());await until(x=>new URLSearchParams(location.search).get('date')===x,'day selected',week[2]);n++;
 // Phone: strip + one day
 await viewport(390,844,true);await openMeals(week[1]);await wait(400);
 check(await evaluate(()=>[...document.querySelectorAll('.muse-mw-day')].filter(e=>getComputedStyle(e).display!=='none').length===1),'phone shows one day');
 check(await evaluate(()=>getComputedStyle(document.querySelector('.muse-mw-strip')).display==='grid'),'phone has the day strip');
 await evaluate(()=>document.querySelectorAll('.muse-mw-strip button')[4].click());await until(x=>document.querySelector('.muse-mw-day[data-selected]')?.getAttribute('aria-label').includes(x),'strip picks Friday','Friday');n++;
 check(!(await ui.overflow()),'no sideways scroll on phone');
 // iPad portrait: the week scrolls inside itself, never the page
 await viewport(1024,1366,true);await openMeals();await wait(400);check(!(await ui.overflow()),'iPad portrait: no page overflow');
 // Grocery List still opens
 await viewport(1440,1000);await go(`/nourish?date=${today}&view=grocery`,'!!document.querySelector(".muse-grocery-sections, .muse-grocery-desk")','grocery');n++;

 // ── Rituals ──
 const openRituals=()=>go('/rituals','!!document.querySelector(".muse-rglance")&&document.querySelectorAll(".muse-rg").length===4','rituals');
 await openRituals();
 check(await evaluate(()=>document.querySelectorAll('.muse-rglance-days button').length===7&&!document.querySelector('.muse-rituals-week-context')),'week at a glance replaces the week strip');
 check(await evaluate(()=>!document.querySelector('.date-navigation')&&!document.querySelector('.muse-rituals-layout')),'no header date picker, no Grid | Focus');
 check(await evaluate(()=>document.querySelectorAll('.muse-rglance-sky .muse-star').length===7),'the week\'s seven stars');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-rg')].every(g=>/gradient/.test(getComputedStyle(g,'::before').backgroundImage)&&parseFloat(getComputedStyle(g,'::before').width)>=6)),'every group has its gradient side border');
 check(await evaluate(()=>{const g=[...document.querySelectorAll('.muse-rg')];return getComputedStyle(g[0],'::before').backgroundImage!==getComputedStyle(g[1],'::before').backgroundImage;}),'each group wears its own gradient');
 await click('.muse-rituals-period button','Previous week');await until(()=>/Last week/.test(document.querySelector('.muse-rituals-period').textContent),'last week');
 check(await evaluate(()=>/\d+%/.test(document.querySelector('.muse-rglance-score strong').textContent)&&document.querySelector('.muse-rglance-score small').textContent.split('/')[1].trim().startsWith(document.querySelector('.muse-rglance-sub').textContent.match(/of (\d+)/)[1])),'band totals agree');
 const sumGroups=await evaluate(()=>[...document.querySelectorAll('.muse-rg-meter-count')].reduce((s,e)=>{const [d,t]=e.textContent.split('/').map(Number);return [s[0]+d,s[1]+t];},[0,0]));
 check(await evaluate(([d,t])=>document.querySelector('.muse-rglance-sub').textContent.startsWith(`${d} of ${t}`),sumGroups),'band = sum of group meters');
 await evaluate(()=>document.querySelectorAll('.muse-rglance-days button')[2].click());await until(()=>document.querySelectorAll('.muse-rglance-days button')[2].getAttribute('aria-pressed')==='true','day picked');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-rg-headrow')].every(h=>h.querySelectorAll('.muse-rg-day')[2].hasAttribute('data-selected'))),'the picked day is the highlighted column in every group');
 check(await evaluate(()=>{const lit=document.querySelectorAll('.muse-rglance-sky>span[data-lit]').length,[d,t]=document.querySelector('.muse-rglance-sub').textContent.match(/(\d+) of (\d+)/).slice(1).map(Number);return lit===Math.round(d/t*7);}),'stars light with the week');
 // Tick vitamins on the picked day
 const vit=(await readRituals(a.client)).state.rituals.find(r=>r.name==='vitamins');
 await evaluate(()=>[...document.querySelectorAll('.muse-rg-row')].find(r=>/vitamins/.test(r.textContent)).querySelector('.muse-ritual-week-cell[data-selected=true] button').click());
 for(let i=0;i<60;i++){const s=(await readRituals(a.client)).state;if(s.entries.some(e=>e.ritualId===vit.id&&e.date===weekDates(shiftDate(today,-7))[2])){n++;break;}if(i===59)assert.fail('ritual tick saves');await wait(150);}
 // Month period keeps working
 await click('.muse-rituals-period .muse-choice-trigger');await until(()=>[...document.querySelectorAll('.muse-choice-options .popover-choice')].some(o=>/This month/.test(o.textContent)),'period menu');
 await evaluate(()=>[...document.querySelectorAll('.muse-choice-options .popover-choice')].find(o=>/This month/.test(o.textContent)).click());await until(()=>/This month/.test(document.querySelector('.muse-rituals-period').textContent),'this month');n++;
 await evaluate(()=>localStorage.setItem('muse.rituals.tracker',JSON.stringify({period:'week',layout:'grid',habitId:'all'})));
 // Collapse keeps the side border
 await openRituals();await click('.muse-rg-tools button','Collapse glow');await until(()=>!!document.querySelector('.muse-rg[data-collapsed]'),'collapsed');n++;await click('.muse-rg-tools button','Expand glow');
 check(!(await ui.overflow()),'rituals: no sideways scroll');
 await viewport(390,844,true);await openRituals();await wait(400);
 check(await evaluate(()=>[...document.querySelector('.muse-rg-body>.muse-rg-row:not(.muse-rg-headrow)').querySelectorAll('.muse-ritual-week-cell')].filter(c=>getComputedStyle(c).display!=='none').length===1),'phone rows show the picked day only');
 check(!(await ui.overflow()),'rituals phone: no sideways scroll');
 check(!ui.errors.length,'no page errors: '+ui.errors.join(' | '));
 console.log(`meals + rituals UI: ${n} checks passed`);
}finally{ui?.close();await removeAccount(a.userId);}
