// Local browser check of the Spaces shell: library, folders, headers, page selector, page tiles and the display menu,
// on spaces that are empty, mixed, page-heavy and nested. Every grouping and sorting choice must keep every tile.
import {withSpaceQa} from './space-qa.mjs';
await withSpaceQa(async({sql,check,wait,evaluate,until,viewport,shoot,overflow,go,click,rows,ins,userId})=>{
 const uid=()=>crypto.randomUUID(),note=t=>({title:t,doc:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:`${t} words`}]}]},text:`${t} words`});
 const L=(title,o={})=>{const id=uid();ins('lists',{id,user_id:userId,title,preset:'project',accent:'secondary',position:0,...o});return id;};
 const P=(list_id,title,o={})=>{const id=uid();ins('space_pages',{id,user_id:userId,list_id,title,position:0,...o});return id;};
 const B=(list_id,kind,data,o={})=>{const id=uid();ins('list_blocks',{id,user_id:userId,list_id,kind,data,position:0,width:'half',...o});return id;};
 const S=(list_id,title,o={})=>{const id=uid();ins('list_sections',{id,user_id:userId,list_id,title,position:0,...o});return id;};
 const I=(list_id,title,o={})=>{const id=uid();ins('list_items',{id,user_id:userId,list_id,title,position:0,...o});return id;};
 const f=uid();ins('space_folders',{id:f,user_id:userId,title:'My Projects',position:0});
 const coven=L('The Coven',{icon:'🌙',description:'Rituals · Manifestation · Moon Magic',item_sort:'frequency'}),apt=L('Apartment Cleanup',{icon:'⚡',item_group:'frequency',item_sort:'due'}),empty=L('A brand new idea with quite a long name'),many=L('Monthly gatherings',{icon:'🕯️'});
 L('The Travel Edit',{icon:'✈️',folder_id:f});L('Studio',{folder_id:f});L('2027: The Year Ahead',{icon:'⭐',scene:'year-ahead'});
 P(coven,'Manifesting on Friday the 13th',{icon:'🌙',description:'Nov 13, 2026'});const dec=P(coven,'December Gathering',{icon:'✨',description:'Dec 2026',position:1});P(coven,'Altar',{parent_id:dec});
 B(coven,'note',note('Guiding word'));B(coven,'card',{preset:'info',title:'Moon symbol',fields:[]},{position:1});const sec=S(coven,'Materials & Meaningful Objects',{icon:'🕯️'});I(coven,'White candle',{section_id:sec});I(coven,'Obsidian',{section_id:sec,position:1});B(coven,'note',note('Object story'),{section_id:sec,position:1});B(coven,'images',{title:'Altar photos',images:[]},{position:3});
 I(apt,'Water the plants',{schedule:{rule:{freq:'weekly',interval:1},anchor:'2026-12-28',mode:'flexible',since:'2026-12-01'}});I(apt,'Donate coats',{position:1,due_date:'2027-01-04'});I(apt,'Ask about paint',{position:2});const k=S(apt,'Kitchen');S(apt,'Someday',{position:1});I(apt,'Descale kettle',{section_id:k,schedule:{rule:{freq:'monthly',interval:1},anchor:'2026-12-01',mode:'flexible',since:'2026-12-01'}});B(apt,'note',note('Kitchen note'),{section_id:k,position:2});B(apt,'note',note('Loose note'),{position:2});B(apt,'card',{preset:'info',title:'Super’s number',fields:[]},{position:3});
 for(let i=0;i<26;i++)P(many,`Gathering ${i+1}`,{icon:i%2?'🌕':'🌑',position:i,description:i%3?'':'A quiet night by candlelight'});
 const tiles=()=>evaluate(()=>[...document.querySelectorAll('.muse-list-sections [id^="space-block"],.muse-list-sections .muse-space-block,.muse-list-sections .muse-list-item-title>span:first-child,.muse-list-sections .muse-list-section-title')].map(x=>x.classList.contains('muse-space-block')?x.dataset.kind:x.textContent).length);
 const has=words=>evaluate(words=>{const t=document.querySelector('.muse-space-main').textContent;return words.filter(w=>!t.includes(w));},words);
 const library=()=>go('/spaces','document.querySelectorAll(".muse-lib-tile").length>=4','library');
 const space=(id,p)=>go(`/spaces?list=${id}${p?`&page=${p}`:''}`,'!!document.querySelector(".muse-space-head")&&!!document.querySelector(".muse-space-displaybtn")','space');
 await library();await wait(2500);await shoot('d-library');
 for(const[w,n]of[[390,'p'],[375,'s'],[430,'l'],[1024,'i']]){await viewport(w,w===1024?1366:844,w<1024);await library();await wait(1200);check(!(await overflow()),`library fits ${w}px`);
  if(w<1024)check(await evaluate(()=>{const r=[...document.querySelectorAll('.muse-lib-tile')].slice(0,2).map(x=>x.getBoundingClientRect());return r[0].top===r[1].top&&r[0].height<230;}),`two compact tiles across at ${w}px`);
  await shoot(`${n}-library`,true);
  await space(coven);await wait(1200);check(!(await overflow()),`The Coven fits ${w}px`);await shoot(`${n}-coven`,true);
  if(w<1024)check(await evaluate(()=>document.querySelector('.muse-space-head').getBoundingClientRect().height<175),`header is compact at ${w}px`);}
 await viewport(390,844,true);await library();
 for(const v of['List','Compact']){await click('.muse-view-switch button','View and sort');await wait(300);if(v==='List')await shoot('p-library-options');await click('#spaces-options button',v);await evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));await wait(400);check(!(await overflow()),`${v} fits`);await shoot(`p-library-${v}`,true);}
 await library();await wait(600);check(await evaluate(()=>document.querySelector('.muse-lib-grid').dataset.view==='compact'),'the library remembers its view');await click('.muse-view-switch button','Grid');
 check(await evaluate(()=>!document.querySelector('.muse-lib-grid').textContent.match(/candle|words/)),'tiles never show what is inside');
 await click('.muse-lib-more','More for The Coven');await wait(400);await shoot('p-library-menu');await click('.muse-lists-menu button','Pin to the top');await wait(600);check((await rows('lists',{id:coven}))[0].pinned===true,'pinning lives in the ⋯ menu');
 await go(`/spaces?folder=${f}`,'document.querySelectorAll(".muse-lib-tile").length===2','folder');await wait(900);await shoot('p-folder',true);
 // Pages
 await space(coven);await wait(900);check((await evaluate(()=>document.querySelector('.muse-space-pages-title').textContent))==='Gatherings','the heading comes from the space');check((await evaluate(()=>document.querySelector('.muse-space-tree-fold summary').textContent)).includes('3 pages'),'the selector counts pages');
 await evaluate(()=>document.querySelector('.muse-space-tree-fold summary').click());await wait(400);await shoot('p-tree');await click('.muse-space-tree-fold .muse-space-tree-open','Altar');await until(()=>document.querySelector('.muse-page-hero .muse-list-title')?.textContent==='Altar','nested page opens');await wait(700);
 check(await evaluate(()=>!document.querySelector('.muse-space-tree-fold').open&&document.querySelector('.muse-space-crumbs').textContent.includes('December Gathering')),'the tree closes and the trail shows the parent');check(await evaluate(()=>document.querySelectorAll('.muse-space-invite').length===1&&!document.querySelector('.muse-space-add')),'an empty page has one invitation');await shoot('p-nested');
 await space(empty);await wait(900);check(await evaluate(()=>document.querySelectorAll('.muse-space-invite').length===1&&document.body.textContent.match(/Add content/g).length<=2),'an empty space has one invitation');await shoot('p-empty',true);
 await click('.muse-space-invite button');await wait(600);await shoot('p-empty-add');
 for(const v of['Grid','List','Compact']){await space(many);await wait(700);await click('.muse-space-pages .muse-view-switch button',v);await wait(500);check(!(await overflow()),`26 pages fit as ${v}`);await shoot(`p-many-${v}`);}
 // Every group and sort keeps everything
 const words={[coven]:['Guiding word','Moon symbol','Altar photos','Object story','White candle','Obsidian','Materials & Meaningful Objects'],[apt]:['Loose note','Super’s number','Kitchen note','Water the plants','Donate coats','Ask about paint','Descale kettle','Someday']};
 for(const[id,w]of Object.entries(words)){await space(id);await wait(900);const before=[(await rows('list_items',{list_id:id})),(await rows('list_blocks',{list_id:id}))].map(x=>JSON.stringify(x));check(!(await has(w)).length,'saved choices this page can’t use hide nothing');await click('.muse-space-displaybtn');await wait(400);await shoot(`p-display-${id===coven?'coven':'apt'}`);
  for(const g of['Group by','Sort by']){const labels=await evaluate(g=>[...(document.querySelector(`[role=radiogroup][aria-label="${g}"]`)?.querySelectorAll('button')??[])].map(b=>b.textContent),g);
   for(const l of labels){await evaluate(({g,l})=>[...document.querySelector(`[role=radiogroup][aria-label="${g}"]`).querySelectorAll('button')].find(b=>b.textContent===l).click(),{g,l});await wait(350);const gone=await has(w);check(!gone.length,`${g} ${l}: everything still shows${gone.length?` (missing ${gone})`:''}`);if(g==='Group by'&&l!=='Section')await shoot(`p-${id===apt?'apt':'coven'}-${l}`,true);if(g==='Group by'&&l==='Frequency')for(const s2 of['Name A–Z','Next due'])if(await evaluate(s2=>{const b=[...document.querySelectorAll('[aria-label="Sort by"] button')].find(b=>b.textContent===s2);b?.click();return!!b;},s2)){await wait(300);check(!(await has(w)).length,`Frequency with ${s2}: everything still shows`);}}}
  const after=[(await rows('list_items',{list_id:id})),(await rows('list_blocks',{list_id:id}))].map(x=>JSON.stringify(x));check(before.join()===after.join(),'no item or card was moved or rewritten');}
 // The heading is the owner's to rename
 await space(coven);await wait(700);await click('.muse-space-pages-title');await wait(300);await evaluate(()=>{const i=document.querySelector('input.muse-space-pages-title');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'Our circle');i.dispatchEvent(new Event('input',{bubbles:true}));});await wait(150);await evaluate(()=>document.querySelector('input.muse-space-pages-title').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})));await wait(700);check((await rows('lists',{id:coven}))[0].pages_title==='Our circle','the pages heading can be renamed');
 await click('.muse-space-head-more');await wait(400);await shoot('p-actions');
 await viewport(1440,1000);await space(apt);await wait(900);await shoot('d-apt',true);await space(many);await wait(900);await shoot('d-many');
});
