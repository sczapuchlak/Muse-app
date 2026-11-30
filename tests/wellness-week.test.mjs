import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.mjs';
const W=load('lib/wellness-week'),N=load('lib/nutrition-days'),{wellnessReducer,emptyWellness}=load('lib/wellness');
const types=[{id:'legs',name:'Legs',source:'custom',archived:false,category:'strength'},{id:'row',name:'Rowing',source:'custom',archived:false,category:'cardio'},{id:'stretch',name:'Stretching',source:'custom',archived:false,category:'mobility'},{id:'rest',name:'Rest day',source:'custom',archived:false}];
const base=()=>({...emptyWellness(),types,movementOutcomes:true});
const plan=(s,date,typeIds)=>wellnessReducer(s,{kind:'movement',types,quickIds:[],recentIds:[],day:{date,typeIds}});
const done=(s,date,typeId)=>wellnessReducer(s,{kind:'movement/status',date,typeId,status:'completed',id:crypto.randomUUID()});
const week=['2026-11-23','2026-11-24','2026-11-25','2026-11-26','2026-11-27','2026-11-28','2026-11-29'];

test('several workouts share a day and complete independently',()=>{
 let s=plan(base(),week[0],['legs','row','stretch']);s=done(s,week[0],'legs');
 const rows=W.workoutsOn(s,week[0]);
 assert.deepEqual(rows.map(r=>[r.name,r.status]),[['Legs','completed'],['Rowing','planned'],['Stretching','planned']]);
 s=wellnessReducer(s,{kind:'movement/status',date:week[0],typeId:'legs',status:'planned',id:'x'});
 assert.ok(W.workoutsOn(s,week[0]).every(r=>r.status==='planned'));assert.equal(s.activities.length,0,'unchecking leaves no duplicate record');
});
test('planned, completed, unplanned and rest are counted apart',()=>{
 let s=plan(plan(plan(base(),week[0],['legs','row']),week[1],['stretch']),week[2],['rest']);
 s=wellnessReducer(s,{kind:'movement/status',date:week[2],typeId:'rest',status:'rest',id:'x'});
 s=done(s,week[0],'legs');s=wellnessReducer(s,{kind:'movement/complete',date:week[3],typeId:'row',complete:true,id:'y'});
 const w=W.weekSummary(s,week);
 assert.deepEqual([w.planned,w.plannedDone,w.extra,w.completed,w.restDays],[3,1,1,2,1]);
 assert.equal(w.byCategory.strength,1);assert.equal(w.byCategory.cardio,1);assert.equal(w.untimed,2,'no time recorded is not zero minutes');
 assert.ok(W.workoutsOn(s,week[2])[0].rest);
});
test('copying last week adds only what is missing and never copies completion',()=>{
 let s=plan(plan(base(),'2026-11-16',['legs','row']),'2026-11-17',['rest']);s=done(s,'2026-11-16','legs');s=plan(s,week[0],['legs']);
 assert.deepEqual(W.plansToCopy(s,week),[{date:week[0],typeIds:['row'],rest:[]},{date:week[1],typeIds:['rest'],rest:['rest']}]);
});
test('the streak counts weeks with a workout and an open week never breaks it',()=>{
 const a=d=>({date:d});
 assert.deepEqual(W.weekStreak([a('2026-11-10'),a('2026-11-18')],'2026-11-25'),{current:2,best:2});
 assert.deepEqual(W.weekStreak([a('2026-11-10'),a('2026-11-18'),a('2026-11-24')],'2026-11-25'),{current:3,best:3});
 assert.deepEqual(W.weekStreak([a('2026-11-02'),a('2026-11-10')],'2026-11-25'),{current:0,best:2});
 assert.deepEqual(W.weekStreak([],'2026-11-25'),{current:0,best:0});
 const grid=W.consistency([a('2026-11-24')],'2026-11-25',2);assert.equal(grid.length,2);assert.equal(grid[1][1].count,1);assert.equal(grid[1][6].count,null,'future days are not zero');
});
test('nutrition entries keep unknown apart from zero',()=>{
 assert.deepEqual(N.parseNutrient('','protein'),{ok:true,value:null});assert.deepEqual(N.parseNutrient('0','protein'),{ok:true,value:0});
 assert.deepEqual(N.parseNutrient('1,950','calories'),{ok:true,value:1950});assert.deepEqual(N.parseNutrient('62.25','fat'),{ok:true,value:62.3});
 assert.equal(N.parseNutrient('-4','carbs').ok,false);assert.equal(N.parseNutrient('90000','calories').ok,false);
});
