// Authenticated LOCAL browser QA for Money → Spending V2 and the No-Spend Challenge. Disposable accounts; localhost only.
import assert from 'node:assert/strict';
import {seedAccount,openBrowser,removeAccount,wait,sql} from './qa/books-harness.mjs';
import {load} from '../tests/helpers.mjs';
const {shiftDate,todayInTimeZone}=load('lib/dates'),N=load('lib/no-spend'),{emptyMoney,writeMoney,readMoney}=load('lib/data/money'),zone='America/Los_Angeles',today=todayInTimeZone(zone),month=today.slice(0,7);
let n=0;const check=(ok,label)=>{assert.ok(ok,label);n++;};
const a=await seedAccount(),other=await seedAccount();sql(`update public.profiles set time_zone='${zone}' where id in ('${a.userId}','${other.userId}')`);
const id=()=>crypto.randomUUID(),G=id(),R=id(),F=id(),S=id(),sub=id(),pay=id();
const cats=[[G,'Groceries','info'],[R,'Restaurants','warm'],[F,'Fun & little treats','pop'],[S,'Shopping','secondary']].map(([cid,name,accent])=>({id:cid,name,accent,archived:false,subcategories:cid===F?[{id:sub,name:'Pharmacy'}]:[]}));
const tx=(date,merchant,amountCents,categoryId,extra={})=>({id:id(),merchant,amountCents,date,...(categoryId?{categoryId}:{}),tagIds:[],paymentMethod:'debit',splits:[],...extra});
const d=k=>shiftDate(today,-k);
const extra=i=>{const x=id();return {id:x,name:'Category '+i,accent:'info',archived:false,subcategories:[]};};
const many=process.env.MANY?Array.from({length:400},(_,i)=>tx(d(13),'Purchase '+i,500+i,[G,R,F,S][i%4])):[];
const money={...emptyMoney(),categories:process.env.MANY?[...cats,...Array.from({length:14},(_,i)=>extra(i))]:cats,paychecks:[{id:pay,name:'Second half',receivedDate:d(14),periodStart:d(14),periodEnd:shiftDate(today,1),expectedCents:320000,actualCents:320000}],
 transactions:[tx(d(13),'Trader Joe’s',8421,G),tx(d(12),'Ramen Nagi',3680,R),tx(d(10),'Sephora',6412,S),tx(d(9),'Whole Foods',5233,G),tx(d(7),'A24 Cinema',2450,F),tx(d(5),'Mystery charge',1999),tx(d(4),'Savings',50000,undefined,{transfer:true}),tx(d(3),'Trader Joe’s',6120,G),tx(d(1),'Ramen Nagi',2840,R),tx(d(1),'Book Soup',3115,S),...many]};
