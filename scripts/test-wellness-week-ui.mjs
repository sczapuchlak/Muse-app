// Authenticated LOCAL browser QA for Wellness → Goals V2 (weekly planner). Disposable account; localhost only.
import assert from 'node:assert/strict';
import {seedAccount,openBrowser,removeAccount,wait,sql,admin} from './qa/books-harness.mjs';
import {load} from '../tests/helpers.mjs';
const {shiftDate,weekDates,todayInTimeZone}=load('lib/dates'),zone='America/Los_Angeles',today=todayInTimeZone(zone),week=weekDates(today);
let n=0;const check=(ok,label)=>{assert.ok(ok,label);n++;};
const a=await seedAccount(),other=await seedAccount();sql(`update public.profiles set time_zone='${zone}' where id='${a.userId}'`);
const read=async()=>{const {data,error}=await a.client.rpc('read_wellness');if(error)throw error;return data.state;};
const saved=async(fn,label)=>{for(let i=0;i<60;i++){const s=await read();if(fn(s)){n++;return s;}await wait(150);}assert.fail(label);};
let ui;
try{
 ui=await openBrowser(a,{shots:process.env.WEEK_SHOTS});const {evaluate,until,go,viewport}=ui;
 const open=async(d=today)=>go(`/nourish?view=goals&date=${d}`,'!!document.querySelector(".muse-ww-bars")&&!document.querySelector("[aria-busy=true] .muse-ww")','goals');
 const col=week.indexOf(today);
 const addTo=async(i,name,opts={})=>{await evaluate(i=>document.querySelectorAll('.muse-ww-day')[i].querySelector('.muse-ww-add').click(),i);await until(()=>!!document.querySelector('.muse-ww-ed input[type=text]'),'add opens');
  await evaluate(v=>{const e=document.querySelector('.muse-ww-ed input[type=text]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,v);e.dispatchEvent(new Event('input',{bubbles:true}));},name);
  await until(v=>[...document.querySelectorAll('.muse-ww-choice')].some(b=>b.textContent===v)||!!document.querySelector('.muse-ww-new'),'choices',name);
  await evaluate(({name,opts})=>{const c=[...document.querySelectorAll('.muse-ww-choice')].find(b=>b.textContent===name);if(c){c.click();return;}const t=[...document.querySelectorAll('.muse-ww-seg button')].find(b=>b.textContent===opts.type);t?.click();},{name,opts});await wait(150);
  await evaluate(()=>document.querySelector('.muse-ww-new button[type=submit]')?.click());await until(()=>!document.querySelector('.muse-ww-ed'),'add closes');};
 const names=i=>evaluate(i=>[...document.querySelectorAll('.muse-ww-day')[i].querySelectorAll('.muse-ww-chip')].map(c=>c.querySelector('.muse-ww-chip-name span').textContent+':'+c.dataset.status),i);
 await viewport(1440,900);await open();
 check(await evaluate(()=>/No goals yet/.test(document.querySelector('.muse-ww-band').textContent)&&!!document.querySelector('.muse-ww-add')),'no goals yet, and the week is still usable');
 check(await evaluate(()=>!document.querySelector('.muse-ww-cal')&&!document.querySelector('.muse-ww-macro')),'nutrition rows are hidden until asked for');
 // Several workouts on one day
 await addTo(col,'Legs',{type:'Strength'});await addTo(col,'Rowing',{type:'Cardio'});await addTo(col,'Stretching',{type:'Mobility'});
 check(JSON.stringify(await names(col))==='["Legs:planned","Rowing:planned","Stretching:planned"]','three separate workouts on one day');
 await evaluate(i=>document.querySelectorAll('.muse-ww-day')[i].querySelectorAll('button.muse-ww-check')[0].click(),col);
 await until(i=>document.querySelectorAll('.muse-ww-day')[i].querySelectorAll('[aria-checked=true]').length===1,'one checked',col);
 check(JSON.stringify(await names(col))==='["Legs:completed","Rowing:planned","Stretching:planned"]','checking Legs leaves Rowing alone');
 let s=await saved(s=>s.activities.length===1&&s.movement.find(d=>d.date===today)?.typeIds.length===3,'saved as one record and three plans');
 const legs=s.types.find(t=>t.name==='Legs');check(legs.category==='strength'&&s.activities[0].typeId===legs.id&&s.activities[0].date===today,'the record keeps its type, category and real date');
 check(await evaluate(()=>/1 of 3 planned done/.test(document.querySelector('.muse-ww-band').textContent)),'planned and done shown apart');
 // Duration, then uncheck and recheck without duplicates
 await evaluate(i=>document.querySelectorAll('.muse-ww-day')[i].querySelector('.muse-ww-chip-name').click(),col);await until(()=>!!document.querySelector('.muse-ww-ed input[type=number]'),'workout editor');
 await ui.type('.muse-ww-ed input[type=number]','52');await evaluate(()=>[...document.querySelectorAll('.muse-ww-ed button')].find(b=>b.textContent==='Done').click());await saved(s=>s.activities[0]?.durationMinutes===52,'minutes save on the same record');
 await evaluate(i=>document.querySelectorAll('.muse-ww-day')[i].querySelectorAll('button.muse-ww-check')[1].click(),col);await saved(s=>s.activities.length===2,'second workout completes');
 await evaluate(i=>document.querySelectorAll('.muse-ww-day')[i].querySelectorAll('button.muse-ww-check')[1].click(),col);await saved(s=>s.activities.length===1,'unchecking removes only its record');
 // Rest day, move, remove
 const restCol=col===0?1:0,restDate=week[restCol];
 await evaluate(i=>document.querySelectorAll('.muse-ww-day')[i].querySelector('.muse-ww-add').click(),restCol);await until(()=>!!document.querySelector('.muse-ww-restbtn'),'rest');await ui.click('.muse-ww-restbtn');
 await saved(s=>Object.values(s.movement.find(d=>d.date===restDate)?.outcomes??{}).includes('rest'),'a rest day is an outcome');
 check(await evaluate(i=>{const c=document.querySelectorAll('.muse-ww-day')[i].querySelector('.muse-ww-chip[data-rest]');return !!c&&!c.querySelector('button.muse-ww-check');},restCol),'rest is not something to check off');
 check((await read()).activities.length===1,'rest never counts as a workout');
 const moveCol=col===6?5:col+1;
 await evaluate(i=>[...document.querySelectorAll('.muse-ww-day')[i].querySelectorAll('.muse-ww-chip-name')].find(b=>/Stretching/.test(b.textContent)).click(),col);await until(()=>!!document.querySelector('.muse-ww-ed [aria-label="Move to another day"]'),'move');
 await evaluate(i=>document.querySelectorAll('.muse-ww-ed [aria-label="Move to another day"] button')[i].click(),moveCol);
 await saved(s=>{const id=s.types.find(t=>t.name==='Stretching').id;return s.movement.find(d=>d.date===week[moveCol])?.typeIds.includes(id)&&!s.movement.find(d=>d.date===today).typeIds.includes(id);},'a plan moves to another day');
 // +N more
 for(const w of ['Yoga','Walk','Cardio','Upper'])await addTo(col,w,{type:'Other'});
 check(await evaluate(i=>{const d=document.querySelectorAll('.muse-ww-day')[i];return d.querySelectorAll('.muse-ww-chip').length===3&&/\+3 more/.test(d.textContent);},col),'a busy day previews three and says +3 more');
 await evaluate(i=>document.querySelectorAll('.muse-ww-day')[i].querySelector('.muse-ww-more').click(),col);await until(()=>document.querySelectorAll('.muse-ww-daypanel[data-open] .muse-ww-chip').length===6,'the day opens with all six');n++;
 // Water: one owner with Daily Edit
 await evaluate(i=>document.querySelectorAll('.muse-ww-grid .muse-ww-water')[i].click(),col);await until(()=>!!document.querySelector('.muse-ww-choice[data-water]'),'water');await ui.click('.muse-ww-choice[data-water]');
 const w1=await saved(s=>s.water.find(w=>w.date===today)?.total>0,'water saves');const first=w1.water.find(w=>w.date===today).total;
 await go('/','!!document.querySelector(".water-quantity strong")&&!/^0/.test(document.querySelector(".water-quantity strong").textContent)','daily edit');
 check((await ui.text('.water-quantity strong')).startsWith(String(first)),'Daily Edit shows the same total');
 await evaluate(()=>document.querySelector('.water-add-button').click());await saved(s=>s.water.find(w=>w.date===today).total>first,'Daily Edit adds');const second=(await read()).water.find(w=>w.date===today).total;
 check(await evaluate(()=>/Legs/.test(document.querySelector('.movement-card').textContent)),'Daily Edit shows the same workouts');
 await open();check(await evaluate(({i,t})=>document.querySelectorAll('.muse-ww-grid .muse-ww-water')[i].textContent.startsWith(String(t)),{i:col,t:second}),'and the week shows it back');check((await read()).water.filter(w=>w.date===today).length===1,'one water record');
 // Steps
 await evaluate(i=>document.querySelectorAll('.muse-ww-grid .muse-ww-steps')[i].click(),col);await until(()=>!!document.querySelector('.muse-ww-ed input'),'steps');await ui.type('.muse-ww-ed input','8,412');await ui.click('.muse-ww-ed button[type=submit]');
 await until(i=>/8,412/.test(document.querySelectorAll('.muse-ww-grid .muse-ww-steps')[i].textContent),'steps show',col);n++;
 check((await a.client.from('step_days').select('steps').eq('local_date',today).single()).data.steps===8412,'steps saved to the existing record');
 // Nutrition: optional
 await ui.click('.muse-ww-pill','Nutrition off');await until(()=>!!document.querySelector('.muse-ww-switch input'),'rows');await ui.click('.muse-ww-switch input');await ui.click('.muse-ww-ed button[type=submit]');await until(()=>document.querySelectorAll('.muse-ww-cal').length>=7,'rows appear');n++;
 await evaluate(i=>document.querySelectorAll('.muse-ww-grid .muse-ww-cal')[i].click(),col);await until(()=>document.querySelectorAll('.muse-ww-ed input').length===4,'nutrition');await ui.type('.muse-ww-ed input','1,950');await ui.click('.muse-ww-ed button[type=submit]');
 await until(i=>/1,950/.test(document.querySelectorAll('.muse-ww-grid .muse-ww-cal')[i].textContent),'calories show',col);
 const food=(await a.client.from('nutrition_days').select('*').eq('local_date',today).single()).data;check(food.calories===1950&&food.protein===null,'unknown macros stay unknown');
 check((await other.client.from('nutrition_days').select('*')).data.length===0&&(await other.client.from('nutrition_settings').select('*')).data.length===0,'another account sees nothing');
 check(!!(await other.client.from('nutrition_days').insert({user_id:a.userId,local_date:'2026-01-01',calories:1})).error,'another account cannot write');
 check(!!(await a.client.from('nutrition_days').insert({local_date:'2026-01-02'})).error,'an empty row is refused');
 // Goals
 await evaluate(()=>[...document.querySelectorAll('.muse-ww-bandlinks button')].find(b=>/Add goal/.test(b.textContent)).click());await until(()=>!!document.querySelector('#wellness-goal-editor[open]'),'goal editor');await ui.type('#wellness-goal-editor input[type=number]','4');await ui.click('#wellness-goal-editor button[type=submit]');
 await saved(s=>s.goals.length===1&&s.goals[0].metric==='workouts','goal saves');await until(()=>/1\s*\/ 4/.test(document.querySelector('.muse-ww-measure').textContent),'progress follows the checks');n++;
 await ui.click('.muse-ww-bandlinks button','Details');await until(()=>!!document.querySelector('#wellness-goal-details .muse-goal-card footer'),'details');
 check(await evaluate(()=>['Edit target','Pause','Retire'].every(t=>[...document.querySelectorAll('#wellness-goal-details button')].some(b=>b.textContent===t))),'edit, pause and retire are kept');
 await evaluate(()=>[...document.querySelectorAll('#wellness-goal-details button')].find(b=>b.textContent==='Edit target').click());await until(()=>!!document.querySelector('#wellness-goal-editor[open]'),'edit over details');await ui.type('#wellness-goal-editor input[type=number]','5');await ui.click('#wellness-goal-editor button[type=submit]');await saved(s=>s.goals[0].versions.at(-1).target===5,'target edits');
 await evaluate(()=>document.querySelector('#wellness-goal-details .muse-modal-universal-close button').click());
 // Weeks
 await ui.click('.muse-ww-round[data-next]','Next week');await until(()=>/Next week/.test(document.querySelector('.muse-ww-title').textContent),'next week');n++;
 check(await evaluate(()=>/Repeat last week/.test(document.querySelector('.muse-ww-tools').textContent)),'next week can repeat this one');
 await ui.click('.muse-ww-pill','Repeat last week');await saved(s=>s.movement.some(d=>d.date===shiftDate(today,7)&&d.typeIds.length>0),'plans repeat');
 check((await read()).activities.length===1,'repeating never copies completion');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-ww-grid button.muse-ww-check')].every(b=>b.disabled)),'a future workout cannot be checked off early');
 await evaluate(()=>[...document.querySelectorAll('.muse-ww-copied button')][0].click());await saved(s=>!s.movement.some(d=>d.date>week[6]&&d.typeIds.length),'undo takes them back');
 const past=shiftDate(week[0],-10);await open(past);await addTo(weekDates(past).indexOf(past),'Legs');
 await evaluate(i=>document.querySelectorAll('.muse-ww-day')[i].querySelector('button.muse-ww-check').click(),weekDates(past).indexOf(past));await saved(s=>s.activities.some(x=>x.date===past),'a past day can be filled in, on its own date');
 check(await evaluate(()=>!/Repeat last week/.test(document.querySelector('.muse-ww-tools').textContent)),'past weeks are never re-planned');
 check(await evaluate(()=>document.querySelector('.muse-ww-streaknum strong').textContent==='1'&&!!document.querySelector('.muse-ww-donut')&&!!document.querySelector('.muse-ww-bars')),'streak, balance and months remain');
 await ui.click('.muse-ww-months .text-button','All the numbers');await until(()=>document.querySelectorAll('#wellness-months thead th').length===6,'monthly table kept');n++;
 // Sizes
 for(const [w,h] of [[1440,900],[1180,820],[820,1180],[390,844],[360,740]]){await viewport(w,h,w<900);await open();check(!await ui.overflow(),`no page overflow at ${w}`);
  check(await evaluate(()=>{const c=[...document.querySelectorAll('.muse-ww-trends>.muse-ww-card')],tops=new Map();for(const x of c){const r=x.getBoundingClientRect(),k=Math.round(r.top);tops.set(k,[...(tops.get(k)??[]),Math.round(r.height)]);}return [...tops.values()].every(h=>Math.max(...h)-Math.min(...h)<=1);}),`trend rows share a height at ${w}`);}
 check(await evaluate(()=>document.querySelector('.muse-ww-strip').offsetHeight>0&&document.querySelector('.muse-ww-grid').offsetHeight===0&&[...document.querySelectorAll('.muse-ww-daypanel .muse-ww-check')].every(b=>b.offsetWidth>=44&&b.offsetHeight>=44)),'phone: a day strip, one day, 44px checks');
 check(ui.errors.length===0,`no page errors: ${ui.errors[0]??''}`);
 console.log(`${n} checks passed.`);
}finally{ui?.close();await removeAccount(a.userId);await removeAccount(other.userId);}
