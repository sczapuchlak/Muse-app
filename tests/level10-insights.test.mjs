import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {load} from './helpers.mjs';
const L=load('lib/reflections/level10');
const r=(areaId,start,rating,x={})=>({areaId,period:'week',start,rating,note:'',...x});

test('Level 10: averages use only what was rated, and gaps stay gaps',()=>{
 const y=L.level10Year([r('a','2027-01-04',6),r('b','2027-01-04',8),r('a','2027-01-11',9),r('a','2027-03-01',4,{note:' tired '}),r('gone','2027-03-01',10)],['a','b','c'],2027);
 assert.deepEqual(y.weeks.map(w=>[w.start,w.value,w.count]),[['2027-01-04',7,2],['2027-01-11',9,1],['2027-03-01',7,2]]);
 assert.deepEqual(y.months.slice(0,3).map(m=>[m.average,m.weeks]),[[8,2],[null,0],[7,1]]);
 assert.deepEqual(y.latest,{period:'week',start:'2027-03-01',average:7,change:-2});assert.equal(y.average,7.7);assert.equal(y.change,0);
 assert.deepEqual(y.areas.map(a=>[a.id,a.latest,a.average,a.change]),[['a',4,6.3,-2],['b',8,8,null],['c',null,null,null],['gone',10,10,null]]);
 assert.deepEqual(y.notes.map(n=>n.note),['tired']);
});
test('Level 10: a week belongs to the year and month that hold most of it',()=>{
 const rows=[r('a','2026-12-28',5),r('a','2025-12-29',3)];
 assert.equal(L.weekHome('2026-12-28'),'2026-12-31');assert.deepEqual(L.level10Year(rows,['a'],2026).weeks.map(w=>w.start),['2025-12-29','2026-12-28']);assert.equal(L.level10Year(rows,['a'],2027).latest,null);
});
test('Level 10: month and year ratings stand on their own, and lead only when there are no weekly ones',()=>{
 const m=r('a','2027-02-01',8,{period:'month'}),w=r('a','2027-02-08',4);
 const both=L.level10Year([m,w],['a'],2027);assert.equal(both.months[1].average,4);assert.equal(both.months[1].own,8);assert.equal(both.latest.period,'week');
 const only=L.level10Year([m],['a'],2027);assert.deepEqual([only.latest.period,only.latest.average,only.areas[0].latest],['month',8,8]);assert.equal(only.weeks.length,0);
 assert.equal(L.level10Year([],['a'],2027).latest,null);
});
test('Nothing in the app links to Intentions or Reflections at their old Planner address, and old links redirect',()=>{
 const files=d=>readdirSync(d).flatMap(f=>{const p=join(d,f);return statSync(p).isDirectory()?files(p):/\.tsx?$/.test(p)?[p]:[];});
 for(const f of ['app','components','lib'].flatMap(files))assert.doesNotMatch(readFileSync(f,'utf8'),/planner\?[^"'`\s]*view=(intentions|reflections)/,f);
 const config=readFileSync('next.config.ts','utf8');for(const v of ['intentions','reflections'])assert.match(config,new RegExp(`source: "/planner", has: \\[\\{ type: "query", key: "view", value: "${v}" \\}\\], destination: "/envision"`));
});
test('Level 10: quarters, year to date and history come from the same saved ratings',()=>{
 const rows=[r('a','2027-01-04',4),r('b','2027-01-04',6),r('a','2027-03-29',8,{note:' busy '}),r('a','2027-05-03',10),r('a','2027-03-01',7,{period:'month'}),r('a','2026-12-28',2)];
 const y=L.level10Year(rows,['a','b'],2027),all=L.overallPoints(y,rows,2027),s=L.spansOf(all,'week');
 assert.deepEqual(all.map(p=>p.value),[5,8,10]);
 // The week of Mar 29 has most of its days in April: second quarter.
 assert.deepEqual(s.quarters.map(q=>[q.average,q.count,q.change]),[[5,1,null],[9,2,4],[null,0,null],[null,0,null]]);
 assert.deepEqual([s.months[0],s.months[2],s.months[3],s.months[4]],[5,null,8,10]);assert.deepEqual(s.running.map(p=>p.value),[5,6.5,7.7]);assert.equal(s.running.at(-1).value,y.average);
 assert.deepEqual(L.spansOf(y.areas[1].points,'week').quarters[0],{average:6,count:1,change:null});
 const h=L.level10History(rows,2027);assert.deepEqual(h.map(e=>[e.period,e.start,e.average,e.ratings.length]),[['week','2027-05-03',10,1],['week','2027-03-29',8,1],['month','2027-03-01',7,1],['week','2027-01-04',5,2]]);assert.equal(h[1].ratings[0].note,'busy');
 const monthly=[r('a','2027-02-01',6,{period:'month'}),r('a','2027-04-01',9,{period:'month'})],m=L.level10Year(monthly,['a'],2027),mp=L.overallPoints(m,monthly,2027);
 assert.deepEqual(mp.map(p=>[p.start,p.value]),[['2027-02-01',6],['2027-04-01',9]]);assert.deepEqual(L.spansOf(mp,'month').quarters.slice(0,2).map(q=>q.average),[6,9]);
 assert.deepEqual(L.spansOf([],'week').running,[]);
});
