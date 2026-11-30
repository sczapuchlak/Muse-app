import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.mjs';
const B=load('lib/recurring-board'),R=load('lib/recurring'),M=load('lib/money'),{emptyMoney}=load('lib/data/money'),{occurrenceFor,occurrenceRecord}=load('lib/money-reconcile'),today='2026-11-30';
const month={unit:'month',interval:1};
const item=(id,nextChargeDate,patch={})=>({id,name:id,amountCents:1000,amountBehavior:'fixed',recurrence:month,nextChargeDate,billingSource:'Direct',status:'active',...patch});
const st=(recurring,patch={})=>({...emptyMoney(),recurring,...patch});
const bill=(recurringId,dueDate,patch={})=>({id:recurringId+dueDate,name:recurringId,amountCents:1000,dueDate,recurrence:'once',paid:true,recurringId,...patch});

test('type is never guessed: shown in Bills is a bill, an explicit type wins, the rest are unsorted',()=>{
 assert.equal(R.recurringKind(item('a',today)),undefined);assert.equal(R.recurringKind(item('a',today,{showInBills:true})),'bill');assert.equal(R.recurringKind(item('a',today,{showInBills:true,kind:'subscription'})),'subscription');
});
test('groups never overlap and use the same seven days as the totals',()=>{
 const dates=['2026-11-30','2026-12-06','2026-12-07','2026-12-31','2027-01-05'],rows=dates.map(d=>B.boardRow(st([]),item('x',d),today));
 assert.deepEqual(rows.map(r=>r.group),['Due soon','Due soon','Next month','Next month','Later']);
 assert.equal(B.boardRow(st([]),item('x','2026-11-20'),'2026-11-12').group,'Later this month');
 assert.equal(B.boardRow(st([]),item('x',today,{status:'paused'}),today).group,'Paused');assert.equal(B.boardRow(st([]),item('x',today,{status:'cancelled'}),today).group,'Ended');assert.equal(B.boardRow(st([]),item('x','2026-01-05',{endDate:'2026-06-01'}),today).group,'Ended');
});
test('paid belongs to one date: November paid leaves December unpaid',()=>{
 const rent=item('rent','2026-01-02',{showInBills:true}),s=st([rent],{bills:[bill('rent','2026-11-02')]}),row=B.boardRow(s,rent,today);
 assert.equal(row.date,'2026-12-02');assert.equal(row.state,'upcoming');assert.equal(row.settled,'2026-11-02');
 const early=B.boardRow(st([rent],{bills:[bill('rent','2026-11-02'),bill('rent','2026-12-02')]}),rent,today);assert.equal(early.state,'paid');assert.equal(early.date,'2026-12-02');
});
test('a passed date: manual bills are overdue, autopay and subscriptions are only unconfirmed, and neither is paid',()=>{
 const at=(patch)=>B.boardRow(st([item('x','2026-01-28',patch)]),item('x','2026-01-28',patch),today);
 assert.equal(at({showInBills:true}).state,'overdue');assert.equal(at({kind:'bill',showInBills:true,autopay:true}).state,'unconfirmed');assert.equal(at({kind:'subscription'}).state,'unconfirmed');assert.equal(at({}).state,'unconfirmed');
 assert.equal(at({showInBills:true}).group,'Due soon');assert.equal(at({showInBills:true}).date,'2026-11-28');
});
test('old dates nobody tracked stay quiet; tracked ones keep asking for a month',()=>{
 const x=item('x','2026-01-15');assert.equal(B.boardRow(st([x]),x,today).date,'2026-12-15');
 assert.equal(B.boardRow(st([x],{bills:[bill('x','2026-10-15')]}),x,today).date,'2026-11-15');
 const b=item('b','2026-01-15',{showInBills:true});assert.equal(B.boardRow(st([b]),b,today).state,'overdue');
});
test('partial payments and linked transactions decide paid, never the date alone',()=>{
 const x=item('x','2026-12-03',{showInBills:true,amountCents:6400}),row=bill('x','2026-12-03',{paid:false,amountCents:6400}),tx=(amountCents)=>({id:'t',merchant:'P',amountCents,date:'2026-11-29',tagIds:[],paymentMethod:'debit',splits:[],billId:row.id});
 assert.equal(B.boardRow(st([x],{bills:[row],transactions:[tx(3000)]}),x,today).state,'partial');assert.equal(B.boardRow(st([x],{bills:[row],transactions:[tx(6400)]}),x,today).state,'paid');
});
test('marking paid through the normal save makes one bills row, no transaction, no balance change',()=>{
 const x=item('11111111-1111-4111-8111-111111111111','2026-12-03'),s=st([x]),o=occurrenceFor(s,x,'2026-12-03'),next=M.moneyReducer(s,{type:'save',collection:'bills',record:{...occurrenceRecord(o,s,'22222222-2222-4222-8222-222222222222'),paid:true}});
 assert.equal(next.bills.length,1);assert.equal(next.transactions.length,0);assert.equal(B.boardRow(next,x,today).state,'paid');
});
test('coming soon: unanswered first, then soonest, paid last; every due date in the week is its own row',()=>{
 const s=st([item('week','2026-11-30',{recurrence:{unit:'day',interval:3}}),item('late','2026-01-28',{showInBills:true}),item('rent','2026-12-02',{showInBills:true})],{bills:[bill('rent','2026-12-02')]});
 assert.deepEqual(B.comingSoon(s,today).map(r=>[r.item.id,r.date,r.state]),[['late','2026-11-28','overdue'],['week','2026-11-30','due'],['week','2026-12-03','upcoming'],['week','2026-12-06','upcoming'],['rent','2026-12-02','paid']]);
});
test('due words',()=>{
 assert.equal(B.dueWords('due',today,today),'Due today');assert.equal(B.dueWords('upcoming','2026-12-01',today),'Due tomorrow');assert.equal(B.dueWords('upcoming','2026-12-02',today),'Due Wednesday');assert.equal(B.dueWords('overdue','2026-11-28',today),'Overdue by 2 days');assert.equal(B.dueWords('overdue','2026-11-29',today),'Overdue by 1 day');assert.match(B.dueWords('unconfirmed','2026-11-29',today),/Not confirmed/);assert.equal(B.dueWords('paid','2026-12-02',today),'Paid');
});
test('overview keeps expected, scheduled and paid apart',()=>{
 const s=st([item('rent','2026-01-02',{showInBills:true,amountCents:145000}),item('ins','2027-01-15',{amountCents:54000,recurrence:{unit:'year',interval:1}}),item('sub','2026-12-03',{kind:'subscription',amountCents:1199,audit:'later'}),item('paused','2026-12-03',{kind:'subscription',status:'paused'}),item('unknown','2026-12-04',{amountCents:undefined})],{bills:[bill('rent','2026-11-02',{amountCents:145000}),bill('rent','2026-12-02',{amountCents:145000})]}),o=B.overview(s,today);
 assert.equal(o.monthlyCents,145000+4500+1199);assert.equal(o.active,4);assert.equal(o.unknown,1);assert.deepEqual([o.week.cents,o.week.count,o.week.paid,o.week.unknown],[146199,3,1,1]);
 assert.deepEqual([o.paid.cents,o.paid.count,o.paid.due],[145000,1,1],'only November’s date, not December’s early payment');assert.deepEqual([o.subscriptions.active,o.subscriptions.paused,o.subscriptions.review],[1,1,1]);
 const none=B.overview(emptyMoney(),today);assert.equal(none.paid.due,0);assert.equal(none.monthlyCents,0);
});
test('two charges in one month are two occurrences',()=>{
 const x=item('x','2026-11-01',{recurrence:{unit:'week',interval:2},showInBills:true}),s=st([x],{bills:[bill('x','2026-11-15')]}),o=B.overview(s,today);assert.equal(o.paid.due,3);assert.equal(o.paid.count,1);
});
test('recorded payments, not the planned amount, make the paid total; a paused payment’s paid date still counts',()=>{
 const x=item('x','2026-01-05',{showInBills:true,status:'paused'}),row=bill('x','2026-11-05',{paid:false}),o=B.overview(st([x],{bills:[row],transactions:[{id:'t',merchant:'P',amountCents:1250,date:'2026-11-05',tagIds:[],paymentMethod:'debit',splits:[],billId:row.id}]}),today);assert.deepEqual([o.paid.cents,o.paid.count],[1250,1]);
});
test('sorting keeps unknowns last; group totals disclose what they can’t know',()=>{
 const rows=B.board(st([item('b','2026-12-03',{amountCents:undefined}),item('a','2026-12-09',{amountCents:5}),item('c','2026-12-01',{amountCents:900})]),today);
 assert.deepEqual(B.sortBoard(rows,'amount').map(r=>r.item.id),['c','a','b']);assert.deepEqual(B.sortBoard(rows,'name').map(r=>r.item.id),['a','b','c']);assert.deepEqual(B.sortBoard(rows,'due').map(r=>r.item.id),['c','b','a']);assert.deepEqual(B.groupTotal(rows),{monthlyCents:905,unknown:1,estimated:false});
});
test('annual cost: yearly, quarterly and weekly are exact',()=>{
 const annual=(recurrence)=>B.boardRow(st([]),item('x','2026-12-03',{recurrence,amountCents:12000}),today);assert.deepEqual([annual({unit:'year',interval:1}).monthlyCents,annual({unit:'year',interval:1}).annualCents],[1000,12000]);assert.equal(annual({unit:'month',interval:3}).annualCents,48000);assert.equal(annual({unit:'week',interval:1}).annualCents,624000);
 assert.equal(B.repeatsLabel({unit:'month',interval:3}),'Every quarter');assert.equal(B.repeatsLabel(month),'Every month');assert.equal(B.repeatsLabel({unit:'week',interval:2}),'Every 2 weeks');assert.equal(B.repeatsLabel({unit:'day',interval:10}),'Every 10 days');
});
test('linking offers nearby, unlinked, non-transfer transactions, closest amount first',()=>{
 const tx=(id,amountCents,date,extra={})=>({id,merchant:id,amountCents,date,tagIds:[],paymentMethod:'debit',splits:[],...extra}),x=item('x','2026-12-03'),s=st([x],{transactions:[tx('far',1000,'2026-10-01'),tx('near',1005,'2026-12-01'),tx('exact',1000,'2026-11-25'),tx('moved',1000,'2026-12-01',{transfer:true}),tx('used',1000,'2026-12-01',{billId:'b'})]});
 assert.deepEqual(B.linkable(s,occurrenceFor(s,x,'2026-12-03')).map(t=>t.id),['exact','near']);
});
test('a manage link must be a web address; plain domains are completed',()=>{
 assert.equal(R.manageLink('spotify.com/account'),'https://spotify.com/account');assert.equal(R.manageLink('https://x.com'),'https://x.com');assert.equal(R.manageLink('call provider'),undefined);assert.equal(R.manageLink('javascript:alert(1)'),undefined);
 const refs={categoryIds:[],cardIds:[],methodIds:[]};assert.match(R.recurringError(item('x',today,{manageAt:'call them'}),refs),/web address/);assert.equal(R.recurringError(item('x',today,{manageAt:'https://a.co',kind:'bill',audit:'keep',auditedOn:today}),refs),null);assert.ok(R.recurringError(item('x',today,{kind:'nope'}),refs));
});
