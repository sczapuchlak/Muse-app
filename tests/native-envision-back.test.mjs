import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {load} from './helpers.mjs';
const T=load('native/src/features/envision/trail');
const views=t=>t.map(p=>p.view);

test('Envision Back: a link remembers where it came from, Level 10 Insights included',()=>{
 const t=T.remember([],{view:'aspirations',insights:2026},'reflections');assert.deepEqual(t,[{view:'aspirations',insights:2026}]);assert.equal(T.placeName(t[0]),'Level 10 Insights');
 assert.deepEqual(views(T.remember(t,{view:'reflections'},'intentions')),['aspirations','reflections']);
});
test('Envision Back: going to and fro never builds a long way back, and staying put adds nothing',()=>{
 let t=T.remember([],{view:'aspirations'},'reflections');t=T.remember(t,{view:'reflections'},'aspirations');assert.deepEqual(views(t),['reflections']);t=T.remember(t,{view:'aspirations'},'reflections');assert.deepEqual(views(t),['aspirations']);
 assert.equal(T.remember(t,{view:'reflections'},'reflections'),t);
});
test('Envision links: view, period and date are read; no view is Life Atlas; other pages are left alone',()=>{
 assert.deepEqual(T.parseEnvisionHref('/envision?view=reflections&period=week&date=2026-12-28'),{view:'reflections',params:{view:'reflections',period:'week',date:'2026-12-28'}});
 assert.equal(T.parseEnvisionHref('/envision').view,'aspirations');assert.equal(T.parseEnvisionHref('/books?tab=atlas'),null);
});
test('A Space page never gathers loose cards into an Unsorted section',()=>{assert.doesNotMatch(readFileSync('native/src/features/mindspace/SpaceDetail.tsx','utf8').replace(/\/\/.*$/gm,''),/Unsorted/);});
