import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.mjs';
const connections=load('lib/ritual-connections'),rules=load('lib/ritual-connection-rules'),catalog=load('lib/health/catalog'),rituals=load('lib/rituals');
const group={id:'grp',name:'Body',accent:'primary'};
const ritual=(over)=>({id:'r1',name:'Steps',groupId:'grp',type:'checkbox',goal:1,unit:'check-in',recurrence:{kind:'daily'},startDate:'2026-12-01',createdAt:'2026-12-01T00:00:00Z',...over});
const health=(days)=>({timeZone:'UTC',health:{days}});

test('Apple Health: a check-off ritual is done on days Health meets the goal; no data stays unknown',()=>{
 const r=ritual({connection:{metric:'health',typeId:'steps',threshold:10000,since:'2026-12-01'}});
 const state={groups:[group],rituals:[r],entries:[],celebratedMilestones:[],connectionsEnabled:true};
 const view=connections.withConnections(state,health([{date:'2026-12-02',metric:'steps',value:12034},{date:'2026-12-03',metric:'steps',value:4000},{date:'2026-12-02',metric:'protein',value:90}]),'2026-12-05');
 assert.equal(rituals.ritualCell(view.state,r,'2026-12-02','2026-12-05').status,'complete');
 assert.notEqual(rituals.ritualCell(view.state,r,'2026-12-03','2026-12-05').status,'complete','under the goal is not done');
 assert.equal(rituals.ritualCell(view.state,r,'2026-12-04','2026-12-05').status,'unknown','no Health data is never a miss');
});
test('Apple Health: the higher of your own entry and Health wins for a day',()=>{
 const r=ritual({type:'duration',goal:20,unit:'min',connection:{metric:'health',typeId:'workout:walking',since:'2026-12-01'}});
 const state={groups:[group],rituals:[r],entries:[{id:'m',ritualId:'r1',date:'2026-12-02',value:5,updatedAt:'x'},{id:'n',ritualId:'r1',date:'2026-12-04',value:50,updatedAt:'x'}],celebratedMilestones:[],connectionsEnabled:true};
 const view=connections.withConnections(state,health([{date:'2026-12-02',metric:'workout:walking',value:35},{date:'2026-12-03',metric:'workout:walking',value:25},{date:'2026-12-04',metric:'workout:walking',value:30}]),'2026-12-05');
 assert.equal(view.state.entries.find(e=>e.date==='2026-12-02').value,35,'Health is higher: Health');
 assert.equal(view.state.entries.find(e=>e.date==='2026-12-04').value,50,'yours is higher: yours');
 assert.equal(view.state.entries.find(e=>e.date==='2026-12-03').value,25);
});
test('Apple Health: types must fit the ritual type, and the web never offers Health',()=>{
 const ok=(type,typeId)=>rules.validConnection({type},{metric:'health',typeId,since:'2026-12-01'});
 assert.ok(ok('duration','mindful'));assert.ok(ok('weekly-target','workouts:strength'));assert.ok(ok('checkbox','protein'));
 assert.ok(!ok('duration','steps'),'steps are not minutes');assert.ok(!ok('weekly-target','workout:walking'),'minutes are not sessions');assert.ok(!ok('checkbox','nonsense'));
 assert.ok(!rules.compatibleMetrics('checkbox').includes('health'));
 assert.ok(rules.compatibleMetrics('checkbox',{health:true}).includes('health'));
 assert.equal(connections.connectionLabel({metric:'health',typeId:'workouts:flexibility'}),'Stretching sessions · Apple Health');
 assert.equal(connections.connectionUnit({metric:'health',typeId:'protein'}),'g');
});
test('Apple Health keys fit the database check',()=>{
 for(const t of catalog.healthTypes){assert.match(t.key,/^[a-z][a-zA-Z0-9:._-]{0,63}$/);assert.match(t.unit,/^[a-zA-Z%/]{1,12}$/);}
 assert.equal(new Set(catalog.healthTypes.map(t=>t.key)).size,catalog.healthTypes.length);
});

test('Muse Web reads Apple Health totals for connected rituals instead of crashing on them', () => {
 const src = readFileSync(new URL('../components/rituals/ConnectedRituals.tsx', import.meta.url), 'utf8');
 assert.match(src, /from\('health_daily_metrics'\)\.select\('local_date,metric,value'\)/);
 assert.match(src, /\.range\(from,from\+999\)/, 'pages past the 1000-row limit');
 assert.match(src, /journal,health\}/, 'Health is a progress source');
});
