import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.mjs';
// Paychecks V2: what Recurring expects in a paycheck's dates is part of its plan, once, without a second record.
const R=load('lib/money-reconcile'),M=load('lib/money'),{emptyMoney}=load('lib/data/money');
const cat=(id,name)=>({id,name,accent:'info',archived:false,subcategories:[]}),month={unit:'month',interval:1};
const rec=(id,amountCents,nextChargeDate,patch={})=>({id,name:id,amountCents,amountBehavior:'fixed',recurrence:month,nextChargeDate,billingSource:'Direct',status:'active',...patch});
const pay=(id,periodStart,periodEnd,patch={})=>({id,name:id,receivedDate:periodStart,periodStart,periodEnd,expectedCents:300000,autoBills:true,...patch});
const manual=(id,paycheckId,plannedCents,patch={})=>({id,paycheckId,name:id,plannedCents,categoryId:'food',...patch});
const tx=(id,date,amountCents,patch={})=>({id,merchant:id,amountCents,date,tagIds:[],paymentMethod:'debit',splits:[],...patch});
const base=(patch={})=>({...emptyMoney(),categories:[cat('loans','Loans'),cat('apps','Apps'),cat('food','Food')],paychecks:[pay('A','2026-11-17','2026-11-30'),pay('B','2026-12-01','2026-12-14'),pay('C','2026-12-15','2026-12-28')],
 recurring:[rec('SoFi',138400,'2026-11-02',{categoryId:'loans'}),rec('ChatGPT',1999,'2026-11-01',{categoryId:'apps',kind:'subscription',autopay:true}),rec('Crouton',199,'2026-01-05',{categoryId:'apps'}),rec('iCloud',999,'2026-01-14'),rec('Later',500,'2026-01-22')],...patch});
let n=0;const ids=()=>({bill:`bill-${++n}`,allocation:`alloc-${n}`}),run=(s,actions)=>actions.reduce((x,a)=>{assert.equal(M.moneyError(x,a),null);return M.moneyReducer(x,a);},s);
const plan=(s,id)=>R.planRows(s,s.paychecks.find(p=>p.id===id)),names=(s,id)=>plan(s,id).rows.map(r=>r.name),row=(s,id,name)=>plan(s,id).rows.find(r=>r.name===name),total=(s,id)=>M.paycheckSummary(s,s.paychecks.find(p=>p.id===id)).planned;
const fund=(s,occ,paycheckId,cents)=>run(s,R.fundingActions(s,occ,paycheckId,cents,ids()));

