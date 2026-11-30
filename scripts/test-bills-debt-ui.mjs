// Authenticated LOCAL browser QA for Money → Recurring V2 and Cards V2 / Debt Lab. Disposable accounts; localhost only.
import assert from 'node:assert/strict';
import {seedAccount,openBrowser,removeAccount,wait,sql} from './qa/books-harness.mjs';
import {billsDebtMoney} from './qa/bills-debt-seed.mjs';
import {load} from '../tests/helpers.mjs';
const {shiftDate,todayInTimeZone}=load('lib/dates'),{writeMoney,readMoney}=load('lib/data/money'),D=load('lib/debt-lab'),zone='America/Los_Angeles',today=todayInTimeZone(zone);
let n=0;const check=(ok,label)=>{assert.ok(ok,label);n++;};
const a=await seedAccount(),other=await seedAccount();sql(`update public.profiles set time_zone='${zone}' where id in ('${a.userId}','${other.userId}')`);
const {ids,state}=billsDebtMoney(today),named=x=>state.recurring.find(r=>r.name===x);
await writeMoney(a.client,(await readMoney(a.client)).revision,crypto.randomUUID(),state);
const money=async()=>(await readMoney(a.client)).state,saved=async(fn,label)=>{let s;for(let i=0;i<80;i++){s=await money();if(fn(s)){n++;return s;}await wait(150);}assert.fail(label);};
const must=r=>{if(r.error)throw Error(JSON.stringify(r.error));return r.data;},plans=async()=>must(await a.client.from('debt_plans').select('*').order('created_at'));
const until2=async(fn,label)=>{for(let i=0;i<80;i++){const r=await fn();if(r){n++;return r;}await wait(150);}assert.fail(label);};
let ui;
try{
 ui=await openBrowser(a,{shots:process.env.BD_SHOTS});const {evaluate,until,go,viewport,click,type,text}=ui;
 const view=v=>go(`/money?view=${v}&date=${today}`,v==='recurring'?'!!document.querySelector(".muse-rec-row")':'!!document.querySelector(".muse-wallet-card")&&!document.querySelector(".muse-debt[aria-busy]")',v);
 await viewport(1440,1000);await view('recurring');await wait(900);
 // ── Recurring ──
 check(await evaluate(()=>[...document.querySelectorAll('.muse-rec-coming li')].map(l=>l.querySelector('strong').textContent).join()==='Water,Electricity,Phone & Internet'),'reminder: unanswered first, then soonest');
 check(await evaluate(()=>/Overdue by 2 days/.test(document.querySelector('.muse-rec-coming li').textContent)&&!!document.querySelector('.muse-rec-coming li time[datetime]')),'relative words and the exact date');
 check(await evaluate(()=>document.querySelector('.muse-rec-coming').getBoundingClientRect().height<130),'the reminder is a strip');
 check((await text('.muse-rec-group[aria-label="Due soon"] .muse-rec-count'))==='5','due soon counts');
 check(await evaluate(()=>{const all=[...document.querySelectorAll('.muse-rec-name>button')].map(b=>b.textContent);return new Set(all).size===all.length;}),'no row twice');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-rec-line')].every(l=>Math.abs(l.getBoundingClientRect().height-document.querySelector('.muse-rec-line').getBoundingClientRect().height)<2)),'one row height');
 check(await evaluate(()=>{const c=s=>new Set([...document.querySelectorAll(s)].map(e=>Math.round(e.getBoundingClientRect().right)));return c('.muse-rec-amount').size===1&&c('.muse-rec-monthly').size===1;}),'figures line up');
 // Paid is one date
 await click('.muse-rec-coming button','Mark Electricity paid for '+new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(shiftDate(today,3)+'T12:00Z')));
 let s=await saved(s=>s.bills.some(b=>b.recurringId===named('Electricity').id&&b.paid&&b.dueDate===shiftDate(today,3)),'mark paid saves that date');
 check(s.bills.filter(b=>b.recurringId===named('Electricity').id).length===1&&s.transactions.length===state.transactions.length&&JSON.stringify(s.cards.map(c=>c.balanceCents))===JSON.stringify((await money()).cards.map(c=>c.balanceCents)),'and only that: no transaction');
 await until(()=>[...document.querySelectorAll('.muse-rec-row')].find(r=>/Electricity/.test(r.textContent)).dataset.state==='paid','the row says paid');
 check(/2 of 4 paid/.test(await text('.muse-rec-summary')),'the week counts it');
 await view('recurring');check(await evaluate(()=>[...document.querySelectorAll('.muse-rec-row')].find(r=>/Electricity/.test(r.textContent)).dataset.state==='paid'),'kept after reload');
 const menu=async(name,label)=>{await evaluate(x=>[...document.querySelectorAll('.muse-rec-board .muse-overflow-trigger')].find(b=>b.getAttribute('aria-label')===`More options for ${x}`).click(),name);await until(()=>!!document.querySelector('.muse-overflow-actions'),'menu');await evaluate(l=>[...document.querySelectorAll('.muse-overflow-actions .popover-choice')].find(b=>b.textContent.startsWith(l)).click(),label);await wait(250);};
 await menu('Electricity','Undo paid');await saved(s=>s.bills.some(b=>b.recurringId===named('Electricity').id&&!b.paid),'undo');
 // Subscription marked paid never reaches Bills
 await click('.muse-rec-group h3 button','Next month').catch(()=>{});await wait(200);if(!await evaluate(()=>/Spotify/.test(document.querySelector('.muse-rec-board').textContent)))await click('.muse-rec-group h3 button','Next month').catch(()=>click('.muse-rec-group h3 button','Later'));
 await wait(250);await menu('Spotify','Mark ');await saved(s=>s.bills.some(b=>b.recurringId===named('Spotify').id&&b.paid),'a subscription date can be marked paid');
 // Paychecks V2: Recurring fills the plan; no Bills panel; nothing doubled
 await go(`/money?view=paychecks&date=${today}`,'!!document.querySelector(".muse-plan")','paychecks');
 check(await evaluate(()=>!document.querySelector('.muse-money-bills')&&!document.querySelector('.muse-money-bill-row')),'the Bills panel is gone');
 const planNames=()=>evaluate(()=>[...document.querySelectorAll('.muse-plan .muse-money-allocation-row .muse-ledger-name')].map(b=>b.textContent));
 let pn=await planNames();check(['Rent','Electricity','Spotify'].every(x=>pn.includes(x))&&pn.filter(x=>x==='Rent').length===1,'due bills and subscriptions join the plan once');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-plan .muse-money-allocation-row')].filter(r=>r.querySelector('.muse-plan-origin')).length>=3),'marked as from Recurring');
 check(/expected/.test(await text('.muse-plan-strip')),'one compact line of bill statuses');
 check((await money()).allocations.length===1,'showing them stores nothing');
 await ui.shoot('paychecks',{full:true});
 await view('recurring');
 await view('recurring');
 // Type, autopay, quick menus, pause, audit
 const pick=async(aria,option)=>{await evaluate(x=>[...document.querySelectorAll('.muse-choice-trigger')].find(b=>b.getAttribute('aria-label').startsWith(x)).click(),aria);await until(()=>!!document.querySelector('.muse-choice-options'),'choices '+aria);await evaluate(o=>[...document.querySelectorAll('.muse-choice-options .popover-choice')].find(b=>b.textContent.includes(o)).click(),option);await wait(250);};
 check(await evaluate(()=>/Not sorted/.test(document.querySelector('.muse-rec-toolbar').textContent)),'unsorted is visible, not guessed');
 await pick('Type for Cleaning','Other');await saved(s=>s.recurring.find(r=>r.name==='Cleaning').kind==='other','type saves');
 await evaluate(()=>[...document.querySelectorAll('.muse-rec-name>button')].find(b=>b.textContent==='Water').click());await until(()=>!!document.querySelector('.muse-rec-details'),'opens in place');
 await pick('Paid with for Water','Checking');await saved(s=>!!s.recurring.find(r=>r.name==='Water').paymentMethodId,'paid with, in place');
 await pick('Billed through for Water','Website');await saved(s=>s.recurring.find(r=>r.name==='Water').billingSource==='Website','billed through, in place');
 await ui.shoot('rec-open',{full:true});
 await pick('Link a recorded transaction to Water','Water company');s=await saved(s=>s.transactions.find(t=>t.merchant==='Water company').billId,'links the existing transaction');check(s.transactions.length===state.transactions.length,'without copying it');
 await until(()=>[...document.querySelectorAll('.muse-rec-row')].every(r=>!/^Water/.test(r.querySelector('.muse-rec-name').textContent)||r.dataset.state!=='overdue'),'the linked payment settles the date');
 await menu('Phone & Internet','Pause');await saved(s=>s.recurring.find(r=>r.name==='Phone & Internet').status==='paused','pause');
 await click('.muse-rec-group h3 button','Paused');await wait(250);await menu('Phone & Internet','Resume');await saved(s=>s.recurring.find(r=>r.name==='Phone & Internet').status==='active','resume');
 await click('.muse-rec-audit-card[aria-label="Netflix"] button','Keep').catch(async()=>{await click('.muse-rec-audit button','Next Subscriptions to review');await wait(250);await click('.muse-rec-audit-card[aria-label="Netflix"] button','Keep');});
 s=await saved(s=>s.recurring.find(r=>r.name==='Netflix').audit==='keep','audit answer saves');check(s.recurring.find(r=>r.name==='Netflix').auditedOn===today&&s.recurring.find(r=>r.name==='Netflix').status==='active','and cancels nothing');
 // Filters and sort
 await click('.muse-rec-toolbar .muse-segmented button','Subscriptions');await wait(200);check(await evaluate(()=>[...document.querySelectorAll('.muse-rec-row')].every(r=>r.querySelector('.muse-rec-type').dataset.kind==='subscription')),'subscriptions only');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-rec-group')].every(g=>g.querySelectorAll('.muse-rec-row').length===Number(g.querySelector('.muse-rec-count').textContent))),'group counts follow the filter');
 await click('.muse-rec-toolbar .muse-segmented button','All');await type('.muse-rec-search input','gym');await wait(250);check(await evaluate(()=>document.querySelectorAll('.muse-rec-row').length===1),'search');await type('.muse-rec-search input','');
 await pick('Sort recurring payments','Amount');check(await evaluate(()=>document.querySelector('.muse-rec-name>button').textContent==='Rent'&&!document.querySelector('.muse-rec-group')),'sorted view');await pick('Sort recurring payments','Grouped by date');
 await ui.shoot('rec-1440',{full:true});check(!(await ui.overflow()),'no sideways scroll');
 const foot=await evaluate(()=>[...document.querySelectorAll('.muse-rec-foot>*')].map(e=>Math.round(e.getBoundingClientRect().height)));check(foot[0]===foot[1],'one height in the last row');
 // ── Cards ──
 await view('cards');await wait(900);
 check(await evaluate(()=>{const c=[...document.querySelectorAll('.muse-wallet-card')].map(e=>e.getBoundingClientRect());return c.length===6&&new Set(c.map(r=>Math.round(r.top))).size===1&&new Set(c.map(r=>Math.round(r.height))).size===1&&c[0].height<210;}),'six compact cards, one row, one height');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-wallet-card')].every(e=>e.scrollWidth<=e.clientWidth+1)),'nothing spills out of a card');
 s=await money();const {debts}=D.debtsFrom(s.cards),scen=(x={})=>({strategy:'avalanche',extraCents:0,oneTimes:[],customOrder:[],...x}),date=()=>text('.muse-debt-tiles [data-tile=date] dd'),interest=()=>text('.muse-debt-tiles [data-tile=interest] dd'),fmt=c=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100);
 let p=D.simulate(debts,scen(),today);check((await date())===D.monthText(p.debtFreeMonth)&&(await interest())===fmt(p.interestCents),'the page shows the engine’s own numbers');
 check((await plans()).length===0,'nothing is saved by looking');
 await type('.muse-debt-money input','100');await until(x=>document.querySelector('.muse-debt-tiles [data-tile=interest] dd').textContent===x,'typed extra recalculates',fmt(D.simulate(debts,scen({extraCents:10000}),today).interestCents));n++;
 await type('.muse-debt-money input','837.55');p=D.simulate(debts,scen({extraCents:83755}),today);await until(x=>document.querySelector('.muse-debt-tiles [data-tile=interest] dd').textContent===x,'past the slider, to the cent',fmt(p.interestCents));n++;
 await click('.muse-debt-whatif button','+$100/mo');await wait(200);check(await evaluate(()=>document.querySelector('.muse-debt-whatif button[aria-pressed=true] strong').textContent==='+$100/mo'&&Number(document.querySelector('.muse-debt-slider input').value)===200),'what-if and slider agree');
 await click('.muse-debt-strategy button','Snowball');await wait(200);check((await text('.muse-debt-order-name strong'))==='Store Card','snowball order');check(/#1/.test(await evaluate(()=>[...document.querySelectorAll('.muse-wallet-card')].find(c=>/Store Card/.test(c.textContent)).textContent)),'and its badge on the card');
 await click('.muse-debt-strategy button','Hybrid');await wait(200);await pick('Clear first','Discover');check((await text('.muse-debt-order-name strong'))==='Discover','hybrid clears the chosen card first');
 await click('.muse-debt-once>button','One-time payment');await until(()=>!!document.querySelector('#debt-one-time form'),'one-time');await evaluate(()=>{});await type('#debt-one-time input[inputmode=decimal]','500');await click('#debt-one-time button','Add to scenario');await until(()=>!!document.querySelector('.muse-debt-onetime'),'one-time added');n++;
 const one=await interest();await click('.muse-debt-onetime button');await wait(250);check((await interest())!==one,'a one-time payment changes the projection');
 check((await plans()).length===0&&JSON.stringify((await money()).cards)===JSON.stringify(s.cards)&&(await money()).payments.length===2,'experiments save nothing');
 await click('.muse-debt-strategy button','Avalanche');await wait(150);await click('.muse-debt-save button','Save plan');const first=(await until2(async()=>{const r=await plans();return r.length===1&&r;},'plan saves'))[0];
 check(first.strategy==='avalanche'&&first.extra_cents===10000&&first.cards.length===debts.length&&first.cards.every(c=>c.balanceCents===s.cards.find(x=>x.id===c.cardId).balanceCents),'with its own snapshot');
 await view('cards');await wait(600);check(/Saved/.test(await text('.muse-debt-chip'))&&(await evaluate(()=>document.querySelector('.muse-debt-money input').value))==='100.00','followed after reload');
 check(/% paid off/.test(await text('.muse-wallet-progress small'))&&/0%/.test(await text('.muse-debt-donut')),'progress starts at zero');
 await type('.muse-debt-money input','250');await wait(250);check(/Not saved/.test(await text('.muse-debt-chip')),'moving off it is an experiment');check((await plans())[0].extra_cents===10000,'the plan is untouched');
 await click('.muse-debt-save button','Save as my plan');await until2(async()=>{const r=await plans();return r.length===2&&r.filter(x=>!x.ended_on).length===1&&r.find(x=>!x.ended_on).extra_cents===25000;},'a new plan ends and keeps the old one');
 // Order, exclusions
 await click('.muse-debt-order button','Reorder');await wait(150);await click('.muse-debt-moves button','Move Discover up');await wait(300);check(await evaluate(()=>document.querySelector('.muse-debt-strategy[data-on] strong').textContent.startsWith('Custom')),'reordering is Custom');
 await until2(async()=>must(await a.client.from('debt_settings').select('*').maybeSingle())?.custom_order.length===debts.length,'your order is kept apart from the plan');check((await plans()).find(x=>!x.ended_on).strategy==='avalanche','which stays as saved');
 await click('.muse-debt-order button','Done');await wait(150);
 await evaluate(()=>document.querySelector('.muse-debt-order .muse-overflow-trigger').click());await until(()=>!!document.querySelector('.muse-overflow-actions'),'order menu');await click('.muse-overflow-actions .popover-choice','Leave out of the plan');await until(()=>!!document.querySelector('.muse-debt-left button'),'left out');n++;await click('.muse-debt-left button');await wait(400);check(await evaluate(()=>document.querySelectorAll('.muse-debt-order li').length===5),'and back in');
 // Payments through the existing records
 const before=(await money()).cards.find(c=>c.id===ids.visa).balanceCents;await evaluate(()=>[...document.querySelectorAll('.muse-wallet-pay')].find(b=>/Visa/.test(b.getAttribute('aria-label'))).click());await until(()=>!!document.querySelector('dialog[open] form'),'payment');await type('dialog[open] input[inputmode=decimal]','120');await click('dialog[open] button[type=submit]');s=await saved(s=>s.payments.length===3,'payment recorded');check(s.cards.find(c=>c.id===ids.visa).balanceCents===before-12000,'once');
 await click('.muse-debt-tabs button','Payments');await until(()=>!!document.querySelector('.muse-debt-payments'),'payments tab');check(/Planned from paychecks \$170\.00/.test(await text('.muse-debt-month')),'paycheck plans are read');await ui.shoot('debt-payments');
 await evaluate(()=>document.querySelector('.muse-debt-payments .muse-overflow-trigger').click());await until(()=>!!document.querySelector('.muse-overflow-actions'),'payment menu');await click('.muse-overflow-actions .popover-choice','Edit payment');await until(()=>!!document.querySelector('dialog[open] form'),'edit');await type('dialog[open] input[inputmode=decimal]','100');await click('dialog[open] button[type=submit]');s=await saved(s=>s.payments.length===3&&s.cards.find(c=>c.id===ids.visa).balanceCents===before-10000,'correcting a payment recomputes the balance');
 await click('.muse-debt-tabs button','Progress');await until(()=>!!document.querySelector('.muse-debt-progress'),'progress tab');check(/paid off|Saved today/.test(await text('.muse-cards')),'progress reads');await ui.shoot('debt-progress');
 await click('.muse-debt-tabs button','Insights');await until(()=>!!document.querySelector('.muse-debt-compare'),'insights tab');check(await evaluate(()=>document.querySelectorAll('.muse-debt-compare tbody tr').length===4),'four strategies side by side');await ui.shoot('debt-insights');
 await click('.muse-debt-tabs button','Plan & Payoff');await evaluate(()=>{const e=document.querySelector('.muse-debt-outlook .muse-debt-plot');e.focus();e.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));e.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));});await wait(200);check(/principal/.test(await text('.muse-debt-outlook .muse-debt-chart-read')),'the chart reads by keyboard');
 // Missing rate: asked for, never 0%
 s=await money();await writeMoney(a.client,(await readMoney(a.client)).revision,crypto.randomUUID(),{...s,cards:s.cards.map(c=>c.id===ids.citi?{...c,apr:undefined,minimumCents:undefined}:c)});await view('cards');await until(()=>!!document.querySelector('.muse-debt-setup'),'setup appears');check(/Citi Bank left out until its APR is added/.test(await text('.muse-debt-head')),'left out, said so');check(!/Citi/.test(await text('.muse-debt-order')),'and not projected');await ui.shoot('debt-setup',{full:true});
 await type('.muse-debt-setup input','40');await evaluate(()=>document.querySelector('.muse-debt-setup form').requestSubmit());s=await saved(s=>s.cards.find(c=>c.id===ids.citi).apr===40,'APR fills in on the spot');check(s.cards.find(c=>c.id===ids.citi).openingBalanceCents===120000,'without touching the balance');await until(()=>/Citi/.test(document.querySelector('.muse-debt-order').textContent),'back in the plan');n++;
 // Card details
 await evaluate(()=>document.querySelector('.muse-wallet-name').click());await until(()=>!!document.querySelector('.muse-card-details'),'details');check(/Bookshop/.test(await text('.muse-card-details'))&&/Opening balance/.test(await text('.muse-card-details')),'everything is there');await ui.shoot('card-details');await evaluate(()=>document.querySelector('dialog[open]').dispatchEvent(new Event('cancel',{cancelable:true})));
 // Isolation
 check(must(await other.client.from('debt_plans').select('*')).length===0&&must(await other.client.from('debt_settings').select('*')).length===0,'another account sees nothing');
 check((await other.client.from('debt_plans').update({extra_cents:1}).eq('user_id',a.userId).select()).data.length===0,'or changes it');check(!!(await other.client.rpc('save_debt_plan',{p_plan:{...{id:first.id,startedOn:today,strategy:'custom',extraCents:1,monthlyCents:1,customOrder:[],oneTimes:[],cards:[{}]}}})).error,'or takes its id');
 check(!!(await a.client.from('debt_plans').insert({id:crypto.randomUUID(),started_on:today,strategy:'custom',extra_cents:1,monthly_cents:1,cards:[{}]})).error,'one active plan');
 // Widths
 for(const [w,h,touch] of [[1280,800],[1366,1024,true],[1024,1366,true],[820,1180,true],[390,844,true]])for(const v of ['recurring','cards']){await viewport(w,h,!!touch);await view(v);await wait(700);check(!(await ui.overflow()),`${w} ${v} no sideways scroll`);check(await evaluate(()=>[...document.querySelectorAll('.muse-wallet-card,.muse-debt-tiles>div,.muse-rec-summary>div,.muse-rec-line')].every(e=>e.scrollWidth<=e.clientWidth+1)),`${w} ${v} nothing spills`);await ui.shoot(`${v}-${w}`,{full:true});}
 check(!ui.errors.length,ui.errors.join('\n'));
 console.log(`PASS ${n} checks · ${ui.shots}`);
}catch(e){await ui?.shoot('fail').catch(()=>{});console.error(n,'passed then',e,ui?.errors.slice(0,3),ui?.consoleErrors.slice(0,3));process.exitCode=1;}finally{ui?.close();await removeAccount(a.userId);await removeAccount(other.userId);}
