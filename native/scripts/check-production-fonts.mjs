import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const b=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:390,height:844}});
const manifest=JSON.parse(readFileSync(new URL('../assets/fonts/production-fonts.json',import.meta.url),'utf8'));
const faces=manifest.roles.filter(r=>r.sourceFamily==='Fraunces');
let css='',body='';for(const [i,r] of faces.entries()){
 const source=readFileSync(new URL('../../.next/static/media/'+r.sources.find(x=>x.file.includes('.p.')).file,import.meta.url)).toString('base64');
 const native=readFileSync(new URL('../assets/fonts/'+r.family+'.ttf',import.meta.url)).toString('base64');
 css+=`@font-face{font-family:source${i};src:url(data:font/woff2;base64,${source});font-weight:100 900;font-style:${r.style==='Italic'?'italic':'normal'}}@font-face{font-family:native${i};src:url(data:font/ttf;base64,${native})}`;
 const text=i===0?'Wellness ✦ Money':'Your goals · Bookshelf 0123456789';
 body+=`<section><small>${r.family}</small><div id="s${i}" style="font-family:source${i};font-weight:${r.weight};font-style:${r.style==='Italic'?'italic':'normal'};font-variation-settings:'SOFT' 100,'WONK' 0,'opsz' ${r.opsz};font-size:${r.opsz}px">${text}</div><div id="n${i}" style="font-family:native${i};font-size:${r.opsz}px">${text}</div></section>`;
}
await p.setContent(`<style>${css}body{margin:12px;background:#fffaf1;color:#1d2724}section{margin-bottom:14px}small{font:10px sans-serif;color:#555}section>div{width:max-content;line-height:1.3}</style>${body}`);await p.evaluate(()=>document.fonts.ready);
const widths=[];for(let i=0;i<faces.length;i++){const a=await p.locator('#s'+i).boundingBox(),n=await p.locator('#n'+i).boundingBox();widths.push({family:faces[i].family,source:a.width,native:n.width});assert.ok(Math.abs(a.width-n.width)<.1,JSON.stringify(widths.at(-1)));}
await p.screenshot({path:'/tmp/muse-production-font-pairs.png',fullPage:true});console.log(JSON.stringify({passed:faces.length,widths}));await b.close();
