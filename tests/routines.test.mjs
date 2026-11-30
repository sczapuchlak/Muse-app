import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.mjs';
const M=load('lib/routines/model'),E=load('lib/routines/engine'),S=load('lib/routines/stats'),C=load('lib/routines/clock');
const T0=Date.parse('2026-11-30T15:00:00Z'),sec=n=>T0+n*1000;
const routine=(steps,extra={})=>({id:'r1',kind:'sequence',name:'Hips',emoji:'🧘',description:null,paint:null,timer:{mode:'stopwatch'},links:[],autoAdvance:false,position:0,archivedAt:null,createdAt:'',updatedAt:'',steps,...extra});
const b={id:'s1',now:T0,date:'2026-11-30',timeZone:'America/Los_Angeles'};
const step=(type,name,config={})=>M.newStep(type,name,config);
const play=(run,...moves)=>moves.reduce((r,[at,a,extra])=>E.act(r,{type:a,...extra},sec(at)),run);

test('one typed line becomes the right step',()=>{
 const p=l=>{const s=M.parseStepLine(l);return s&&[s.type,s.name,s.config.seconds??null,s.config.bothSides??false,s.config.reps??null];};
 assert.deepEqual(p('Brush teeth'),['check','Brush teeth',null,false,null]);
 assert.deepEqual(p('Pigeon stretch 60s each side'),['countdown','Pigeon stretch',60,true,null]);
 assert.deepEqual(p('Gua sha 5 min'),['countdown','Gua sha',300,false,null]);
 assert.deepEqual(p('Wall hold 45s x3'),['countdown','Wall hold',45,false,3]);
 assert.deepEqual(p('Wall hold x3 1:30'),['countdown','Wall hold',90,false,3]);
 assert.deepEqual(p('Read (30 minutes)'),['countdown','Read',1800,false,null]);
 assert.deepEqual(p('Rest 15s'),['rest','Rest',15,false,null]);
 assert.deepEqual(p('Switch sides 10s'),['rest','Switch sides',10,false,null]);
 assert.deepEqual(p('7 minute abs'),['check','7 minute abs',null,false,null]);
 assert.deepEqual(p('Squats x12'),['check','Squats',null,false,12]);
 assert.deepEqual(p('30s'),['check','30s',null,false,null]);assert.equal(M.parseStepLine('   '),null);
});
test('lengths read and write the way people type them',()=>{
 for(const [t,u,v] of [['25','m',1500],['90','s',90],['1:30','m',90],['1:00:00','m',3600],['1h 20m','m',4800],['90s','m',90],['2.5 min','m',150],['0','m',null],['abc','m',null],['5 bananas','m',null],['25 h','m',null]])assert.equal(M.parseSpan(t,u),v,t);
 assert.deepEqual([45,90,300,630,3600,4800,7199].map(M.span),['45s','1m 30s','5 min','11 min','1h','1h 20m','2h']);
 assert.equal(M.clockText(3725),'1:02:05');assert.equal(M.clockText(59.9),'0:59');
});
test('configs keep only what their type can use',()=>{
 assert.deepEqual(M.cleanConfig('check',{seconds:60,bothSides:true,reps:12,ritual:{id:'x',name:'y'}}),{reps:12,ritual:{id:'x',name:'y'}});
 assert.deepEqual(M.cleanConfig('rest',{}),{seconds:15});assert.deepEqual(M.cleanConfig('countdown',{seconds:-4,restSeconds:15,bothSides:true}),{seconds:60,restSeconds:15,bothSides:true});
 assert.deepEqual(M.cleanPomodoro({focus:50,short:0,rounds:99}),{focus:50,short:5,long:15,rounds:12});
});
test('sides and repetitions are recorded apart; the last rest is dropped',()=>{
 const steps=E.expandSteps([step('countdown','Pigeon',{seconds:60,bothSides:true,reps:2,restSeconds:15})]);
 assert.deepEqual(steps.map(s=>[s.type,s.side??null,s.set??null]),[['countdown','left',1],['rest',null,null],['countdown','right',1],['rest',null,null],['countdown','left',2],['rest',null,null],['countdown','right',2]]);
 assert.equal(new Set(steps.map(s=>s.key)).size,7);
});
test('elapsed time comes from instants, never ticks; pause and waiting never count',()=>{
 let r=E.startRoutine(routine([step('stopwatch','Flow'),step('check','Water')]),b);
 assert.equal(E.isRunning(r),false,'nothing starts by itself');
 r=play(r,[10,'start'],[70,'pause']);assert.equal(E.elapsed(r,r.steps[0],sec(5000)),60);assert.ok(E.isPaused(r));
 r=play(r,[170,'resume']);assert.equal(E.elapsed(r,r.steps[0],sec(200)),90);assert.equal(E.pausedSeconds(r,sec(200)),100);
 const saved=JSON.parse(JSON.stringify(r));assert.equal(E.elapsed(E.parseRun(saved),saved.steps[0],sec(230)),120,'a reload loses nothing');
 r=play(r,[230,'complete'],[235,'complete']);const rs=E.results(r,sec(900));
 assert.deepEqual(rs.map(x=>[x.status,x.seconds]),[['done',120],['done',0]]);assert.equal(r.endedAt,sec(235));assert.ok(E.isComplete(rs));assert.equal(E.progress(r),1);
});
test('a countdown left alone stops at its target and starts nothing else',()=>{
 let r=E.startRoutine(routine([step('countdown','Hold',{seconds:45}),step('countdown','Splits',{seconds:60})],{autoAdvance:true}),b);
 r=play(r,[0,'start']);assert.equal(E.isDue(r,sec(44)),false);assert.equal(E.isDue(r,sec(7200)),true);assert.equal(E.elapsed(r,r.steps[0],sec(7200)),45);assert.equal(r.index,0);assert.equal(E.overdue(r,sec(60)),15);
 r=play(r,[7200,'complete']);assert.equal(r.index,1);assert.equal(E.isRunning(r),false,'the next hold waits');
 assert.equal(r.tracks[r.steps[0].key].segments[0].e,sec(45),'closed when it finished, not when noticed');
 assert.equal(E.activeSeconds(E.results(r,sec(9000))),45);
});
test('+1 min, restart, skip and back never count time twice',()=>{
 let r=E.startRoutine(routine([step('countdown','A',{seconds:60}),step('countdown','B',{seconds:30})]),b);
 r=play(r,[0,'start'],[100,'extend',{seconds:60}]);assert.equal(E.elapsed(r,r.steps[0],sec(130)),90,'60 counted, then 30 more: the 40s wait does not');
 r=play(r,[130,'restart']);assert.equal(E.elapsed(r,r.steps[0],sec(140)),10);
 r=play(r,[140,'complete'],[145,'start'],[155,'skip']);
 const rs=E.results(r,sec(200));assert.deepEqual(rs.map(x=>[x.status,x.seconds]),[['done',10],['skipped',10]]);assert.equal(E.isComplete(rs),false);
 r=play(r,[300,'reopen'],[301,'previous']);assert.equal(r.index,0);assert.equal(E.results(r,sec(302))[0].status,'done','looking back keeps it done');
 r=play(r,[305,'restart'],[309,'complete']);assert.equal(E.results(r,sec(400))[0].seconds,4);
});
test('ending early keeps what happened and completes nothing else',()=>{
 let r=E.startRoutine(routine([step('check','One'),step('countdown','Two',{seconds:60}),step('check','Three')]),b);
 r=play(r,[1,'complete'],[2,'start'],[22,'end']);const rs=E.results(r,sec(500));
 assert.deepEqual(rs.map(x=>[x.status,x.seconds]),[['done',0],['partial',20],['todo',0]]);assert.equal(E.isComplete(rs),false);assert.equal(E.act(r,{type:'complete'},sec(600)),r,'an ended session is closed');
 assert.ok(E.isEmptyRun(E.act(E.startRoutine(routine([step('check','One')]),b),{type:'end'},sec(3)),sec(3)));
});
test('notes and rests never hold a session back; optional steps do not either',()=>{
 let r=E.startRoutine(routine([step('note','Roll out the mat'),step('check','Main'),step('check','Extra',{optional:true})]),b);
 r=play(r,[1,'complete'],[2,'complete'],[3,'skip']);assert.ok(E.isComplete(E.results(r,sec(4))));
});
test('rest starts itself, and is never practice',()=>{
 let r=E.startRoutine(routine([step('countdown','Hold',{seconds:30,restSeconds:15,reps:2})]),b);
 r=play(r,[0,'start'],[30,'complete']);assert.equal(r.steps[r.index].type,'rest');assert.ok(E.isRunning(r));
 r=play(r,[45,'complete']);assert.equal(E.isRunning(r),false,'a hold never begins unannounced');r=play(r,[50,'start'],[80,'complete']);
 const rs=E.results(r,sec(90));assert.equal(E.activeSeconds(rs),60);assert.equal(E.restSeconds(rs),15);assert.ok(E.isComplete(rs));
});
test('Pomodoro keeps focus apart from breaks, and finished rounds survive an early end',()=>{
 const p={focus:25,short:5,long:15,rounds:3};let r=E.startTimer({name:'Study',mode:'pomodoro',pomodoro:p},b);
 assert.deepEqual(r.steps.map(s=>s.phase),['focus','break','focus','break','focus','break']);assert.equal(r.steps.at(-1).target,900);assert.ok(E.isRunning(r));
 r=play(r,[1500,'complete'],[1800,'complete'],[1810,'start'],[3310,'complete'],[3400,'end']);
 const rs=E.results(r,sec(4000));assert.equal(E.activeSeconds(rs),3000);assert.equal(E.restSeconds(rs),390);assert.equal(E.isComplete(rs),false);assert.deepEqual(rs.map(x=>x.status),['done','done','done','partial','todo','todo']);
 let whole=E.startTimer({name:'Study',mode:'pomodoro',pomodoro:{...p,rounds:1}},b);whole=play(whole,[1500,'complete'],[1501,'skip']);assert.ok(E.isComplete(E.results(whole,sec(2000))),'skipping a break is fine');
});
test('an overnight stopwatch is asked about and can be trimmed',()=>{
 let r=E.startTimer({name:'Knitting',mode:'stopwatch'},b);assert.equal(E.longStretch(r,sec(3*3600)),null);
 const long=E.longStretch(r,sec(9*3600));assert.equal(long.seconds,9*3600);
 assert.equal(E.longStretch(E.act(r,{type:'keep'},sec(9*3600)),sec(9*3600)),null);
 const t=E.act(r,{type:'trim',seconds:1800},sec(9*3600));assert.equal(E.elapsed(t,t.steps[0],sec(10*3600)),1800);assert.equal(E.longStretch(t,sec(10*3600)),null);
 const over=E.act(r,{type:'end'},sec(9*3600));assert.equal(E.elapsed(E.act(over,{type:'trim',seconds:1800},sec(9.5*3600)),over.steps[0],sec(10*3600)),1800,'and after ending');const c=E.startTimer({name:'Read',mode:'countdown',seconds:1800},b);assert.equal(E.longStretch(c,sec(9*3600)),null,'a countdown cannot run away');
});
test('twenty steps, one step and malformed saves',()=>{
 let r=E.startRoutine(routine(Array.from({length:20},(_,i)=>step('check','Step '+i))),b);for(let i=0;i<20;i++)r=E.act(r,{type:'complete'},sec(i));assert.ok(r.endedAt&&E.isComplete(E.results(r,sec(99))));
 r=E.act(E.startRoutine(routine([step('check','Only')]),b),{type:'complete'},sec(1));assert.ok(r.endedAt);
 for(const bad of [null,{},{...r,v:2},{...r,steps:[]},{...r,index:9},{...r,tracks:{x:{segments:[{s:'a',e:null}],extra:0}}}])assert.equal(E.parseRun(bad),null);
});
test('the clock counts sleep, and never runs backwards',()=>{
 let w=1e6,m=0;const now=C.createClock(()=>w,()=>m);m+=1000;w+=1000;assert.equal(now(),1e6+1000);
 m+=100;w-=3600e3;assert.equal(now(),1e6+1100,'wall clock moved back: ignored');
 w=1e6+9000e3;m+=10;assert.equal(now(),w,'the device slept: the gap counts');m+=500;w+=500;assert.equal(now(),1e6+9000.5e3);
 const seen=[];for(let i=0;i<50;i++){w+=i%2?-4000:5000;m+=50;seen.push(now());}assert.deepEqual(seen,[...seen].sort((x,y)=>x-y));
});
const session=(o={})=>({id:crypto.randomUUID(),routineId:'k',name:'Knitting',emoji:'🧶',paint:null,mode:'stopwatch',date:'2026-11-30',timeZone:'UTC',startedAt:'2026-11-30T10:00:00Z',endedAt:'2026-11-30T11:00:00Z',pausedSeconds:0,status:'complete',results:[{key:'main',stepId:null,name:'Knitting',type:'stopwatch',required:true,seconds:1800,status:'done'}],links:[],notes:null,...o});
const secs=n=>[{key:'main',stepId:null,name:'x',type:'stopwatch',required:true,seconds:n,status:'done'}];
test('activity totals roll up by activity, whatever the lengths; weeks compare day by day',()=>{
 const ss=[session(),session({results:secs(900)}),session({date:'2026-11-25',results:secs(600)}),session({routineId:null,name:'Puzzle',results:secs(300)}),session({routineId:null,name:'puzzle ',results:secs(300)})];
 assert.deepEqual(S.shares(ss).map(x=>[x.key,x.seconds,x.sessions]),[['k',3300,3],['name:puzzle',600,2]]);
 const w=S.weekSummary(ss,'2026-12-02');assert.deepEqual([w.seconds,w.before,w.sessions,w.sessionsBefore,w.activeDays],[3300,600,4,1,1]);assert.equal(w.days[2].before,600);assert.equal(w.beforeByNow,600);assert.equal(S.weekSummary(ss,'2026-12-01').beforeByNow,0,'Tuesday is compared with Tuesday');
 assert.equal(S.weeklyTotals(ss,'2026-12-02',2)[0].seconds,600);assert.equal(S.rangeOf(ss,'2026-12-02','last').length,1);
 const rest=session({results:[...secs(60),{key:'r',stepId:null,name:'Rest',type:'rest',required:false,seconds:500,status:'done'}]});assert.equal(S.practised(rest),60);
});
test('hold history keeps sides apart and reads each session’s own snapshot',()=>{
 const h=(side,seconds,target)=>({key:'p'+side,stepId:'p',name:'Pigeon',type:'countdown',side,target,required:true,seconds,status:'done'});
 const [x]=S.holds([session({mode:'sequence',startedAt:'2026-11-20T10:00:00Z',date:'2026-11-20',results:[h('left',40,45),h('right',45,45)]}),session({mode:'sequence',results:[h('left',60,60),h('right',58,60),{...h('left',99,60),status:'skipped'}]})]);
 assert.deepEqual(x.points.map(p=>[p.left,p.right,p.target]),[[40,45,45],[60,58,60]]);assert.equal(x.best,60);
});
const ritual=(id,type,extra={})=>({id,name:id,groupId:'g',type,goal:1,unit:'min',recurrence:{kind:'daily'},startDate:'2026-01-01',createdAt:'',status:'active',...extra});
test('Rituals are marked once per session, only when earned, and undone exactly',()=>{
 const rs=[ritual('skin','checkbox'),ritual('read','duration',{goal:20}),ritual('gym','weekly-target',{goal:3}),ritual('water','checkbox',{connection:{metric:'water',since:'2026-01-01'}}),ritual('old','checkbox',{status:'archived'})];
 const res=(id,status,seconds=0)=>({key:id,stepId:id,name:id,type:seconds?'countdown':'check',required:true,seconds,status,ritual:{id,name:id}}),base={mode:'sequence',status:'complete'};
 const plan=S.planMarks({...base,results:[res('skin','done'),{...res('skin','done'),key:'b'},res('read','done',1260),res('water','done'),res('old','done'),res('gym','skipped')]},[{kind:'ritual',id:'skin',name:'skin'}],rs);
 assert.deepEqual(plan.map(m=>[m.id,m.effect,m.amount]),[['skin','check',1],['read','minutes',21]]);
 assert.deepEqual(S.planMarks({...base,status:'partial',results:[res('skin','skipped')]},[{kind:'ritual',id:'gym',name:'gym'}],rs),[],'an unfinished routine marks nothing');
 assert.equal(S.planMarks({mode:'stopwatch',status:'partial',results:secs(60)},[{kind:'ritual',id:'gym',name:'gym'}],rs)[0].effect,'count');
 const st=e=>({groups:[],rituals:rs,entries:e,celebratedMilestones:[]}),e=(id,value,o={})=>({id,ritualId:id,date:'2026-11-30',value,updatedAt:'',...o}),D='2026-11-30',[skin,read]=plan;
 assert.deepEqual(S.addMark(skin,D,st([])),{value:1});assert.equal(S.addMark(skin,D,st([e('skin',1)])),'already');assert.equal(S.addMark(skin,'2025-01-01',st([])),'unavailable');
 assert.deepEqual(S.addMark(read,D,st([e('read',10)])),{value:31});
 assert.deepEqual(S.removeMark({...read,state:'applied'},D,st([e('read',31)])),{value:10});assert.deepEqual(S.removeMark({...read,state:'applied'},D,st([e('read',21)])),{value:null});
 assert.equal(S.removeMark({...skin,state:'already'},D,st([e('skin',1)])),undefined,'never takes back what it did not add');assert.equal(S.removeMark({...skin,state:'applied'},D,st([])),undefined);
});
test('editing a routine never reaches a running or saved session; an activity grows in place',()=>{
 const steps=[step('countdown','Hold',{seconds:45})],r=routine(steps),run=E.startRoutine(r,b);r.steps[0].config.seconds=60;r.steps[0].name='Changed';
 assert.deepEqual([run.steps[0].target,run.steps[0].name],[45,'Hold']);
 const knit=routine([],{id:'knit',kind:'activity',name:'Knitting',timer:{mode:'countdown',seconds:1800}}),seq=M.activityToSequence(knit);assert.deepEqual([seq.id,seq.kind,seq.steps[0].config.seconds],['knit','sequence',1800]);
 const copy=M.duplicateRoutine(seq,'now',3);assert.notEqual(copy.id,seq.id);assert.notEqual(copy.steps[0].id,seq.steps[0].id);copy.steps[0].config.seconds=1;assert.equal(seq.steps[0].config.seconds,1800);
});
