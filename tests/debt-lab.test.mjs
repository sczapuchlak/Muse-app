import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.mjs';
const D=load('lib/debt-lab'),today='2026-11-30';
const debt=(id,balanceCents,apr,minimumCents,extra={})=>({id,name:id.toUpperCase(),balanceCents,apr,minimumCents,minimumEstimated:false,...extra});
const card=(id,balanceCents,rest={})=>({id,name:id,balanceCents,openingBalanceCents:balanceCents,openingAsOf:'2026-10-01',...rest});
const plan=(patch={})=>({strategy:'avalanche',extraCents:0,oneTimes:[],customOrder:[],...patch});
const four=[debt('a',235000,22.9,7000),debt('b',48000,27.5,2500),debt('c',120000,40,4500),debt('d',190000,38,7500)];
/** Every month: what was owed + interest − what was paid = what is owed, and no card is ever negative. */
function balances(p){for(let i=1;i<p.rows.length;i++){const a=p.rows[i-1],b=p.rows[i];assert.equal(a.balanceCents+b.interestCents-b.paidCents,b.balanceCents);assert.equal(b.principalCents,b.paidCents-b.interestCents);assert.equal(Object.values(b.balances).reduce((n,x)=>n+x,0),b.balanceCents);assert.ok(Object.values(b.balances).every(x=>Number.isSafeInteger(x)&&x>=0));}}