test('what is due in the dates joins the plan; what isn’t doesn’t; nothing is stored',()=>{
 const s=base(),before=JSON.stringify(s);assert.deepEqual(names(s,'B'),['ChatGPT','SoFi','Crouton','iCloud']);assert.deepEqual(names(s,'C'),['Later']);
 assert.equal(total(s,'B'),138400+1999+199+999);assert.equal(JSON.stringify(s),before);assert.equal(plan(s,'B').rows.every(r=>r.auto),true);
 assert.equal(M.paycheckSummary(s,s.paychecks[1]).remaining,300000-total(s,'B'));assert.equal(R.planActual(s,row(s,'B','SoFi')).actual,null,'expected is never actual');
});
test('a bill added, re-priced, moved, paused, canceled or resumed shows in open paychecks at once',()=>{
 let s=base();s=run(s,R.recurringEdits(s,rec('New',700,'2026-12-09'),'2026-11-30'));assert.ok(names(s,'B').includes('New'));
 const edit=(patch)=>{s=run(s,R.recurringEdits(s,{...s.recurring.find(r=>r.id==='New'),...patch},'2026-11-30'));};
 edit({amountCents:900});assert.equal(row(s,'B','New').plannedCents,900);edit({categoryId:'apps'});assert.equal(row(s,'B','New').categoryId,'apps');
 edit({nextChargeDate:'2026-12-20'});assert.ok(!names(s,'B').includes('New')&&names(s,'C').includes('New'));edit({status:'paused'});assert.ok(!names(s,'C').includes('New'));
 edit({status:'active'});assert.ok(names(s,'C').includes('New'));edit({status:'cancelled',cancelledDate:'2026-12-01'});assert.ok(!names(s,'C').includes('New'));
 edit({status:'cancelled',cancelledDate:'2026-12-25'});assert.ok(names(s,'C').includes('New'),'a date before it was canceled still happened');
});
test('monthly, yearly, weekly, month ends and cross-year periods use real dates; two in a period are two',()=>{
 const s=base({paychecks:[pay('X','2026-12-25','2027-01-31')],recurring:[rec('W',100,'2026-12-26',{recurrence:{unit:'week',interval:2}}),rec('Y',900,'2025-01-15',{recurrence:{unit:'year',interval:1}}),rec('End',50,'2026-08-31'),rec('No',1,'2025-03-01',{recurrence:{unit:'year',interval:1}})]});
 assert.deepEqual(plan(s,'X').rows.map(r=>[r.name,r.dueDate]),[['W','2026-12-26'],['End','2026-12-31'],['W','2027-01-09'],['Y','2027-01-15'],['W','2027-01-23'],['End','2027-01-31']]);
 assert.equal(new Set(plan(s,'X').rows.map(r=>r.id)).size,6);
});
test('split across two paychecks: one obligation, never three allocations',()=>{
 let s=base();const occ=()=>R.occurrenceFor(s,s.recurring[0],'2026-12-02');
 s=fund(s,occ(),'A',69200);assert.equal(row(s,'A','SoFi').plannedCents,69200);assert.equal(row(s,'B','SoFi').plannedCents,69200,'the rest stays with the due date');assert.equal(row(s,'B','SoFi').auto,true);assert.equal(s.bills.length,1);
 s=fund(s,occ(),'B',50000);const b=row(s,'B','SoFi');assert.equal(b.auto,undefined);assert.equal(b.expectedCents-b.fundedCents,19200,'what is left to fund');assert.equal(names(s,'B').filter(x=>x==='SoFi').length,1);
 s=fund(s,occ(),'B',69200);assert.equal(s.allocations.length,2,'the same row, not another');assert.equal(row(s,'B','SoFi').fundedCents,138400);assert.equal(s.bills[0].paid,false,'funding is not paying');
 s=M.moneyReducer(s,{type:'remove',collection:'allocations',id:s.allocations.find(a=>a.paycheckId==='B').id});assert.equal(row(s,'B','SoFi').plannedCents,69200);assert.equal(s.recurring.length,5);assert.equal(s.bills.length,1);
 const all=fund(base(),R.occurrenceFor(base(),base().recurring[0],'2026-12-02'),'A',138400);assert.ok(!names(all,'B').includes('SoFi'),'fully funded earlier');
});
test('one payment for a split bill fills each paycheck’s share, once',()=>{
 let s=base();s=fund(s,R.occurrenceFor(s,s.recurring[0],'2026-12-02'),'A',69200);s=M.moneyReducer(s,{type:'save',collection:'transactions',record:tx('SoFi','2026-12-02',138400,{billId:s.bills[0].id,categoryId:'loans'})});
 const a=R.planActual(s,row(s,'A','SoFi')),b=R.planActual(s,row(s,'B','SoFi'));assert.equal(a.actual,69200);assert.equal(b.actual,69200);assert.equal(M.spendingTotal(s,{start:'2026-12-01',end:'2026-12-31',label:''}),138400);
});
test('a change here keeps the person’s amount while the master moves on',()=>{
 let s=base();s=fund(s,R.occurrenceFor(s,s.recurring[1],'2026-12-01'),'B',2500);s=run(s,R.recurringEdits(s,{...s.recurring[1],amountCents:2499},'2026-11-30'));
 assert.equal(row(s,'B','ChatGPT').plannedCents,2500);assert.equal(row(s,'B','ChatGPT').expectedCents,2499,'the date follows the new price');assert.equal(row(s,'B','ChatGPT').recurring.amountCents,2499);
 s=run(s,R.recurringEdits(s,{...s.recurring[1],nextChargeDate:'2026-12-03'},'2026-11-30'));assert.equal(row(s,'B','ChatGPT').occurrence.dueDate,'2026-12-03','and its set-aside follows a moved due date');assert.equal(names(s,'B').filter(x=>x==='ChatGPT').length,1);
});
test('dates that were paid, or given their own amount, are never rewritten',()=>{
 let s=base();const o=R.occurrenceFor(s,s.recurring[1],'2026-12-01');s=run(s,[{type:'save',collection:'bills',record:{...R.occurrenceRecord(o,s,'paid'),paid:true}}]);const own=R.occurrenceFor(s,s.recurring[2],'2026-12-05');s=run(s,[{type:'save',collection:'bills',record:{...R.occurrenceRecord(own,s,'own'),amountCents:777}}]);
 s=run(s,[...R.recurringEdits(s,{...s.recurring[1],amountCents:9999,name:'GPT'},'2026-11-30'),...R.recurringEdits(s,{...s.recurring[2],amountCents:300},'2026-11-30')]);
 assert.deepEqual(s.bills.map(b=>[b.id,b.name,b.amountCents]),[['paid','ChatGPT',1999],['own','Crouton',777]]);
});
test('unknown amounts and missing categories still appear, as themselves',()=>{
 const s=base({recurring:[rec('Mystery',undefined,'2026-12-04')]}),r=row(s,'B','Mystery');assert.equal(r.plannedCents,0);assert.equal(r.expectedCents,undefined);assert.equal(r.categoryId,undefined);assert.equal(M.planLabel(s,r).name,'Not categorized');
});
test('actuals: only linked payments; a purchase in the same category is never taken by a recurring row',()=>{
 let s=base({allocations:[manual('Apps fun','B',5000,{categoryId:'apps'})],transactions:[tx('New app','2026-12-03',500,{categoryId:'apps'})]});
 assert.equal(R.planActual(s,row(s,'B','ChatGPT')).actual,null);assert.equal(R.planActual(s,s.allocations[0]).actual,500,'the manual plan keeps its category');
 const o=R.occurrenceFor(s,s.recurring[1],'2026-12-01'),bill=R.occurrenceRecord(o,s,'gpt');s=run(s,[{type:'save',collection:'bills',record:bill},{type:'save',collection:'transactions',record:tx('OpenAI','2026-12-01',1999,{categoryId:'apps',billId:'gpt'})}]);
 assert.equal(R.planActual(s,row(s,'B','ChatGPT')).actual,1999);assert.equal(R.planActual(s,s.allocations[0]).actual,500,'and the linked one counts once');assert.equal(R.reconcile(s).review.length,0);
 s=fund(s,R.occurrenceFor(s,s.recurring[1],'2026-12-01'),'B',2500);assert.equal(R.planActual(s,row(s,'B','ChatGPT')).actual,1999,'same actual after changing the amount');assert.equal(R.planActual(s,s.allocations[0]).actual,500);
});
test('partly paid and paid are the date’s own status',()=>{
 let s=base();const bill=R.occurrenceRecord(R.occurrenceFor(s,s.recurring[0],'2026-12-02'),s,'b');s=run(s,[{type:'save',collection:'bills',record:bill},{type:'save',collection:'transactions',record:tx('x','2026-12-02',50000,{billId:'b'})}]);
 assert.equal(R.occurrenceStatus(row(s,'B','SoFi').occurrence,'2026-12-02'),'partial');assert.equal(row(s,'B','SoFi').plannedCents,138400,'paying does not change the plan');
});
test('a row already planned by hand is asked about, never doubled, and category alone never matches',()=>{
 let s=base({allocations:[manual('SoFi loan','B',69200,{categoryId:'loans'}),manual('Other apps','B',100,{categoryId:'apps'})]});const p=plan(s,'B');
 assert.deepEqual(p.standIns.map(x=>[x.row.name,x.occurrence.name]),[['SoFi loan','SoFi']]);assert.ok(!p.rows.some(r=>r.auto&&r.name==='SoFi'));assert.ok(p.rows.some(r=>r.auto&&r.name==='ChatGPT'));
 const bill=R.occurrenceRecord(p.standIns[0].occurrence,s,'linked');s=run(s,[{type:'save',collection:'bills',record:bill},{type:'save',collection:'allocations',record:{...s.allocations[0],billId:'linked'}}]);assert.equal(plan(s,'B').standIns.length,0);assert.equal(row(s,'B','SoFi loan').expectedCents,138400);
 let both=base({allocations:[manual('Crouton','B',100)]});both=fund(both,plan(both,'B').standIns[0].occurrence,'B',199);assert.deepEqual(plan(both,'B').rows.filter(r=>r.name==='Crouton').map(r=>r.plannedCents),[100,199]);assert.equal(plan(both,'B').standIns.length,0);
 for(const [a,b,want] of [['SoFi','sofi loan',true],['Rent','Car rental',false],['Apple','Apple Music',true],['','x',false]])assert.equal(R.namesMatch(a,b),want,a+b);
});
test('left out of one paycheck, and back',()=>{let s=fund(base(),R.occurrenceFor(base(),base().recurring[1],'2026-12-01'),'B',0);assert.ok(!names(s,'B').includes('ChatGPT'));assert.deepEqual(plan(s,'B').leftOut.map(r=>r.name),['ChatGPT']);assert.equal(total(s,'B'),138400+199+999);s=M.moneyReducer(s,{type:'remove',collection:'allocations',id:s.allocations[0].id});assert.ok(names(s,'B').includes('ChatGPT'));});
test('overlapping paychecks: a date belongs to exactly one, the latest received; editing dates moves it',()=>{
 let s=base({paychecks:[pay('B','2026-12-01','2026-12-14'),pay('B2','2026-12-04','2026-12-20')]});assert.deepEqual(names(s,'B'),['ChatGPT','SoFi']);assert.deepEqual(names(s,'B2'),['Crouton','iCloud']);
 s=M.moneyReducer(s,{type:'save',collection:'paychecks',record:{...s.paychecks[1],periodStart:'2026-12-06'}});assert.deepEqual(names(s,'B'),['ChatGPT','SoFi','Crouton']);
});
test('when its dates end the plan is kept once, and Recurring can change without rewriting it',()=>{
 let s=base(),k=0;s=run(s,R.settleActions(s,'2026-12-15',()=>`id-${++k}`));const b=s.paychecks.find(p=>p.id==='B');assert.equal(b.autoBills,undefined);assert.deepEqual([...names(s,'B')].sort(),['ChatGPT','Crouton','SoFi','iCloud']);assert.equal(total(s,'B'),141597);
 assert.equal(plan(s,'B').rows.every(r=>!r.auto&&!r.categoryId),true);assert.equal(M.planLabel(s,row(s,'B','SoFi')).name,'Loans');assert.deepEqual(R.settleActions(s,'2026-12-15'),[],'never twice');assert.equal(s.paychecks.find(p=>p.id==='C').autoBills,true,'open ones stay live');
 s=run(s,R.recurringEdits(s,{...s.recurring[0],amountCents:1,status:'cancelled',cancelledDate:'2026-12-15'},'2026-12-15'));s=run(s,R.recurringEdits(s,rec('Backdated',5000,'2026-12-03'),'2026-12-15'));assert.equal(total(s,'B'),141597);assert.equal(s.transactions.length,0);assert.ok(s.bills.every(x=>!x.paid));
});
test('paychecks that had already ended, and ones without the setting, plan only what was planned by hand',()=>{const s=base({paychecks:[pay('B','2026-12-01','2026-12-14',{autoBills:undefined})],allocations:[manual('Groceries','B',14000)]});assert.deepEqual(names(s,'B'),['Groceries']);assert.equal(total(s,'B'),14000);});
test('one-time bills join too; templates never carry a dated recurring row',()=>{
 let s=base({bills:[{id:'vet',name:'Vet',amountCents:20000,dueDate:'2026-12-12',recurrence:'once',paid:false,categoryId:'food'}],allocations:[manual('Groceries','B',14000)]});assert.equal(row(s,'B','Vet').plannedCents,20000);
 s=fund(s,R.occurrenceFor(s,s.recurring[1],'2026-12-01'),'B',2500);assert.deepEqual(M.templateFromPaycheck(s,s.paychecks[1],'t','T').allocations.map(a=>a.name),['Groceries']);
});
test('cards and transfers keep their meaning',()=>{
 const s=base({cards:[{id:'bilt',name:'Bilt',balanceCents:0}],allocations:[manual('Bilt payment','B',30000,{categoryId:'loans',cardId:'bilt'})],transactions:[tx('Bilt','2026-12-03',30000,{categoryId:'loans'}),tx('Save','2026-12-03',9900,{transfer:true})]});
 assert.equal(R.planActual(s,s.allocations[0]).actual,30000);assert.equal(R.planActual(s,row(s,'B','SoFi')).actual,null);assert.equal(M.spendingTotal(s,{start:'2026-12-01',end:'2026-12-31',label:''}),0);
});
