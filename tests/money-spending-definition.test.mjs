import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {load} from './helpers.mjs';
// One definition of spending: transfers and card payments stay in the ledger and never reach an analytic.
const m=load('lib/money'),r=load('lib/money-reconcile'),n=load('lib/no-spend'),ms=load('lib/money-spending'),{moneyMetrics}=load('lib/insights/life'),{emptyMoney}=load('lib/data/money');
const tx=(id,date,amountCents,categoryId,extra={})=>({id,merchant:id,amountCents,date,categoryId,tagIds:[],paymentMethod:'debit',splits:[],...extra});
const cat=(id,subs=[])=>({id,name:id,accent:'info',archived:false,subcategories:subs.map(x=>({id:x,name:x}))});
const base=(transactions,allocations=[],more={})=>({...emptyMoney(),categories:[cat('food'),cat('savings'),cat('cards',['bilt','amex'])],cards:[{id:'c1',name:'Bilt',balanceCents:0},{id:'c2',name:'Amex',balanceCents:0}],
 paychecks:[{id:'p',name:'Nov',receivedDate:'2026-11-01',periodStart:'2026-11-01',periodEnd:'2026-11-14'}],allocations,transactions,...more});
const period={start:'2026-11-01',end:'2026-11-14',label:'Nov'};
const plan=(id,categoryId,subcategoryId,cardId)=>({id,paycheckId:'p',name:id,plannedCents:1,categoryId,subcategoryId,...(cardId?{cardId}:{})});
const total=s=>m.spendingTotal(s,period),names=s=>m.spendingTransactions(s,period).map(t=>t.id);

test('a $500 transfer is in the ledger and in no analytic',()=>{
 const s=base([tx('move','2026-11-03',50000,'savings',{transfer:true}),tx('lunch','2026-11-04',1200,'food')]);
 assert.deepEqual(m.periodTransactions(s,period).map(t=>t.id),['move','lunch'],'history keeps it');
 assert.deepEqual(names(s),['lunch']);assert.equal(total(s),1200);assert.deepEqual(m.categorySpending(s,period).map(x=>[x.id,x.amount]),[['food',1200]]);
 assert.equal(m.movementKind(s,s.transactions[0]),'transfer');assert.equal(m.movementKind(s,s.transactions[1]),null);
 assert.equal(n.spendingByDay(s,n.defaultNoSpendSettings(),period.start,period.end).has('2026-11-03'),false);
 const i=moneyMetrics({money:s},{start:period.start,end:period.end});assert.equal(i.transactions.length,1);assert.equal(i.spending,1200);assert.equal(i.byDate.find(d=>d.date==='2026-11-03').spending,null);
});
test('paying a card from checking never counts its purchases twice, and the plan still sees the payment',()=>{
 const s=base([tx('shoes','2026-11-02',9000,'food',{cardId:'c1',paymentMethod:'card'}),tx('pay-bilt','2026-11-05',9000,'cards',{subcategoryId:'bilt'})],[plan('bilt-plan','cards','bilt','c1')]);
 assert.deepEqual(names(s),['shoes']);assert.equal(total(s),9000);assert.equal(m.movementKind(s,s.transactions[1]),'card-payment');
 assert.equal(m.allocationActual(s,s.allocations[0]),9000,'the paycheck plan is unchanged');
 assert.equal(s.transactions.length,2);
});
test('two card plans that tie are still card payments; a manual actual changes nothing here',()=>{
 const t=[tx('pay','2026-11-05',9000,'cards')];
 const tie=base(t,[plan('a','cards',undefined,'c1'),plan('b','cards',undefined,'c2')]);assert.equal(total(tie),0);assert.equal(r.reconcile(tie).review.length,1,'which card still waits in review');
 assert.equal(total(base(t,[{...plan('a','cards',undefined,'c1'),actualCents:100}])),0);
});
test('real purchases are never hidden',()=>{
 const cardPlan=[plan('a','cards','bilt','c1')];
 assert.equal(total(base([tx('fee','2026-11-05',700,'cards',{subcategoryId:'bilt',cardId:'c1',paymentMethod:'card'})],cardPlan)),700,'charged to the card: a purchase');
 assert.equal(total(base([tx('mixed','2026-11-05',700,'food')],[plan('a','food',undefined,'c1'),plan('b','food')])),700,'a card plan and an everyday plan share the category');
 assert.equal(total(base([tx('not','2026-11-05',700,'cards',{subcategoryId:'bilt',unplanned:true})],cardPlan)),700,'“Not from a paycheck” opts out');
 assert.equal(total(base([tx('loan','2026-11-05',700,'savings')],[plan('l','savings')])),700,'loan and bill payments stay spending');
 assert.equal(total(base([tx('later','2026-12-05',700,'cards',{subcategoryId:'bilt'})],cardPlan)),0,'outside the period');
 assert.equal(m.spendingTotal(base([tx('later','2026-12-05',700,'cards',{subcategoryId:'bilt'})],cardPlan),{start:'2026-12-01',end:'2026-12-31',label:''}),700,'no card plan in that paycheck: nothing says it is a card payment');
});
test('recorded card payments are never spending',()=>{
 const s=base([tx('a','2026-11-02',500,'food')],[],{payments:[{id:'p1',cardId:'c1',amountCents:90000,date:'2026-11-03'}]});assert.equal(total(s),500);
});
test('split transactions lose only their card-payment part, and every reading agrees',()=>{
 const t=tx('split','2026-11-05',10000,'food',{splits:[{id:'x',categoryId:'cards',subcategoryId:'bilt',amountCents:6000},{id:'y',categoryId:'food',amountCents:3000}]}),s=base([t],[plan('a','cards','bilt','c1')]);
 assert.equal(total(s),4000);assert.equal(m.movementKind(s,t),'part-card-payment');assert.deepEqual(Object.fromEntries(m.categorySpending(s,period).map(x=>[x.id,x.amount])),{food:3000,'':1000});
 assert.equal(t.amountCents,10000,'the record is untouched');assert.equal(m.categorySpending(s,period).reduce((a,b)=>a+b.amount,0),total(s));
 assert.equal(n.spendingByDay(s,n.defaultNoSpendSettings(),period.start,period.end).get('2026-11-05').countedCents,4000);
 assert.equal(ms.filteredTotal(m.spendingTransactions(s,period),'food'),3000);
 const rest=tx('r','2026-11-05',10000,'cards',{subcategoryId:'bilt',splits:[{id:'y',categoryId:'food',amountCents:3000}]});assert.equal(total(base([rest],[plan('a','cards','bilt','c1')])),3000,'a remainder that pays the card');
});
test('Spending and Overview share the definition',()=>{
 const hero=readFileSync('components/money/MoneyHero.tsx','utf8'),views=readFileSync('components/money/MoneyViews.tsx','utf8'),facts=hero.slice(hero.indexOf('export function SpendingFacts'));
 assert.match(facts.slice(0,200),/items=spendingTransactions\(state,period\)/);assert.ok(!hero.includes('periodTransactions'));
 assert.ok(!/periodTransactions\(state,period\)\.length\} transactions/.test(views),'counts beside a spending total count spending');
 assert.match(views,/items=sortSpending\(filterSpending\(periodTransactions\(state,period\),filters\),sort\)/,'the ledger still shows everything');
});