test('monthly interest is exact to the cent: half rounds up, 0% is free, no float drift',()=>{
 assert.equal(D.monthlyInterest(100000,12),1000);assert.equal(D.monthlyInterest(235000,22.9),4485);// 4484.58
 assert.equal(D.monthlyInterest(100,6),1);assert.equal(D.monthlyInterest(99,6),0);// 0.5 up, 0.495 down
 assert.equal(D.monthlyInterest(500000,0),0);assert.equal(D.monthlyInterest(-5,20),0);assert.equal(D.monthlyInterest(1234567,22.99),23652);
 assert.equal(D.monthlyInterest(9_000_000_000_000,29.99),224925000000);
});
test('a hand-checked payoff: $1,000 at 12% paying $300',()=>{
 const p=D.simulate([debt('x',100000,12,30000)],plan(),today);balances(p);
 // 1000+10-300=710 · +7.10-300=417.10 · +4.17-300=121.27 · +1.21=122.48 final partial
 assert.deepEqual(p.rows.map(r=>r.balanceCents),[100000,71000,41710,12127,0]);assert.deepEqual(p.rows.slice(1).map(r=>r.paidCents),[30000,30000,30000,12248]);
 assert.equal(p.interestCents,2248);assert.equal(p.months,4);assert.equal(p.debtFreeMonth,'2027-03');assert.equal(p.problem,'none');
});
test('zero interest costs nothing and divides evenly',()=>{const p=D.simulate([debt('z',120000,0,10000)],plan(),today);assert.equal(p.months,12);assert.equal(p.interestCents,0);assert.equal(p.debtFreeMonth,'2027-11');});
test('priority: avalanche by rate, snowball by balance, hybrid one card then rate, custom as ordered; ties are stable',()=>{
 assert.deepEqual(D.priority(four,plan()),['c','d','b','a']);assert.deepEqual(D.priority(four,plan({strategy:'snowball'})),['b','c','d','a']);
 assert.deepEqual(D.priority(four,plan({strategy:'hybrid'})),['b','c','d','a']);assert.deepEqual(D.priority(four,plan({strategy:'hybrid',hybridFirstId:'a'})),['a','c','d','b']);
 assert.deepEqual(D.priority(four,plan({strategy:'custom',customOrder:['d','gone','a','d']})),['d','a','c','b']);
 const tie=[debt('y',500,20,100),debt('x',500,20,100),debt('w',400,20,100)];assert.deepEqual(D.priority(tie,plan()),['w','x','y']);assert.deepEqual(D.priority([...tie].reverse(),plan()),['w','x','y']);
});
test('a finished card’s payment rolls on: the monthly total stays the same until the last month',()=>{
 const p=D.simulate(four,plan({extraCents:10000}),today);balances(p);assert.equal(p.monthlyCents,31500);
 for(const r of p.rows.slice(1,-1))assert.equal(r.paidCents,31500,r.month);assert.ok(p.rows.at(-1).paidCents<=31500);
});
test('avalanche never costs more than snowball with equal minimums; snowball’s first card is never later',()=>{
 for(const extra of [0,5000,10000,25000,50000]){const c=D.compare(four,plan({extraCents:extra}),today);for(const p of Object.values(c))balances(p);
  assert.ok(c.avalanche.interestCents<=c.snowball.interestCents,String(extra));assert.ok(c.snowball.firstPayoff.months<=c.avalanche.firstPayoff.months);}
 const more=[0,5000,10000,25000].map(x=>D.simulate(four,plan({extraCents:x}),today));for(let i=1;i<more.length;i++){assert.ok(more[i].months<=more[i-1].months);assert.ok(more[i].interestCents<=more[i-1].interestCents);}
});
test('minimums only: nothing rolls over, and it always costs at least as much',()=>{
 const base=D.minimumsOnly(four,today),roll=D.simulate(four,plan(),today);balances(base);assert.ok(base.months>=roll.months&&base.interestCents>=roll.interestCents);
 const after=base.rows.find(r=>r.balances.b===0);assert.ok(after);const later=base.rows[base.rows.indexOf(after)+1];assert.ok(later.paidCents<=31500-10000-2500+1);
});
test('one-time payments: in their month, on their card, spilling by priority; past ones ignored',()=>{
 const none=D.simulate(four,plan(),today),one=D.simulate(four,plan({oneTimes:[{id:'o',amountCents:50000,date:'2027-02-14',cardId:'b'}]}),today);balances(one);
 assert.equal(one.rows[2].balanceCents,none.rows[2].balanceCents);assert.equal(one.rows[3].balances.b,0);assert.equal(one.rows[3].paidCents,none.rows[3].paidCents+50000);assert.ok(one.interestCents<none.interestCents);
 const now=D.simulate(four,plan({oneTimes:[{id:'o',amountCents:10000,date:today}]}),today);assert.equal(now.rows[0].balanceCents,583000);assert.equal(now.rows[0].balances.c,110000,'no card named: highest priority');
 assert.equal(D.simulate(four,plan({oneTimes:[{id:'o',amountCents:10000,date:'2026-10-01'}]}),today).interestCents,none.interestCents);
 const big=D.simulate(four,plan({oneTimes:[{id:'o',amountCents:99999999,date:today}]}),today);assert.equal(big.months,0);assert.equal(big.interestCents,0);assert.equal(big.debtFreeMonth,'2026-11');
});
test('guardrails: no debt, too small a budget, a balance that never falls, invalid input',()=>{
 assert.equal(D.simulate([],plan(),today).problem,'no-debt');assert.equal(D.simulate([debt('a',0,20,0)],plan(),today).problem,'no-debt');
 const short=D.simulate(four,plan(),today,{budgetCents:20000});assert.equal(short.problem,'budget-below-minimums');assert.equal(short.debtFreeMonth,null);
 const stuck=D.simulate([debt('a',1000000,36,20000)],plan(),today);assert.equal(stuck.problem,'never-pays-off');assert.equal(stuck.debtFreeMonth,null);assert.equal(stuck.months,null);
 assert.equal(D.simulate([debt('a',1000000,36,20000)],plan({extraCents:20000}),today).problem,'none');
 const wild=D.simulate([debt('a',100000000,1000000,100)],plan(),today);assert.equal(wild.problem,'never-pays-off');
 for(const extraCents of [-1,10.5,NaN])assert.throws(()=>D.simulate(four,plan({extraCents}),today),RangeError);
});
test('deterministic: same input, same output, inputs untouched, any card order',()=>{
 const before=JSON.stringify(four),s=plan({extraCents:12345,strategy:'hybrid'}),a=D.simulate(four,s,today),b=D.simulate([...four].reverse(),s,today);
 assert.equal(JSON.stringify(four),before);assert.equal(a.interestCents,b.interestCents);assert.equal(a.debtFreeMonth,b.debtFreeMonth);assert.deepEqual(a.order,b.order);
});
test('what can be projected: unknown APR is left out (never 0%), a missing minimum is estimated and flagged, paid-off and credit balances drop out',()=>{
 const r=D.debtsFrom([card('ok',100000,{apr:20,minimumCents:3000}),card('noapr',50000,{minimumCents:2500}),card('nomin',400000,{apr:24}),card('zero',30000,{apr:0,minimumCents:1000}),card('done',0,{apr:20}),card('credit',-500,{apr:20}),card('out',900,{apr:9,minimumCents:900})],['out']);
 assert.deepEqual(r.debts.map(d=>d.id),['ok','nomin','zero']);assert.equal(r.debts[1].minimumCents,12000);assert.equal(r.debts[1].minimumEstimated,true);assert.equal(r.debts[0].minimumEstimated,false);
 assert.deepEqual(r.unknownApr.map(c=>c.id),['noapr']);assert.deepEqual(r.missing.map(m=>[m.cardId,m.apr,m.minimum]),[['noapr',true,false],['nomin',false,true]]);assert.deepEqual(r.left.map(c=>c.id),['out']);assert.equal(r.owedCents,580900);
});
test('many cards and long horizons stay quick',()=>{const many=Array.from({length:40},(_,i)=>debt('m'+i,50000+i*1000,10+i/2,1000+i*50)),t=Date.now();balances(D.simulate(many,plan({extraCents:5000}),today));assert.ok(Date.now()-t<1500);});
test('due dates roll monthly from the entered date, keeping month ends',()=>{
 assert.equal(D.nextCardDue({dueDate:'2026-12-05'},today),'2026-12-05');assert.equal(D.nextCardDue({dueDate:'2026-11-08'},today),'2026-12-08');assert.equal(D.nextCardDue({dueDate:'2026-01-31'},'2027-02-10'),'2027-02-28');assert.equal(D.nextCardDue({},today),null);assert.equal(D.nextCardDue({dueDate:'2026-11-30'},today),today);
});
test('advice states only calculated differences',()=>{
 const all=D.compare(four,plan({extraCents:10000}),today),out=D.advise(four,all,'custom'),t=out.find(i=>i.id==='tradeoff').text,saved=all.snowball.interestCents-all.avalanche.interestCents;
 assert.ok(t.includes(`$${(saved/100).toFixed(2)}`));assert.ok(out.some(i=>i.id==='custom'));assert.deepEqual(D.advise([four[0]],D.compare([four[0]],plan(),today),'avalanche'),[]);
});
const saved=(cards)=>({id:'p',startedOn:'2026-10-15',strategy:'avalanche',extraCents:0,oneTimes:[],customOrder:[],cards:cards.map(([cardId,balanceCents])=>({cardId,name:cardId,balanceCents,apr:20,minimumCents:5000,minimumEstimated:false,paidCents:0,chargedCents:0})),debtFreeMonth:null,interestCents:null,monthlyCents:5000});
test('progress: debt coming down is measured by balances, payments and charges stay separate, corrections are named',()=>{
 const ledger={cards:[card('a',70000,{openingBalanceCents:100000})],payments:[{cardId:'a',date:'2026-11-01',amountCents:40000}],transactions:[{cardId:'a',date:'2026-11-10',amountCents:10000}]},r=D.planProgress(saved([['a',100000]]),ledger,today);
 assert.equal(r.downCents,30000);assert.equal(r.percent,30);assert.equal(r.paymentsCents,40000);assert.equal(r.chargesCents,10000);assert.equal(r.correctionsCents,0);
 assert.deepEqual(r.points.map(p=>p.balanceCents),[100000,100000,70000]);assert.equal(r.expectedCents,D.planProjection(saved([['a',100000]])).rows[1].balanceCents);
 const edited=D.planProgress(saved([['a',100000]]),{...ledger,cards:[card('a',75000,{openingBalanceCents:105000})]},today);assert.equal(edited.correctionsCents,5000,'a changed opening balance is its own line');
});
test('progress: debt that grew has no percentage; finished and removed cards are named; same-day saves start at zero',()=>{
 const up=D.planProgress(saved([['a',100000]]),{cards:[card('a',130000)],payments:[],transactions:[{cardId:'a',date:'2026-11-10',amountCents:30000}]},today);assert.equal(up.percent,null);assert.equal(up.downCents,-30000);
 const done=D.planProgress(saved([['a',100000],['gone',5000]]),{cards:[card('a',0)],payments:[],transactions:[]},today);assert.equal(done.percent,100);assert.deepEqual(done.paidOff,['a']);assert.deepEqual(done.missingCards,['gone']);
 const p0=saved([['a',100000]]);p0.cards[0].paidCents=5000;const sameDay=D.planProgress(p0,{cards:[card('a',92000)],payments:[{cardId:'a',date:'2026-10-15',amountCents:5000},{cardId:'a',date:'2026-10-15',amountCents:8000}],transactions:[]},'2026-10-15');assert.equal(sameDay.paymentsCents,8000,'only what was recorded after saving, even the same day');assert.equal(sameDay.correctionsCents,0);assert.equal(sameDay.downCents,8000);assert.equal(sameDay.points.length,1);
});
