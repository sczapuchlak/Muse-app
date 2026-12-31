import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {load} from './helpers.mjs';
const {sectionWide}=load('lib/lists/starterBuild');
test('one container’s width is its own: it never follows, or changes, the others',()=>{
 const list={columns:2},s=(width)=>({id:'a',width});
 assert.equal(sectionWide(s('full'),list),true);assert.equal(sectionWide(s('half'),list),false);assert.equal(sectionWide(s(null),list),false);
 assert.equal(sectionWide(s(null),{columns:1}),true,'a space set to one column before keeps its look');assert.equal(sectionWide(s('half'),{columns:1}),false,'and any one container can still go side by side');
});
test('sections never share a style name: opening Books first can’t restyle Life Atlas or the Spaces library',()=>{
 const css=f=>new Set([...readFileSync(f,'utf8').replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/\.(muse-(?:lifeyear|spacelib|atlas|lib)-[\w-]+)/g)].map(m=>m[1]));
 const mine=[...css('components/envision/overview/Overview.css'),...css('components/envision/overview/Story.css'),...css('components/lists/SpaceShell.css'),...css('components/lists/Spaces.css')],books=new Set(['components/collections/Library.css','components/whimsy/Bookshelf.css','components/whimsy/atlas/AtlasV2.css'].flatMap(f=>[...css(f)]));
 assert.deepEqual(mine.filter(c=>books.has(c)),[]);
});
