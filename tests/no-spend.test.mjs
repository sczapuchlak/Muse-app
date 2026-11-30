import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.mjs';
const N=load('lib/no-spend'),{todayInTimeZone}=load('lib/dates');
const G='10000000-0000-4000-8000-000000000001',F='10000000-0000-4000-8000-000000000002',SUB='10000000-0000-4000-8000-000000000003';
const tx=(id,date,amountCents,extra={})=>({id,merchant:id,amountCents,date,tagIds:[],paymentMethod:'debit',splits:[],...extra});
const state=(transactions)=>({paychecks:[],allocations:[],templates:[],transactions,cards:[],payments:[],bills:[],categories:[{id:G,name:'Groceries',accent:'info',archived:false,subcategories:[{id:SUB,name:'Household'}]},{id:F,name:'Fun',accent:'pop',archived:false,subcategories:[]}],tags:[],groups:[],recurring:[],paymentMethods:[]});
const rules={excludeBills:true,excludedCategoryIds:[],excludedSubcategoryIds:[]};
const on=(list,r=rules,d='2026-11-10')=>N.daySpending(N.spendingByDay(state(list),r,'2026-11-01','2026-11-30'),d);
const days=o=>Object.fromEntries(Object.entries(o).map(([date,outcome])=>[date,{date,outcome,note:null}]));

