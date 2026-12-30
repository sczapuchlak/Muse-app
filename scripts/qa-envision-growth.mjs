// Local check of Envision's My Vision / My Growth, the redirects from Planner, hidden Inner Compass and Level 10 Insights.
import {withSpaceQa} from './space-qa.mjs';
await withSpaceQa(async({sql,check,wait,send,evaluate,until,viewport,shoot,overflow,go,click,rows,ins,userId})=>{
 const tabs=()=>evaluate(()=>[...document.querySelectorAll('[aria-label="Envision views"] a')].map(a=>a.textContent.trim()));
 const search=()=>evaluate(()=>location.pathname+location.search);
 await go('/planner?view=intentions&period=week&date=2026-12-21','location.pathname==="/envision"&&!!document.querySelector(".muse-intentions-start")','old Intentions link');
 check(await search()==='/envision?view=intentions&period=week&date=2026-12-21','an old Intentions link opens in Envision with its period and date');
 check(JSON.stringify(await tabs())===JSON.stringify(['Life Atlas','Visions','Bucket List','Intentions','Reflections']),'My Vision and My Growth hold the five tabs; Inner Compass is hidden');
 check(await evaluate(()=>/week/i.test(document.querySelector('.muse-intentions-start-art small').textContent)&&document.querySelector('[aria-label="Intention period"] [aria-pressed=true]').textContent==='Week'),'it opens the week asked for');
 await click('.muse-intentions-start .button-primary');await until(()=>!!document.querySelector('.muse-intentions [role=status]')&&/Saved/.test(document.querySelector('.muse-intentions').textContent),'intentions saved');
 check((await rows('intention_pages'))[0].period_start==='2026-12-21','writing there saves to the same record');await shoot('envision-intentions');
 await click('.muse-reflections-nav button','Next week');await wait(500);check(/view=intentions&date=\d{4}-/.test(await search()),'moving by a week stays in Envision');
 await click('.muse-intentions-pair a');await until(()=>/view=reflections/.test(location.search)&&!!document.querySelector('.muse-reflections-picker'),'pairing');check(true,'its Reflection opens beside it');
 await click('.muse-reflections-layout');await until(()=>/Saved/.test(document.querySelector('.muse-reflections').textContent),'reflection saved');check((await rows('reflection_reviews')).length===1,'a reflection starts and saves');await shoot('envision-reflections');
 await go('/planner?view=reflections&period=month','location.pathname==="/envision"&&!!document.querySelector(".muse-reflections-toolbar")','old Reflections link');check(/view=reflections&period=month/.test(await search()),'an old Reflections link opens in Envision');
 await go('/planner','!!document.querySelector(".muse-planner-layout")','planner');check(await evaluate(()=>!document.querySelector('[aria-label="Planner views"]')),'Planner opens straight to tasks, with nothing to switch between');await shoot('planner');
 await go('/planner?view=agenda','!!document.querySelector("[aria-label=\\"Planner views\\"]")','agenda');check(true,'Agenda’s link still opens');
 await go('/envision?view=inner-compass','/Inner Compass/.test(document.querySelector("[aria-label=\\"Envision views\\"]")?.textContent??"")','compass');check(true,'Inner Compass still opens from its address');
 // Level 10: no ratings, then a year of them
 await go('/envision','!!document.querySelector(".muse-life-atlas:not(:has(.muse-lifeatlas-loading))")','atlas');await wait(700);
 const areas=await rows('life_areas');check(areas.length===10,'the ten Life Areas are the shared ones');
 if(await evaluate(()=>!!document.querySelector('.muse-lifeatlas-welcome')))await click('.muse-lifeatlas-welcome-actions button:last-of-type');
 await until(()=>!!document.querySelector('.muse-l10-pill'),'pill');check(await evaluate(()=>/Rate your areas/.test(document.querySelector('.muse-l10-pill').textContent)&&/view=reflections/.test(document.querySelector('.muse-l10-pill').href)),'with no ratings the pill invites the first one');
 const year=new Date().getUTCFullYear(),sorted=areas.sort((a,b)=>a.position-b.position),values=[];let w=new Date(Date.UTC(year,0,1));while(w.getUTCDay()!==1)w=new Date(+w+864e5);
 for(let k=0;+w<Date.now()&&k<52;k++,w=new Date(+w+7*864e5)){if(k%9===7)continue;const s=w.toISOString().slice(0,10),e=new Date(+w+6*864e5).toISOString().slice(0,10);sorted.slice(0,9).forEach((a,i)=>values.push(`('${userId}','${a.id}','week','${s}','${e}',${Math.max(1,Math.min(10,Math.round(5.5+k/20+2.2*Math.sin(k/6+i)+((k*7+i*3)%3-1))))},'${k===3&&i===0?'Started swimming again.':k===20&&i===1?'New role, new energy.':''}')`));}
 sql(`insert into public.life_ratings (user_id,area_id,period,period_start,period_end,rating,note) values ${values.join(',')},('${userId}','${sorted[0].id}','month','${year}-01-01','${year}-01-31',8,'')`);
 for(const theme of ['nightbloom','disco-damage']){await evaluate(t=>localStorage.setItem('muse.theme',t),theme);
  await go('/envision','!!document.querySelector("button.muse-l10-pill")',`atlas ${theme}`);await wait(600);await shoot(`atlas-${theme}`);
  await click('button.muse-l10-pill');await until(()=>!!document.querySelector('#muse-level10 .muse-l10-lead'),'modal');await wait(400);await shoot(`level10-${theme}`);}
 check(await evaluate(()=>document.querySelectorAll('.muse-l10-quiet').length>=9&&document.querySelectorAll('.muse-l10-areas li').length===10&&document.querySelectorAll('.muse-l10-months li').length===12),'a line per area, twelve months and every Life Area');
 await click('.muse-l10-areas button');await until(()=>/Started swimming/.test(document.querySelector('.muse-l10-notes')?.textContent??'')&&!/New role/.test(document.querySelector('.muse-l10-notes').textContent),'area notes');check(true,'choosing an area follows its line and notes');
 await evaluate(()=>document.querySelector('.muse-l10-canvas').focus());await send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowLeft',code:'ArrowLeft'});await until(()=>!!document.querySelector('.muse-l10-tip'),'tip');check(true,'the arrow keys read each week');await shoot('level10-area');check(await evaluate(()=>{const c=document.querySelector('.muse-l10-canvas').getBoundingClientRect(),v=document.querySelector('.muse-l10-canvas svg').getBoundingClientRect();return Math.abs(c.height-190)<3&&Math.abs(v.height-c.height)<2;}),'the chart stays in its box');
 await evaluate(()=>document.querySelector('#muse-level10').scrollTo(0,9999));await evaluate(()=>[...document.querySelectorAll('#muse-level10 *')].forEach(e=>{if(e.scrollHeight>e.clientHeight+40)e.scrollTop=9999;}));await shoot('level10-lower');
 await viewport(390,844,true);await go('/envision','!!document.querySelector("button.muse-l10-pill")','phone');await wait(700);check(!(await overflow()),'phone has no sideways scroll');await shoot('envision-phone');check(await evaluate(()=>{const r=[...document.querySelectorAll('[aria-label="Envision views"] a')].map(a=>a.getBoundingClientRect());return r.every((x,i)=>!i||x.left>=r[i-1].right);}),'phone tabs never overlap');
 await click('button.muse-l10-pill');await until(()=>!!document.querySelector('#muse-level10'),'phone modal');await wait(400);await shoot('level10-phone');check(await evaluate(()=>{const m=document.querySelector('#muse-level10');return m.scrollWidth<=m.clientWidth+1;}),'the phone modal fits');
});
