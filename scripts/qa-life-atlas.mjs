// Local check of Life Atlas: Overview, Your Story, and the Intentions and Reflections pages over week, month, quarter and year.
import {withSpaceQa} from './space-qa.mjs';
import {load} from '../tests/helpers.mjs';
const P=load('lib/intentions/periods'),I=load('lib/intentions/model'),R=load('lib/reflections/model');
// PART=reflections|intentions|year|phones runs one part, so they can run side by side; none runs them all.
const part=process.env.PART,on=p=>!part||part===p;
await withSpaceQa(async({sql,check,wait,evaluate,until,viewport,shoot,overflow,go,click,rows,ins,setValue,userId})=>{
 const uid=()=>crypto.randomUUID(),today=new Date().toISOString().slice(0,10),year=+today.slice(0,4),j=v=>`'${JSON.stringify(v).replace(/'/g,"''")}'::jsonb`,q=v=>`'${String(v).replace(/'/g,"''")}'`;
 const at=()=>evaluate(()=>location.pathname+location.search),text=sel=>evaluate(s=>document.querySelector(s)?.innerText??'',sel);
 const ready=()=>until(()=>Object.keys(document.querySelector('.muse-period-nav button')??{}).some(k=>k.startsWith('__reactProps')),'interactive');
 const live='!!document.querySelector(".muse-growth-hero button, .muse-growth-page")&&Object.keys(document.querySelector(".muse-period-nav button")).some(k=>k.startsWith("__reactProps"))';
 const cut=()=>evaluate(()=>{const w=document.documentElement.clientWidth;return [...document.querySelectorAll('.muse-atlas-card *,.muse-atlas-hero ul *,.muse-growth *')].filter(e=>e.offsetParent&&!e.closest('svg,[aria-hidden],.muse-growth-back')&&!/-webkit-box|flow-root/.test(getComputedStyle(e).display)&&(e.getBoundingClientRect().right>w-8||(e.children.length===0&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow!=='visible'&&!/INPUT|TEXTAREA/.test(e.tagName)))).map(e=>e.className+':'+e.textContent.slice(0,30)).slice(0,4).join(' | ');});
 // ---- a new account
 await go('/envision','!!document.querySelector(".muse-atlas-card")','overview, empty');
 check(JSON.stringify(await evaluate(()=>[...document.querySelectorAll('[aria-label="Life Atlas views"] a')].map(a=>a.textContent.trim())))===JSON.stringify(['Overview','Level 10 Life','Visions','Bucket List']),'four tabs');
 check(await evaluate(()=>document.querySelectorAll('.muse-atlas-card').length===3),'three sections, even when empty');await shoot('overview-empty',true);
 check(!(await rows('intention_pages')).length&&!(await rows('reflection_reviews')).length,'opening Overview saves nothing');
 // ---- all four periods in both, from the period row
 for(const [view,table,cta] of [['reflections','reflection_reviews','Start Writing'],['intentions','intention_pages','Set My Intention']].filter(x=>on(x[0]))){
  await go(`/envision?view=${view}`,live,view);await wait(400);await shoot(`${view}-landing`,true);
  for(const p of ['week','month','quarter','year']){
   await go(`/envision?view=${view}&period=${p}&date=${today}`,live,`${view} ${p}`);
   const label=()=>text('.muse-period-nav');const before=await label();
   await click('.muse-period-nav button',`Next ${p}`);await wait(250);const after=await label();await click('.muse-period-nav button',`Previous ${p}`);await wait(250);
   check(before!==after&&(await label())===before,`${view} ${p}: the arrows move one ${p} and back`);
   check((await rows(table,{period:p})).length===0,`${view} ${p}: looking saves nothing`);
   check((await text('.muse-growth-hero')).toLowerCase().includes(cta.toLowerCase()),`${view} ${p}: one clear start`);
   await shoot(`${view}-${p}`,true);
   await click('.muse-growth-hero button',cta).catch(async()=>{await evaluate(()=>document.querySelector('.muse-growth-hero .button-primary, .muse-growth-hero button').click());});
   await until(()=>!!document.querySelector('.muse-growth-page textarea, .muse-growth-page input'),`${view} ${p} editor`);await wait(500);
   check((await rows(table,{period:p})).length===0,`${view} ${p}: opening a page saves nothing`);
   const pick=()=>evaluate(()=>[...document.querySelectorAll('.muse-growth-page textarea, .muse-growth-page input')].some(x=>x.offsetParent&&(x.tagName==='TEXTAREA'||x.type==='text')&&!x.closest('.muse-reflections-l10')&&!/title/i.test(x.getAttribute('aria-label')??'')));if(!(await pick())){await click('.muse-reflections-additem');await wait(1300);check((await rows(table,{period:p})).length===0,`${view} ${p}: an empty line saves nothing`);}
   const field=await evaluate(()=>{const f=[...document.querySelectorAll('.muse-growth-page textarea, .muse-growth-page input')].filter(x=>x.offsetParent&&(x.tagName==='TEXTAREA'||x.type==='text')&&!x.closest('.muse-reflections-l10')&&!/title/i.test(x.getAttribute('aria-label')??''))[0];f.setAttribute('data-qa','1');return f.getAttribute('aria-label')||f.placeholder;});
   await setValue('[data-qa]',`Words for the ${p}`);await until(()=>/Saved/.test(document.querySelector('.muse-growth-bar [role=status]')?.textContent??''),`${view} ${p} saved (${field})`);
   const saved=await rows(table,{period:p}),r=P.intentionRange(p,today);check(saved.length===1&&saved[0].period_start===r.start&&JSON.stringify(saved[0]).includes(`Words for the ${p}`),`${view} ${p}: writing saves one record, on the right dates`);
   await shoot(`${view}-${p}-editor`,true);
   await click('.muse-growth-back');await until(()=>!!document.querySelector('.muse-growth-hero'),`${view} ${p} back`);await wait(500);
   check(/view=/.test(await at())&&!/entry=/.test(await at())&&(await text('.muse-growth-hero')).includes(`Words for the ${p}`),`${view} ${p}: back shows what was written`);
   await evaluate(()=>(document.querySelector('.muse-growth-hero .button-primary')??document.querySelector('.muse-growth-hero button')).click());await until(p=>document.querySelector('.muse-growth-page')?.innerHTML.includes(`Words for the ${p}`)||[...document.querySelectorAll('.muse-growth-page textarea,.muse-growth-page input')].some(x=>x.value.includes(`Words for the ${p}`)),`${view} ${p} reopened`,p);
   check((await rows(table,{period:p})).length===1,`${view} ${p}: reopening is the same record`);
  }
  await go(`/envision?view=${view}&period=quarter&date=${today}`,live,'quarter parts');const parts=await text('.muse-period-parts, [aria-label*="part"], .muse-period-bar');check(/Season/.test(parts)&&/Oct/.test(parts)&&/Dec/.test(parts),`${view}: Season and the quarter’s months are named`);
  await evaluate(()=>[...document.querySelectorAll('.muse-period-bar button')].find(b=>/^Oct/.test(b.textContent.trim())).click());await wait(500);check((await rows(table)).length===4,`${view}: visiting a month saves nothing`);await shoot(`${view}-quarter-month`,true);
 }
 // ---- a layout change keeps the words
 if(on('reflections')){
 await go(`/envision?view=reflections&period=week&date=${today}&entry=open`,live,'open week');await wait(400);
 const editing=await evaluate(()=>!!document.querySelector('.muse-growth-page[data-editing]'));if(!editing)await evaluate(()=>[...document.querySelectorAll('.muse-growth-bar button')].find(b=>/Edit/.test(b.textContent)).click());await wait(200);
 await click('.muse-growth-bar button','Layout');await wait(200);await evaluate(()=>[...document.querySelectorAll('.muse-growth-layoutlist button')].find(b=>b.getAttribute('aria-pressed')==='false').click());await wait(300);await click('.muse-reflections-confirm button','Switch layout').catch(()=>{});await wait(1500);
 check(JSON.stringify((await rows('reflection_reviews',{period:'week'}))[0].modules).includes('Words for the week'),'changing the layout keeps the words');}
 if(!on('year')&&!on('phones'))return;
 // ---- a year of life
 sql(`delete from public.intention_pages where user_id='${userId}';delete from public.reflection_reviews where user_id='${userId}'`);
 const areas=(await rows('life_areas')).sort((a,b)=>a.position-b.position);
 const theme=(w,t)=>{const s=I.newSection('theme',uid()),k=Object.keys(s.content).filter(k=>typeof s.content[k]==='string');return {...s,content:{...s.content,[k[0]]:w,...(k[1]?{[k[1]]:t}:{})}};};
 const page=(p,d,w,t='')=>{const r=P.intentionRange(p,d);sql(`insert into public.intention_pages (user_id,period,period_start,period_end,sections) values ('${userId}','${p}','${r.start}','${r.end}',${j([theme(w,t)])})`);};
 const wk=(a,b,c)=>[['One Win',a],['One Memory',b],['One Gratitude',c]];
 const review=(p,d,title,body,done)=>{const r=P.intentionRange(p,d),m={...R.newModule('writing',uid()),content:{text:body}};sql(`insert into public.reflection_reviews (user_id,period,period_start,period_end,layout,title,status,modules) values ('${userId}','${p}','${r.start}','${r.end}','little-moments',${q(title)},'${done?'complete':'draft'}',${j([m])})`);};
 page('week',today,'Make space for the things that matter');page('month',today,'Slow, warm and lit from within');page('quarter',today,'Soft landings');page('year',today,'The year of saying yes');page('month',`${year}-11-10`,'Gather');page('month',`${year}-10-10`,'Begin again');page('week',`${year}-12-15`,'Finish gently');
 review('week',`${year}-12-15`,'The week the lights went up','We finally hung the garland, and the whole apartment smelled like oranges.',true);review('week',`${year}-12-08`,'','Said no to one thing and it opened up the whole weekend.',true);review('month',`${year}-11-10`,'A full table','Eleven people, two pies, one very happy dog.',true);review('quarter',`${year}-08-10`,'Late summer','Swam more than I worried.',true);
 const ms=(t,d)=>({id:uid(),title:t,completedOn:d??null}),ids=[uid(),uid(),uid()];
 [['Learn Spanish',[ms('First ten lessons',`${year}-10-12`),ms('Order dinner in Spanish',`${year}-12-11`),ms('Read a short novel')],3],['Make the apartment feel like home',[ms('Clear the hall closet',`${year}-11-20`),ms('Paint the bedroom'),ms('Hang the art')],1],['Run a 10K',[ms('Run 5K',`${year}-12-05`),ms('Run 8K')],0]].forEach(([t,m,a],i)=>{sql(`insert into public.aspirations (id,user_id,title,progress_kind,milestones,target_date,start_date,status,position) values ('${ids[i]}','${userId}',${q(t)},'milestones',${j(m)},'${year}-12-31','${year}-01-05','active',${i})`);if(areas[a])sql(`insert into public.aspiration_life_areas (user_id,aspiration_id,area_id,is_primary) values ('${userId}','${ids[i]}','${areas[a].id}',true)`);});
 sql(`insert into public.bucket_entries (id,user_id,title,status,target_year,completed_on,completion) values ('${uid()}','${userId}','See the northern lights','completed',${year},'${year}-12-19',${j({story:'Green ribbons over the fjord, and nobody spoke.',location:'Tromsø'})}),('${uid()}','${userId}','Take a pottery class','dreaming',${year},null,'{}')`);
 const vals=[];for(let m=1;m<=11;m++){const r=P.intentionRange('week',`${year}-${String(m).padStart(2,'0')}-12`);areas.forEach((a,i)=>vals.push(`('${userId}','${a.id}','week','${r.start}','${r.end}',${Math.max(1,Math.min(10,Math.round(5+m/4+2*Math.sin(m/2+i))))},'')`));}
 sql(`insert into public.life_ratings (user_id,area_id,period,period_start,period_end,rating,note) values ${vals.join(',')}`);
 const space=uid();sql(`insert into public.lists (id,user_id,title) values ('${space}','${userId}','${year}: The Year Ahead')`);
 if(on('year')){
 await go('/envision',`!!document.querySelector('.muse-atlas-door[href*="${space}"]')`,'populated');await wait(600);await shoot('overview',true);
 const o=await text('.muse-atlas-overview');check(/Make space for the things that matter/.test(o),'this week’s intention shows');check(/Slow, warm and lit from within/.test(o),'the month’s theme shows');check(/4\s*milestones done/.test(o)&&/3\s*in progress/.test(o),'milestones are counted');check(/The Year Ahead/.test(o),'the year’s Space is found');check(/latest average/.test(o),'Level 10 draws its line');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-atlas-row')].every(a=>/entry=(open|new)/.test(a.href))),'both rows open their editor');
 await click('.muse-atlas-l10');await until(()=>!!document.querySelector('#muse-level10 .muse-l10-lead'),'insights from Overview');check(true,'Level 10 Insights opens from Overview');
 for(const p of ['month','quarter','year']){await go(`/envision?view=story&period=${p}&date=${today}`,'!!document.querySelector(".muse-story-line")',`story ${p}`);await wait(400);await shoot(`story-${p}`,true);}
 const st=await text('.muse-story');check(/The year of saying yes/.test(st)&&/northern lights/.test(st)&&/Order dinner in Spanish/.test(st)&&/A full table/.test(st),'the year tells everything that was saved');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-story-line a')].every(a=>a.getAttribute('href').startsWith('/envision?view='))),'every line opens a record');
 await click('.muse-header-back');await until(()=>!!document.querySelector('.muse-atlas-overview'),'back to Overview');check(true,'the back arrow returns to Overview');
 await go(`/envision?year=${year-1}`,'!!document.querySelector(".muse-atlas-card")','last year');check(/check-ins/.test(await text('.muse-atlas-overview'))&&!/This Week/.test(await text('.muse-atlas-overview')),'a past year shows its own check-ins');await shoot('overview-past',true);
 await go('/spaces?new=year-ahead&year=2031','[...document.querySelectorAll("#lists-new input")].some(i=>i.value==="2031")','new space');check(true,'“The Year Ahead” opens ready to create for that year');
 }if(!on('phones'))return;const cuts=[];
 for(const theme of ['nightbloom','disco-damage','malibu']){await evaluate(t=>localStorage.setItem('muse.theme',t),theme);await viewport(390,844,true);
  for(const [n,u,s] of [['overview','/envision','.muse-atlas-door'],['story',`/envision?view=story&period=quarter&date=${today}`,'.muse-story-line'],['reflections',`/envision?view=reflections&period=week&date=${today}`,'.muse-growth-rows'],['intentions',`/envision?view=intentions&period=month&date=2027-01-05`,'.muse-growth-rows'],['reflections-edit',`/envision?view=reflections&period=month&date=${today}&entry=new`,'.muse-growth-page'],['intentions-edit',`/envision?view=intentions&period=week&date=${today}&entry=open`,'.muse-growth-page']]){
   await go(u,`!!document.querySelector(${JSON.stringify(s)})`,`phone ${n}`);await wait(400);{const c=await cut();const bad=(await overflow())||c;if(bad)cuts.push(`${theme} ${n}: ${bad}`);else check(true,`phone ${theme} ${n}: nothing is cut off`);}await shoot(`p-${theme}-${n}`,true);}}
 for(const w of [320,360,430])for(const [n,u,s] of [['overview','/envision','.muse-atlas-door'],['reflections',`/envision?view=reflections&period=week&date=${today}`,'.muse-growth-rows'],['quarter',`/envision?view=intentions&period=quarter&date=${today}`,'.muse-growth-hero']]){await viewport(w,800,true);await go(u,`!!document.querySelector(${JSON.stringify(s)})`,`${w} ${n}`);await wait(250);{const c=await cut();const bad=(await overflow())||c;if(bad)cuts.push(`${w}px ${n}: ${bad}`);else check(true,`${w}px ${n} fits`);}if(w===320)await shoot(`s-${n}`,true);}
 check(!cuts.length,'nothing is cut off on any phone\n'+cuts.join('\n'));
});
