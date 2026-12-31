// Local check of Life Atlas: Overview, Your Story, and the Intentions and Reflections pages over week, month, quarter and year.
import {withSpaceQa} from './space-qa.mjs';
import {load} from '../tests/helpers.mjs';
const P=load('lib/intentions/periods'),I=load('lib/intentions/model'),R=load('lib/reflections/model');
// PART=reflections|intentions|year|phones|themes runs one part, so they can run side by side; none runs them all.
const part=process.env.PART,on=p=>!part||part===p;
await withSpaceQa(async({sql,check,wait,evaluate,until,viewport,shoot,overflow,go,click,rows,ins,setValue,userId})=>{
 const uid=()=>crypto.randomUUID(),today=new Date().toISOString().slice(0,10),year=+today.slice(0,4),j=v=>`'${JSON.stringify(v).replace(/'/g,"''")}'::jsonb`,q=v=>`'${String(v).replace(/'/g,"''")}'`;
 const at=()=>evaluate(()=>location.pathname+location.search),text=sel=>evaluate(s=>document.querySelector(s)?.innerText??'',sel);
 const ready=()=>until(()=>Object.keys(document.querySelector('.muse-period-nav button')??{}).some(k=>k.startsWith('__reactProps')),'interactive');
 const live='!!document.querySelector(".muse-growth-hero button, .muse-growth-page")&&Object.keys(document.querySelector(".muse-period-nav button")).some(k=>k.startsWith("__reactProps"))';
 const cut=()=>evaluate(()=>{const w=document.documentElement.clientWidth;return [...document.querySelectorAll('.muse-lifeyear-card *,.muse-lifeyear-hero ul *,.muse-growth *')].filter(e=>e.offsetParent&&!e.closest('svg,[aria-hidden],.muse-growth-back,.muse-year-areas,.muse-year-table')&&!/-webkit-box|flow-root/.test(getComputedStyle(e).display)&&(e.getBoundingClientRect().right>w-8||(e.children.length===0&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow!=='visible'&&!/INPUT|TEXTAREA/.test(e.tagName)))).map(e=>e.className+':'+e.textContent.slice(0,30)).slice(0,4).join(' | ');});
 // ---- a new account
 await go('/envision','!!document.querySelector(".muse-lifeyear-card")','overview, empty');
 check(JSON.stringify(await evaluate(()=>[...document.querySelectorAll('[aria-label="Life Atlas views"] a')].map(a=>a.textContent.trim())))===JSON.stringify(['Overview','Level 10 Life','Visions','Bucket List']),'four tabs');
 check(await evaluate(()=>document.querySelectorAll('.muse-lifeyear-card').length===3),'three sections, even when empty');await shoot('overview-empty',true);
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
 if(!on('year')&&!on('phones')&&!on('themes'))return;
 // ---- a year of life
 sql(`delete from public.intention_pages where user_id='${userId}';delete from public.reflection_reviews where user_id='${userId}'`);
 const areas=(await rows('life_areas')).sort((a,b)=>a.position-b.position);
 const theme=(w,t)=>{const s=I.newSection('theme',uid()),k=Object.keys(s.content).filter(k=>typeof s.content[k]==='string');return {...s,content:{...s.content,[k[0]]:w,...(k[1]?{[k[1]]:t}:{})}};};
 const page=(p,d,w,t='')=>{const r=P.intentionRange(p,d);sql(`insert into public.intention_pages (user_id,period,period_start,period_end,sections) values ('${userId}','${p}','${r.start}','${r.end}',${j([theme(w,t)])})`);};
 const wk=(a,b,c)=>[['One Win',a],['One Memory',b],['One Gratitude',c]];
 const review=(p,d,title,body,done)=>{const r=P.intentionRange(p,d),m={...R.newModule('writing',uid()),content:{text:body}};sql(`insert into public.reflection_reviews (user_id,period,period_start,period_end,layout,title,status,modules) values ('${userId}','${p}','${r.start}','${r.end}','little-moments',${q(title)},'${done?'complete':'draft'}',${j([m])})`);};
 page('week',today,'Make space for the things that matter');page('month',today,'Slow, warm and lit from within');page('quarter',today,'Soft landings');page('year',today,'The year of saying yes');page('month',`${year}-11-10`,'Gather');page('month',`${year}-10-10`,'Begin again');page('week',`${year}-12-15`,'Finish gently');
 review('week',`${year}-12-15`,'The week the lights went up','We finally hung the garland, and the whole apartment smelled like oranges.',true);review('week',`${year}-12-08`,'','Said no to one thing and it opened up the whole weekend.',true);review('month',`${year}-11-10`,'A full table','Eleven people, two pies, one very happy dog.',true);review('quarter',`${year}-08-10`,'Late summer','Swam more than I worried.',true);
 // The same priority across the year, a linked lesson, and something carried into the month after.
 const prios=(p,d,...xs)=>{const r=P.intentionRange(p,d),x=I.newSection('priorities',uid());sql(`insert into public.intention_pages (user_id,period,period_start,period_end,sections) values ('${userId}','${p}','${r.start}','${r.end}',${j([{...x,content:{...x.content,items:xs.map(t=>({id:uid(),text:t}))}}])})`);};
 for(const [m,d,...x] of [['02','10','Rest without earning it','Call Mum'],['03','10','Rest without earning it'],['05','12','rest without earning it!','Move every day'],['06','16','Move every day'],['08','11','Rest without earning it'],['09','15','Move every day']])prios('week',`${year}-${m}-${d}`,...x);
 prios('month',`${year}-09-10`,'Move every day');prios('month',`${year}-07-10`,'Ask for help sooner');
 const told=(p,d,title,...xs)=>{const r=P.intentionRange(p,d),mods=xs.map(([prompt,...t])=>{const m=R.newModule('guided',uid());return {...m,content:{...m.content,prompt,entries:t.map(text=>({id:uid(),text}))}};});sql(`insert into public.reflection_reviews (user_id,period,period_start,period_end,layout,title,status,modules) values ('${userId}','${p}','${r.start}','${r.end}','little-moments',${q(title)},'complete',${j(mods)})`);};
 told('month',`${year}-06-10`,'Halfway there',['lessons','I need less than I think, and more sleep than I admit.'],['intentions','Ask for help sooner']);told('week',`${year}-03-10`,'',['lessons','A quiet week still counts.']);
 page('month',`${year-1}-05-10`,'Another year’s theme');review('month',`${year-1}-05-10`,'Last year, in May','It rained and I planted beans.',true);
 const ms=(t,d)=>({id:uid(),title:t,completedOn:d??null}),ids=[uid(),uid(),uid()];
 [['Learn Spanish',[ms('First ten lessons',`${year}-10-12`),ms('Order dinner in Spanish',`${year}-12-11`),ms('Read a short novel')],3],['Make the apartment feel like home',[ms('Clear the hall closet',`${year}-11-20`),ms('Paint the bedroom'),ms('Hang the art')],1],['Run a 10K',[ms('Run 5K',`${year}-12-05`),ms('Run 8K')],0]].forEach(([t,m,a],i)=>{sql(`insert into public.aspirations (id,user_id,title,progress_kind,milestones,target_date,start_date,status,position) values ('${ids[i]}','${userId}',${q(t)},'milestones',${j(m)},'${year}-12-31','${year}-01-05','active',${i})`);if(areas[a])sql(`insert into public.aspiration_life_areas (user_id,aspiration_id,area_id,is_primary) values ('${userId}','${ids[i]}','${areas[a].id}',true)`);});
 sql(`insert into public.bucket_entries (id,user_id,title,status,target_year,completed_on,completion) values ('${uid()}','${userId}','See the northern lights','completed',${year},'${year}-12-19',${j({story:'Green ribbons over the fjord, and nobody spoke.',location:'Tromsø'})}),('${uid()}','${userId}','Take a pottery class','dreaming',${year},null,'{}')`);
 const vals=[];for(let m=1;m<=11;m++){const r=P.intentionRange('week',`${year}-${String(m).padStart(2,'0')}-12`);if(m!==4)areas.forEach((a,i)=>vals.push(`('${userId}','${a.id}','week','${r.start}','${r.end}',${/Financ|Money/i.test(a.label)?2:Math.max(1,Math.min(10,Math.round(5+m/4+2*Math.sin(m/2+i))))},'')`));}
 sql(`insert into public.life_ratings (user_id,area_id,period,period_start,period_end,rating,note) values ${vals.join(',')}`);
 const space=uid();sql(`insert into public.lists (id,user_id,title) values ('${space}','${userId}','${year}: The Year Ahead')`);
 // ---- themes: AI only when asked (needs the server's stand-in provider, JOURNAL_AI_PROVIDER=mock)
 if(on('themes')){
  const T='.muse-year-themes',story=`/envision?view=story&period=year&date=${today}`,there=`!!document.querySelector('${T} button')`,used=async()=>(await rows('journal_ai_usage')).filter(r=>r.kind==='themes'),seen=()=>text(T);
  const press=async t=>{await until(({T,t})=>[...document.querySelectorAll(T+' button')].some(b=>b.textContent.startsWith(t)&&!b.disabled),`button ${t}`,{T,t});await evaluate(({T,t})=>[...document.querySelectorAll(T+' button')].find(b=>b.textContent.startsWith(t)).click(),{T,t});};
  const ask=()=>evaluate(async start=>{const r=await fetch('/api/life-atlas/themes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({period:'year',start})});return {status:r.status,...await r.json()};},`${year}-01-01`);
  await go(story,'!!document.querySelector(".muse-story-line")','story without AI');await wait(1200);check(!(await seen()),'an account without AI sees no themes section');
  sql(`insert into public.journal_ai_entitlements (user_id,enabled) values ('${userId}',true) on conflict (user_id) do update set enabled=true`);
  check((await ask()).status===403,'the server refuses before the person agrees');
  await go(story,there,'themes offered');check(/sent to OpenAI/.test(await seen())&&/only when you tap/.test(await seen()),'what is sent, and when, is said first');check(!(await used()).length,'opening the page asks nothing');await shoot('themes-before',true);
  await press('Choose what');await until(T=>!!document.querySelector(T+' .muse-year-picks input'),'choices',T);const total=await evaluate(T=>document.querySelectorAll(T+' .muse-year-picks li').length,T);
  await evaluate(T=>document.querySelector(T+' .muse-year-picks input').click(),T);await wait(900);const kept=await rows('atlas_ai_settings');check(kept[0].left_out.length===1&&!kept[0].agreed_at,'leaving an entry out is saved, without agreeing');await press('Done');
  await press('Agree');await until(T=>/Mock slower evenings/.test(document.querySelector(T).innerText),'themes shown',T);await wait(300);
  const u=await used(),saved=await rows('atlas_themes');check(u.length===1&&u[0].status==='ok','one request, on the shared budget');check(saved.length===1&&saved[0].entries===total-1,'the entry left out was not read');
  check(!/without sources/.test(await seen()),'a theme without real sources is not shown');check(!JSON.stringify(saved).includes(kept[0].left_out[0]),'and it is nowhere in the result');
  await evaluate(T=>document.querySelectorAll(T+' summary').forEach(x=>x.click()),T);check(await evaluate(T=>{const a=[...document.querySelectorAll(T+' details[open] li a')];return a.length>=5&&a.every(x=>/view=(intentions|reflections)/.test(x.href));},T),'every theme opens the entries behind it');await shoot('themes-after',true);
  await go(story,there,'reload');await until(T=>/Mock slower evenings/.test(document.querySelector(T).innerText),'kept',T);check((await ask()).status===200&&(await used()).length===1,'an unchanged year is never paid for twice');check(!/Look again/.test(await seen()),'and nothing offers to');
  page('week',`${year}-11-24`,'One more quiet evening');await go(story,there,'after writing');await until(T=>/have changed/.test(document.querySelector(T).innerText),'change noticed',T);check((await used()).length===1,'a new entry does not run it');await press('Look again');await until(T=>!/have changed/.test(document.querySelector(T).innerText),'read again',T);check((await used()).length===2,'looking again is one more request');
  const both=await evaluate(async start=>{const go=()=>fetch('/api/life-atlas/themes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({period:'month',start})}).then(r=>r.status);return Promise.all([go(),go()]);},`${year}-12-01`);check((await used()).length===3&&both.includes(200),'two taps at once are paid for once');
  await press('Turn off');await until(T=>!/Mock slower/.test(document.querySelector(T).innerText),'removed',T);check(!(await rows('atlas_themes')).length&&!(await rows('atlas_ai_settings'))[0].agreed_at,'turning it off removes every result');
  await press('Agree');await until(T=>/Mock slower evenings/.test(document.querySelector(T).innerText),'on again',T);check(true,'and it can be turned on again');
  for(const w of [390,320]){await viewport(w,844,true);await go(story,there,`phone ${w}`);await wait(600);check(!(await overflow()),`${w}: fits`);await evaluate(T=>document.querySelector(T).scrollIntoView(),T);await shoot(`themes-${w}`);}
  await viewport(1440,1000);
 }
 if(on('year')){
 await go('/envision',`!!document.querySelector('.muse-lifeyear-door[href*="${space}"]')`,'populated');await wait(600);await shoot('overview',true);
 const o=await text('.muse-lifeyear-overview');check(/Make space for the things that matter/.test(o),'this week’s intention shows');check(/Slow, warm and lit from within/.test(o),'the month’s theme shows');check(/4\s*milestones done/.test(o)&&/3\s*in progress/.test(o),'milestones are counted');check(/The Year Ahead/.test(o),'the year’s Space is found');check(/latest average/.test(o),'Level 10 draws its line');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-lifeyear-row')].every(a=>/entry=(open|new)/.test(a.href))),'both rows open their editor');
 await click('.muse-lifeyear-l10');await until(()=>!!document.querySelector('#muse-level10 .muse-l10-lead'),'insights from Overview');check(true,'Level 10 Insights opens from Overview');
 for(const p of ['month','quarter','year']){await go(`/envision?view=story&period=${p}&date=${today}`,'!!document.querySelector(".muse-story-line")',`story ${p}`);await wait(400);await shoot(`story-${p}`,true);}
 const st=await text('.muse-story');check(/The year of saying yes/.test(st)&&/northern lights/.test(st)&&/Order dinner in Spanish/.test(st)&&/A full table/.test(st),'the year tells everything that was saved');
 check(/Your Year in Motion/.test(await text('.muse-page h1')),'this year is in motion');check(/Rest without earning it[\s\S]*4 times/.test(st)&&/Move every day[\s\S]*3 times/.test(st),'a repeat is counted once per time, whatever its capitals; a week inside its month isn’t counted twice');
 check(/Finances has stayed at 2 out of 10 across 10 months/.test(st)&&/Not rated: Apr/.test(st),'a low area is seen across the months, and the gap is named');check(/not whether a goal was met/.test(st),'a rating is never called a failed goal');
 check(/Named again in July/.test(st),'what was carried forward finds the month it went to');check(!/Another year/.test(st),'only this year’s records');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-year-lines a')].every(a=>document.querySelector(a.getAttribute('href')))),'every sentence leads to where it came from');
 await evaluate(()=>document.querySelector('.muse-year-repeats summary').click());check(await evaluate(()=>[...document.querySelectorAll('.muse-year-repeats details[open] li a')].length===4),'a repeat opens the pages behind it');
 await evaluate(()=>[...document.querySelectorAll('.muse-year-areas button')].filter(b=>b.getAttribute('aria-pressed')==='false').slice(0,2).forEach(b=>b.click()));await wait(200);check(await evaluate(()=>document.querySelectorAll('.muse-year-line').length<=3),'up to three areas side by side');
 await go(`/envision?view=story&period=year&date=${year-1}-06-01`,'!!document.querySelector(".muse-story-line")','last year’s review');check(/Your Year in Review/.test(await text('.muse-page h1'))&&/Another year/.test(await text('.muse-story')),'a finished year is in review');await shoot('story-past',true);
 await go(`/envision?view=story&period=year&date=${year-3}-06-01`,'/Nothing was saved/.test(document.querySelector(".muse-story")?.innerText??"")','an empty year');check(/Nothing was saved/.test(await text('.muse-story')),'an empty year says so');
 await go(`/envision?view=story&period=year&date=${today}`,'!!document.querySelector(".muse-story-line")','story again');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-story-line a')].every(a=>a.getAttribute('href').startsWith('/envision?view='))),'every line opens a record');
 await click('.muse-header-back');await until(()=>!!document.querySelector('.muse-lifeyear-overview'),'back to Overview');check(true,'the back arrow returns to Overview');
 await go(`/envision?year=${year-1}`,'!!document.querySelector(".muse-lifeyear-card")','last year');check(/check-ins/.test(await text('.muse-lifeyear-overview'))&&!/This Week/.test(await text('.muse-lifeyear-overview')),'a past year shows its own check-ins');await shoot('overview-past',true);
 await go('/spaces?new=year-ahead&year=2031','[...document.querySelectorAll("#lists-new input")].some(i=>i.value==="2031")','new space');check(true,'“The Year Ahead” opens ready to create for that year');
 }if(!on('phones'))return;const cuts=[];
 for(const theme of ['nightbloom','disco-damage','malibu']){await evaluate(t=>localStorage.setItem('muse.theme',t),theme);await viewport(390,844,true);
  for(const [n,u,s] of [['overview','/envision','.muse-lifeyear-door'],['story',`/envision?view=story&period=year&date=${today}`,'.muse-story-line'],['reflections',`/envision?view=reflections&period=week&date=${today}`,'.muse-growth-rows'],['intentions',`/envision?view=intentions&period=month&date=2027-01-05`,'.muse-growth-rows'],['reflections-edit',`/envision?view=reflections&period=month&date=${today}&entry=new`,'.muse-growth-page'],['intentions-edit',`/envision?view=intentions&period=week&date=${today}&entry=open`,'.muse-growth-page']]){
   await go(u,`!!document.querySelector(${JSON.stringify(s)})`,`phone ${n}`);await wait(400);{const c=await cut();const bad=(await overflow())||c;if(bad)cuts.push(`${theme} ${n}: ${bad}`);else check(true,`phone ${theme} ${n}: nothing is cut off`);}await shoot(`p-${theme}-${n}`,true);}}
 for(const w of [320,360,430])for(const [n,u,s] of [['overview','/envision','.muse-lifeyear-door'],['reflections',`/envision?view=reflections&period=week&date=${today}`,'.muse-growth-rows'],['quarter',`/envision?view=intentions&period=quarter&date=${today}`,'.muse-growth-hero']]){await viewport(w,800,true);await go(u,`!!document.querySelector(${JSON.stringify(s)})`,`${w} ${n}`);await wait(250);{const c=await cut();const bad=(await overflow())||c;if(bad)cuts.push(`${w}px ${n}: ${bad}`);else check(true,`${w}px ${n} fits`);}if(w===320)await shoot(`s-${n}`,true);}
 check(!cuts.length,'nothing is cut off on any phone\n'+cuts.join('\n'));
});