await writeMoney(a.client,(await readMoney(a.client)).revision,id(),money);const ledgerBefore=JSON.stringify((await readMoney(a.client)).state.transactions);
const rows=async()=>{const r=await a.client.from('no_spend_days').select('local_date,outcome,note').order('local_date');if(r.error)throw Error(JSON.stringify(r.error));return r.data;};
const saved=async(fn,label)=>{for(let i=0;i<60;i++){const r=await rows();if(fn(r)){n++;return r;}await wait(150);}assert.fail(label);};
let ui;
try{
 ui=await openBrowser(a,{shots:process.env.NS_SHOTS});const {evaluate,until,go,viewport}=ui;
 const open=(extra='')=>go(`/money?view=spending&date=${today}${extra}`,'!!document.querySelector(".muse-money-spending-insights .muse-ns-card:not([aria-busy=true])")||!!document.querySelector(".muse-ns-grid")','spending');
 await viewport(1440,1000);await open();await wait(800);
 const cols=()=>evaluate(()=>[...document.querySelectorAll('.muse-money-spending-insights>.muse-money-panel')].map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)];}));
 let c=await cols();check(c.length===3&&c.every(x=>x[1]===c[0][1]&&x[3]===c[0][3]),'three columns, one row, one height');
 check(await evaluate(()=>/Start the challenge/.test(document.querySelector('.muse-ns-card').textContent)&&!document.querySelector('.muse-ns-cell[data-state=no_spend]')),'never enabled: an invitation, nothing lit');
 await ui.shoot('01-invite',{full:true});
 await ui.click('.muse-ns-card button','Start the challenge');await until(()=>!!document.querySelector('.muse-ns-settings'),'setup');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-ns-settings .choice-button[aria-pressed=true]')].map(b=>b.textContent).join()==='Groceries'),'likely essentials are pre-picked only');
 await ui.shoot('02-setup');await ui.click('.muse-ns-settings button','Start today');await until(()=>!!document.querySelector('.muse-ns-today'),'started');
 // Today, one tap, switchable, clearable
 await ui.click('.muse-ns-today button','No-spend');await saved(r=>r.length===1&&r[0].local_date===today&&r[0].outcome==='no_spend','today saves');
 await ui.click('.muse-ns-today button','No-spend');await wait(400);check((await rows())[0].outcome==='no_spend','tapping again never toggles it off');
 await ui.click('.muse-ns-today button','Spent');await saved(r=>r[0].outcome==='spent','switches');
 await ui.click('.muse-ns-today button','Clear');await saved(r=>r.length===0,'clears');
 check(await evaluate(()=>document.querySelector('.muse-ns-cell.muse-today-ring').dataset.state==='open'),'today ring is not a classification');
 // One definition of spending: the $500 transfer is in the ledger and in no figure (Spending, then Overview)
 const facts=()=>evaluate(()=>document.querySelector('.muse-money-facts').textContent);
 if(!process.env.MANY){let f=await facts();check(!/500\.00|Savings/.test(f)&&/84\.21/.test(f),'Spending facts ignore the transfer');check(/9 transactions/.test(await ui.text('.muse-spending-summary')),'and the count');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-money-ledger>li')].some(l=>/Savings/.test(l.textContent)&&/Transfer · not counted as spending/.test(l.textContent)&&/\$500\.00/.test(l.textContent))),'the ledger keeps it, labelled');
 await go(`/money?view=overview&date=${today}`,'!!document.querySelector(".muse-money-recorded .muse-money-facts")','overview');check((await facts())===f,'Overview shows the same facts');check(/9 transactions/.test(await ui.text('.muse-money-recorded')),'and the same count');await open();await until(()=>!!document.querySelector('.muse-ns-today'),'back on Spending');}
 // The whole challenge
 await ui.click('.muse-ns-mini');await until(()=>!!document.querySelector('.muse-ns-grid'),'opens');check((await evaluate(()=>location.search)).includes('challenge=1'),'has its own address');
 check(await evaluate(()=>!document.querySelector('.muse-money-period')&&document.querySelectorAll('.muse-section-nav a').length===6),'no pay-period control here, no new tab');
 const tile=async(date)=>{await evaluate(x=>document.querySelector(`.muse-ns-tile[data-date="${x}"]`).click(),date);await until(()=>!!document.querySelector('.muse-ns-day'),'day opens');};
 const inMonth=k=>d(k).slice(0,7)===month;
 const set=async(k,o)=>{const back=!inMonth(k);if(back)await ui.click('.muse-ns-calbar button:first-child');await until(x=>!!document.querySelector(`.muse-ns-tile[data-date="${x}"]`),'month',d(k));await tile(d(k));await ui.click('.muse-ns-day button',o==='no_spend'?'No-spend':'Spending day');await until(()=>!document.querySelector('.muse-ns-day'),'closes');if(back)await ui.click('.muse-ns-calbar .text-button');await saved(r=>r.find(x=>x.local_date===d(k))?.outcome===o,`${d(k)} ${o}`);};
 if(inMonth(1)){await tile(d(1));check(await evaluate(()=>/Spending detected/.test(document.querySelector('.muse-ns-day').textContent)&&/Ramen Nagi/.test(document.querySelector('.muse-ns-day').textContent)),'detected purchases suggest a spending day');check(!(await rows()).length,'and decide nothing');await ui.shoot('03-day-spent');await evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));await until(()=>!document.querySelector('.muse-ns-day'),'escape');}
 if(inMonth(3)){await tile(d(3));check(await evaluate(()=>/No discretionary purchases recorded/.test(document.querySelector('.muse-ns-day').textContent)&&/Essentials, not counted/.test(document.querySelector('.muse-ns-day').textContent)),'only essentials: suggests no-spend');await evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));await until(()=>!document.querySelector('.muse-ns-day'),'escape 2');}
 for(const k of [2,3,4,6,8,9,11])await set(k,'no_spend');for(const k of [1,10,12])await set(k,'spent');
 await set(7,'no_spend');check(await evaluate(x=>/seen/.test(document.querySelector(`.muse-ns-tile[data-date="${x}"]`)?.textContent??'seen'),d(7)),'a no-spend day with a purchase shows it and keeps the answer');
 // Note
 await tile(today);await ui.type('.muse-ns-day textarea','Walked past three shops.');await ui.click('.muse-ns-day button','No-spend');await saved(r=>r.find(x=>x.local_date===today)?.note==='Walked past three shops.','note saves with the answer');
 await until(()=>/1/.test(document.querySelector('.muse-ns-stats .muse-stat-tile:nth-child(2) strong').textContent),'streak 1');
 await set(1,'no_spend');check(await evaluate(()=>/^5/.test(document.querySelector('.muse-ns-stats .muse-stat-tile:nth-child(2) strong').textContent)),'history edit recounts the streak');
 await set(1,'spent');check(await evaluate(()=>/^1/.test(document.querySelector('.muse-ns-stats .muse-stat-tile:nth-child(2) strong').textContent)),'and back');
 check(JSON.stringify((await readMoney(a.client)).state.transactions)===ledgerBefore,'no transaction changed');
 // Keyboard, future
 check(await evaluate(x=>{const f=[...document.querySelectorAll('.muse-ns-tile')].filter(e=>e.dataset.date>x);return f.every(e=>e.disabled&&e.dataset.state==='future');},today),'future days cannot be marked');
 await evaluate(x=>{const e=document.querySelector(`.muse-ns-tile[data-date="${x}"]`);e.focus();e.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));},today);await wait(200);check(await evaluate(x=>document.activeElement.dataset.date===x,d(1)),'arrow keys move');
 check(await evaluate(()=>document.querySelectorAll('.muse-ns-tile[tabindex="0"]').length===1),'one tab stop');
 await ui.shoot('04-challenge',{full:true});
 // Reload keeps it; month navigation is independent of the pay period
 await open('&challenge=1');await until(()=>!!document.querySelector('.muse-ns-grid'),'direct address');const before=await ui.text('.muse-ns-stats');check(/No-spend days/.test(before),'stats');
 await ui.click('.muse-ns-calbar button:first-child');const prev=N.monthLabel(N.shiftMonth(month,-1));await until(l=>document.querySelector('.muse-ns-calbar .muse-ns-nav span').textContent===l,'prev month',prev);
 await ui.click('.muse-ns-head button','← Spending');await until(()=>!!document.querySelector('.muse-money-spending-insights'),'back');check((await ui.text('.muse-ns-card .muse-ns-nav span'))===prev,'the chosen month is kept, labelled');
 check((await ui.text('.muse-money-period-label')).length>0,'pay period unchanged');await open();
 c=await cols();check(c.every(x=>x[1]===c[0][1]&&x[3]===c[0][3]),'still one height');check(c[0][3]<=381,'short: 380px');check(!(await ui.overflow()),'no sideways scroll');
 await ui.shoot('05-dashboard',{full:true});
 // Settings: exclusions change what is noticed, never an answer
 await ui.click('.muse-ns-mini');await until(()=>!!document.querySelector('.muse-ns-grid'),'again');await ui.click('.muse-ns-head button','Challenge settings');await until(()=>!!document.querySelector('.muse-ns-settings'),'settings');
 await ui.click('.muse-ns-settings .choice-button','Fun & little treats');await ui.type('.muse-ns-settings textarea','A fund for Lisbon.');await ui.click('.muse-ns-settings button','Save settings');await until(()=>/Lisbon/.test(document.querySelector('.muse-ns-head').textContent),'intention shows');
 check(await evaluate(x=>!/seen/.test(document.querySelector(`.muse-ns-tile[data-date="${x}"]`)?.textContent??''),d(7)),'an excluded category stops counting');check((await rows()).find(x=>x.local_date===d(7)).outcome==='no_spend','the answer stays');
 let st;for(let i=0;i<40;i++){st=(await a.client.from('no_spend_settings').select('*').single()).data;if(st?.excluded_category_ids.length===2)break;await wait(150);}check(st.excluded_category_ids.length===2&&st.started_on===today&&st.enabled,'settings saved');
 // Off and on keeps everything
 await ui.click('.muse-ns-head button','Challenge settings');await until(()=>!!document.querySelector('.muse-ns-settings'),'settings 2');await evaluate(()=>document.querySelector('.muse-ns-settings .muse-check-row input').click());await ui.click('.muse-ns-settings button','Save settings');await until(()=>/The challenge is off/.test(document.querySelector('.muse-ns-card')?.textContent??''),'off');n++;
 check(await evaluate(()=>!!document.querySelector('.muse-money-period')),'the dashboard is whole again');await ui.click('.muse-ns-card button','Turn it back on');await until(()=>!!document.querySelector('.muse-ns-today'),'on');check((await rows()).length>=11,'days kept');
 // A save that fails goes back and says so
 await ui.send('Network.enable');await ui.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});
 await ui.click('.muse-ns-today button','Spent');await until(()=>/didn’t save/.test(document.querySelector('.muse-ns-card').textContent)&&document.querySelector('.muse-ns-today [data-outcome=no_spend]').getAttribute('aria-pressed')==='true','failed save reverts');n++;
 await ui.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
 // Isolation
 check((await other.client.from('no_spend_days').select('*')).data.length===0&&(await other.client.from('no_spend_settings').select('*')).data.length===0,'another account sees nothing');
 check(!!(await other.client.from('no_spend_days').insert({user_id:a.userId,local_date:'2026-01-01',outcome:'spent'})).error,'and cannot write here');
 check((await other.client.from('no_spend_days').update({outcome:'spent'}).eq('user_id',a.userId).select()).data.length===0,'or change it');
 check(!!(await a.client.from('no_spend_days').insert({local_date:today,outcome:'spent'})).error,'one answer per date');check(!!(await a.client.from('no_spend_days').insert({local_date:'2026-01-02'})).error,'a row always says something');
 // Widths
 for(const [w,h,touch] of [[1280,800],[1366,1024],[1024,900],[820,1180,true],[390,844,true]]){await viewport(w,h,!!touch);await open();await wait(500);check(!(await ui.overflow()),`${w} no sideways scroll`);
  if(w>1200){check(await evaluate(()=>[...document.querySelectorAll('.muse-money-spending-insights>.muse-money-panel')].every(e=>e.scrollHeight<=e.clientHeight+1)),w+' spills '+JSON.stringify(await evaluate(()=>[...document.querySelectorAll('.muse-money-spending-insights>.muse-money-panel')].map(e=>[e.scrollHeight,e.clientHeight,[...e.children].map(k=>k.className.slice(0,18)+':'+Math.round(k.getBoundingClientRect().height)).join(' ')].join('/')))));c=await cols();check(c.every(x=>x[1]===c[0][1]),`${w} stays three across`);}
  await ui.shoot(`06-${w}`,{full:true});await open('&challenge=1');await until(()=>!!document.querySelector('.muse-ns-grid'),'full');await wait(400);check(!(await ui.overflow()),`${w} challenge no sideways scroll`);await ui.shoot(`07-${w}-challenge`,{full:true});}
 if(process.env.NS_THEMES){for(const theme of process.env.NS_THEMES.split(',')){await viewport(1440,1000);await evaluate(t=>localStorage.setItem('muse.theme',t),theme);await open();await wait(700);await ui.shoot(`t-${theme}`);await open('&challenge=1');await until(()=>!!document.querySelector('.muse-ns-grid'),'full');await wait(500);console.log(theme,await evaluate(()=>['.muse-ns-num','.muse-ns-word'].map(q=>getComputedStyle(document.querySelector('.muse-ns-tile[data-state=no_spend] '+q)).color).join(' ')));await ui.shoot(`t-${theme}-full`);}}
 check(!ui.errors.length,ui.errors.join('\n'));
 console.log(`PASS ${n} checks · ${ui.shots}`);
}catch(e){await ui?.shoot('fail').catch(()=>{});console.error(ui?.errors.slice(0,3),ui?.consoleErrors.slice(0,3));throw e;}finally{ui?.close();await removeAccount(a.userId);await removeAccount(other.userId);}