test('transfers, zero amounts and bill payments are not discretionary; unknown categories are',()=>{
 const d=on([tx('move','2026-11-10',5000,{transfer:true}),tx('zero','2026-11-10',0),tx('rent','2026-11-10',90000,{billId:'b'}),tx('mystery','2026-11-10',700)]);
 assert.deepEqual(d.counted.map(x=>x.id),['mystery']);assert.equal(d.counted[0].category,'No category');assert.deepEqual(d.essential.map(x=>x.id),['rent']);assert.equal(d.countedCents,700);
 assert.equal(on([tx('rent','2026-11-10',90000,{billId:'b'})],{...rules,excludeBills:false}).countedCents,90000);
});
test('categories and single subcategories can be excluded; splits and their remainder count part by part',()=>{
 const t=[tx('shop','2026-11-10',10000,{splits:[{id:'1',categoryId:G,subcategoryId:SUB,amountCents:4000},{id:'2',categoryId:F,amountCents:5000}]})];
 assert.equal(on(t).countedCents,10000);
 const g=on(t,{...rules,excludedCategoryIds:[G]});assert.equal(g.countedCents,6000);assert.equal(g.essential[0].amountCents,4000);
 assert.equal(on(t,{...rules,excludedSubcategoryIds:[SUB]}).countedCents,6000);
 assert.equal(on([tx('a','2026-11-10',300,{categoryId:G})],{...rules,excludedSubcategoryIds:[SUB]}).countedCents,300,'a subcategory exclusion leaves the rest of the category');
 assert.equal(on([tx('a','2026-11-10',300,{categoryId:G})],{...rules,excludedCategoryIds:['deleted']}).countedCents,300,'a deleted category id is ignored');
});
test('edits, deletions and recategorising re-read the ledger and never the answer',()=>{
 const d=days({'2026-11-10':'no_spend'})['2026-11-10'];
 assert.equal(N.conflictFor(d,on([tx('a','2026-11-10',300)])),'purchases-on-no-spend');
 assert.equal(N.conflictFor(d,on([])),null);assert.equal(N.conflictFor(d,on([tx('a','2026-11-11',300)])),null);
 assert.equal(N.conflictFor({...d,outcome:'spent'},on([])),null,'spending with no transaction is valid');
});
test('suggestions never decide, skip marked and future days, and never call today a win',()=>{
 const spent=on([tx('a','2026-11-10',300)]),quiet=on([]),T='2026-11-12';
 assert.equal(N.suggestionFor(undefined,spent,'2026-11-10',T),'spent');assert.equal(N.suggestionFor(undefined,quiet,'2026-11-10',T),'no_spend');
 assert.equal(N.suggestionFor({date:'',outcome:'spent',note:null},quiet,'2026-11-10',T),null);assert.equal(N.suggestionFor({date:'',outcome:null,note:'hi'},quiet,'2026-11-10',T),'no_spend','a note alone is not an answer');
 assert.equal(N.suggestionFor(undefined,quiet,T,T),null);assert.equal(N.suggestionFor(undefined,spent,T,T),'spent');assert.equal(N.suggestionFor(undefined,spent,'2026-11-13',T),null);
 assert.equal(N.tileState(undefined,'2026-11-01',T),'open','an empty past day is never a success');
});
test('streaks cross months, wait for today and restart at an unmarked past day',()=>{
 const run=days({'2026-10-30':'no_spend','2026-10-31':'no_spend','2026-11-01':'no_spend','2026-11-02':'no_spend'});
 assert.equal(N.currentStreak(run,'2026-11-02'),4);assert.equal(N.currentStreak(run,'2026-11-03'),4,'unmarked today does not break it');
 assert.equal(N.currentStreak(run,'2026-11-04'),0);assert.deepEqual(N.streakWaiting(run,'2026-11-04'),{date:'2026-11-03',length:4});
 assert.equal(N.currentStreak({...run,...days({'2026-11-03':'no_spend'})},'2026-11-04'),5,'filling in the gap restores the run');
 assert.equal(N.currentStreak({...run,...days({'2026-11-03':'spent'})},'2026-11-03'),0);assert.equal(N.streakWaiting({...run,...days({'2026-11-03':'spent'})},'2026-11-03'),null);
 assert.equal(N.longestStreak({...run,...days({'2026-11-05':'no_spend'})},'2026-11-06'),4);
 assert.equal(N.longestStreak({...run,...days({'2026-11-01':'spent'})},'2026-11-06'),2,'correcting history recounts');
 assert.equal(N.currentStreak(days({'2028-02-28':'no_spend','2028-02-29':'no_spend','2028-03-01':'no_spend'}),'2028-03-01'),3,'leap day');
 assert.equal(N.currentStreak(days({'2026-12-31':'no_spend','2027-01-01':'no_spend'}),'2027-01-01'),2);
});
test('month numbers stay in the month and unmarked is not spending',()=>{
 const d=days({'2026-10-31':'no_spend','2026-11-01':'no_spend','2026-11-02':'spent','2026-11-03':'no_spend'}),s={startedOn:'2026-10-31'};
 assert.deepEqual(N.monthStats(d,s,'2026-11','2026-11-05'),{noSpend:2,spent:1,unmarked:1,elapsed:4,rate:.5,complete:false});
 assert.equal(N.monthStats(d,s,'2026-10','2026-11-05').elapsed,1,'days before the challenge began are not counted');
 assert.equal(N.monthStats(d,s,'2026-12','2026-11-05').rate,null);assert.equal(N.monthStats({},{startedOn:null},'2026-11','2026-11-05').rate,null);
 assert.equal(N.monthStats({...d,...days({'2026-11-05':'no_spend'})},s,'2026-11','2026-11-05').elapsed,5,'today joins once marked');
 assert.equal(N.eligibleFrom(days({'2026-09-09':'spent'}),s),'2026-09-09');
 const full=days(Object.fromEntries(N.monthDates('2026-11').map(x=>[x,'no_spend'])));assert.equal(N.monthStats(full,s,'2026-11','2026-12-04').complete,true);assert.equal(N.monthStats(full,s,'2026-11','2026-12-04').rate,1);
});
test('the example reads 15 days, 3-day streak, 52%',()=>{
 const o={};for(let i=1;i<=29;i++)o[`2026-11-${String(i).padStart(2,'0')}`]=i>=27||i<=12?'no_spend':'spent';
 const d=days(o),m=N.monthStats(d,{startedOn:'2026-11-01'},'2026-11','2026-11-29');assert.equal(m.noSpend,15);assert.equal(N.currentStreak(d,'2026-11-29'),3);assert.equal(Math.round(m.rate*100),52);
});
test('months, weeks and the month a pay period opens on',()=>{
 assert.equal(N.shiftMonth('2026-12',1),'2027-01');assert.equal(N.shiftMonth('2026-01',-1),'2025-12');
 const w=N.monthWeeks('2026-11');assert.equal(w[0].indexOf('2026-11-01'),6);assert.equal(w.length,6);assert.ok(w.every(x=>x.length===7));assert.equal(N.monthDates('2028-02').length,29);
 const p={start:'2026-11-15',end:'2026-12-14',label:''};assert.equal(N.challengeMonth(p,'2026-11-29'),'2026-11');assert.equal(N.challengeMonth(p,'2026-12-02'),'2026-12');assert.equal(N.challengeMonth(p,'2027-03-01'),'2026-11');
 assert.equal(N.challengeMonth({start:'2026-10-28',end:'2026-11-10',label:''},'2027-01-01'),'2026-11');assert.equal(N.validMonth('2026-13'),false);
});
test('today follows the profile time zone',()=>{
 const at=new Date('2026-12-01T05:30:00Z');assert.equal(todayInTimeZone('America/Los_Angeles',at),'2026-11-30');assert.equal(todayInTimeZone('Asia/Tokyo',at),'2026-12-01');
 assert.equal(N.tileState(undefined,'2026-12-01','2026-11-30'),'future');
});
test('hundreds of transactions stay quick, and likely essentials are only a hint',()=>{
 const many=Array.from({length:5000},(_,i)=>tx('t'+i,`2026-11-${String(i%30+1).padStart(2,'0')}`,100)),t=Date.now();
 assert.equal(N.spendingByDay(state(many),rules,'2026-11-01','2026-11-30').size,30);assert.ok(Date.now()-t<500);
 assert.ok(N.looksEssential('Groceries')&&N.looksEssential('Rent')&&N.looksEssential('Utilities')&&!N.looksEssential('Restaurants')&&!N.looksEssential('Parents'));
});
