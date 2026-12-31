import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),names=s=>[...s.matchAll(/data-theme="([\w-]+)"/g)].map(m=>m[1]).sort();
test('every light theme gets the light container and the daytime year banner, without a style query',()=>{
 const light=[...read('app/themes.css').matchAll(/:root\[data-theme="([\w-]+)"\][^{]*\{([^}]*)\}/g)].filter(m=>/--color-scheme:\s*light/.test(m[2])).map(m=>m[1]).sort();
 assert.ok(light.length>3);
 for(const [file,rule] of [['components/design/MuseCanvas.css',/:root:is\(([^)]*)\) \.muse-canvas\{--canvas-ground/],['components/envision/overview/Overview.css',/:root:is\(([^)]*)\)\{\s*\.muse-lifeyear-hero\{/]]){
  const css=read(file),m=css.match(rule);assert.ok(m,file);assert.deepEqual(names(m[1]),light,file);assert.doesNotMatch(css,/@container style\(/,file);}
});
