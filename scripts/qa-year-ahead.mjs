// Local browser check of The Year Ahead: made from the starter, then used on a computer and a phone.
import {withSpaceQa} from './space-qa.mjs';
const Y=2027;
await withSpaceQa(async({sql,check,wait,send,evaluate,until,viewport,shoot,overflow,go,setValue,click,rows})=>{
 const type=async(sel,text,key='Enter')=>{await evaluate(({sel,text})=>{const t=typeof sel==='string'?document.querySelector(sel):null;if(!t)throw Error('missing '+sel);t.focus();const P=t instanceof HTMLTextAreaElement?HTMLTextAreaElement:t instanceof HTMLSelectElement?HTMLSelectElement:HTMLInputElement;Object.getOwnPropertyDescriptor(P.prototype,'value').set.call(t,text);t.dispatchEvent(new Event(t instanceof HTMLSelectElement?'change':'input',{bubbles:true}));},{sel,text});if(key==='blur')await evaluate(()=>document.activeElement.blur());else if(key)await evaluate(sel=>{const t=document.querySelector(sel);t.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));t.closest('form')?.requestSubmit();},sel);await wait(350);};
 const space=async()=>(await rows('lists'))[0],blocks=()=>rows('list_blocks'),rowsIn=async c=>(await blocks()).filter(b=>b.kind==='card'&&b.data.collection===c).sort((a,b)=>a.position-b.position);
 const page=async t=>(await rows('space_pages')).find(p=>p.title===t);
 await go('/spaces','!!document.querySelector(".muse-spacelib-new-space,.muse-lists-empty button")','spaces');await wait(2500);await evaluate(()=>document.querySelector('button.muse-lists-new').click());
 await until(()=>!!document.querySelector('input[value="starter:year-ahead"]'),'starter offered');await wait(500);await shoot('01-starters');
 await evaluate(()=>document.querySelector('input[value="starter:year-ahead"]').click());await until(()=>!!document.querySelector('.muse-year-setup'),'year asked');
 await setValue('.muse-year-setup input[type=number]',String(Y));await wait(1200);await shoot('02-year-setup');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-year-setup input[type=radio]')][0].checked),'a new board is offered when none matches the year');
 await click('.muse-lists-new-form button[type=submit]');await until(()=>document.querySelector('.muse-list-title')?.textContent.includes('The Year Ahead'),'space opens');await wait(2500);
 const l=await space();check(l.title===`${Y}: The Year Ahead`&&l.scene==='year-ahead','the space is named for the chosen year, with its picture');
 const boards=await rows('vision_boards');check(boards.length===1&&boards[0].title===`${Y} Vision Board`&&boards[0].period_start===`${Y}-01-01`,'one real Vision Board was made for the year');
 check((await blocks()).some(b=>b.data.ref?.id===boards[0].id),'the space points at that board');
 check((await rowsIn((await blocks()).find(b=>b.data.noun==='wish').data.collection)).length===13,'thirteen wishes');
 check(!(await evaluate(()=>document.querySelector('.muse-space-main').textContent)).match(/2026/),'no other year appears');
 const overview=await evaluate(()=>location.pathname+location.search);await shoot('03-overview',true);
 const cols=()=>evaluate(()=>{const r=[...document.querySelectorAll('.muse-coll-tiles>li')].map(x=>Math.round(x.getBoundingClientRect().top));return r.filter(t=>t===r[0]).length;});check((await cols())===2,'wishes are two across on a computer');
 // In & out
 await type('.muse-compare-col:nth-child(1) .muse-compare-add','Slow mornings');await type('.muse-compare-col:nth-child(1) .muse-compare-add','Dancing');await type('.muse-compare-col:nth-child(2) .muse-compare-add','Doomscrolling');
 let c=(await blocks()).find(b=>b.data.parts?.[0]?.kind==='compare').data.parts[0];check(c.columns[0].items.map(i=>i.text).join()==='Slow mornings,Dancing'&&c.columns[1].items.length===1,'In and Out keep their entries');
 await evaluate(()=>document.querySelectorAll('.muse-compare-col li .muse-lists-mini')[1].click());await wait(300);await click('.popover-choice','Move up');await wait(500);
 c=(await blocks()).find(b=>b.data.parts?.[0]?.kind==='compare').data.parts[0];check(c.columns[0].items[0].text==='Dancing','entries reorder');
 await type('.muse-compare-col:nth-child(1) header input','2027 YES','blur');c=(await blocks()).find(b=>b.data.parts?.[0]?.kind==='compare').data.parts[0];check(c.columns[0].label==='2027 YES','headers rename');
 // Wishes
 await evaluate(()=>document.querySelector('.muse-coll-tile').click());await until(()=>!!document.querySelector('.muse-coll-write'),'an unwritten wish opens ready to write');
 check(await evaluate(()=>!document.querySelector('.muse-coll-write input[type=checkbox],.muse-coll-write input[type=date],.muse-coll-write [role=progressbar]')),'a wish has no checkbox, date or progress');
 await type('.muse-coll-write input','More dancing','blur');await type('.muse-coll-fields textarea','Say yes to the floor','blur');await wait(400);await shoot('04-wish');await click('.muse-coll-write button','Done');await wait(600);
 const wid=(await blocks()).find(b=>b.data.noun==='wish').data.collection;let w=(await rowsIn(wid))[0];check(w.data.title==='More dancing'&&w.data.fields[0].value==='Say yes to the floor','both quick edits to a wish are kept');
 await evaluate(()=>document.querySelector('.muse-coll-tile').click());await until(()=>!!document.querySelector('.muse-coll-read'),'a written wish reads first');await shoot('05-wish-read');await evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));await wait(500);
 if(await evaluate(()=>!!document.querySelector('.muse-coll-read')))await evaluate(()=>document.querySelector('.muse-modal button[aria-label*=lose]').click());await wait(400);
 // Travel
 const trips=(await blocks()).filter(b=>b.data.noun==='trip');check(trips.length===2&&trips[0].data.collection===trips[1].data.collection,'the overview table and the Travel page show the same trips');const tid=trips[0].data.collection;
 const T='.muse-space-widget[data-type=collection] .muse-coll-table tbody tr:first-child';
 await type(`${T} td:first-child textarea`,'Portugal','blur');await evaluate(T=>document.querySelector(T+' td[data-type=dates] button').click(),T);await until(()=>!!document.querySelector('.muse-coll-dates-edit input'),'dates open');
 await type('.muse-coll-dates-edit label:nth-child(1) input','2027-05-03',null);await type('.muse-coll-dates-edit label:nth-child(2) input','2027-05-12',null);await click('.muse-coll-dates-edit button','Done');await wait(500);
 let t=(await rowsIn(tid))[0];check(t.data.title==='Portugal'&&t.data.fields.some(f=>f.value==='2027-05-12'),'trip name and dates save in the table');check(/9 nights|10 days/.test(await evaluate(T=>document.querySelector(T).textContent,T)),'duration is worked out');
 await type(`${T.replace(' tbody tr:first-child','').replace('.muse-coll-table','.muse-coll')} .muse-coll-add input`.replace('.muse-coll .muse-coll-add','.muse-coll-add').replace('.muse-space-widget[data-type=collection] .muse-coll-add','.muse-coll[data-view=table] .muse-coll-add'),'Lisbon weekend');check((await rowsIn(tid)).length===4,'a fourth trip can be added');
 await evaluate(()=>document.querySelector('.muse-coll-more').scrollIntoView({block:'center'}));await shoot('06-travel-preview');
 await evaluate(()=>document.querySelector('.muse-coll-more').click());await until(()=>!!document.querySelector('.muse-coll-details'),'full travel page opens');await wait(700);
 check(await evaluate(()=>document.querySelectorAll('.muse-coll-table tbody tr').length===4&&document.querySelector('.muse-coll-details').textContent.includes('Portugal')),'same trips there, with the first one’s details');
 await evaluate(()=>document.querySelectorAll('.muse-coll-table tbody tr')[3].click());await wait(400);check(await evaluate(()=>document.querySelector('.muse-coll-details').textContent.includes('Lisbon weekend')),'choosing a row shows its details underneath');await shoot('07-travel-page',true);
 // Big list
 await go(`${overview}&page=${(await page('The Big List')).id}`,'!!document.querySelector(".muse-coll-table")','big list');await type('.muse-coll-add input','See the northern lights');
 const lid=(await blocks()).find(b=>b.data.noun==='idea').data.collection;let ideas=await rowsIn(lid);check(ideas.length===6&&ideas[5].data.title==='See the northern lights','typing and Enter adds an idea');
 await type('.muse-coll-table tbody tr:last-child select','Planning',null);await wait(400);ideas=await rowsIn(lid);check(ideas[5].data.fields.find(f=>f.id==='status').value==='Planning','status saves');await shoot('08-big-list',true);
 // Months
 await go(`${overview}&page=${(await page('Month by Month')).id}`,'document.querySelectorAll(".muse-list-section[data-month]").length===12','months');check(await evaluate(()=>[...document.querySelectorAll('.muse-list-section[data-month]')].filter(s=>!s.hasAttribute('data-shut')).length===1),'one of twelve months is open');await shoot('09-months',true);
 // Highlights
 const hi=`${overview}&page=${(await page('The Highlights')).id}`;await go(hi,'!!document.querySelector(".muse-weekly-prompts textarea:not(:disabled)")','highlights');
 await type('.muse-weekly-prompts label:nth-child(1) textarea','Finished my book',null);await type('.muse-weekly-prompts label:nth-child(2) textarea','Snow on the balcony',null);await type('.muse-weekly-prompts label:nth-child(3) textarea','My sister',null);await click('.muse-weekly-entry button[type=submit]');await until(()=>document.querySelectorAll('.muse-weekly-table tbody tr').length===1,'the week joins the table');
 let r=await rows('reflection_reviews');check(r.length===1&&r[0].period==='week'&&JSON.stringify(r[0].modules).includes('Finished my book'),'it is the weekly Reflection itself');
 await type('.muse-weekly-table tbody tr td:nth-child(2) textarea','Finished my second book','blur');await wait(900);r=await rows('reflection_reviews');check(r.length===1&&JSON.stringify(r[0].modules).includes('second book'),'editing the table changes the same week');check(await evaluate(()=>document.querySelector('.muse-weekly-prompts textarea').value==='Finished my second book'),'and the form shows it');await shoot('10-highlights',true);
 await go(`/envision?view=reflections&period=week&date=${r[0].period_start}&entry=open`,'document.body.textContent.includes("Finished my second book")||[...document.querySelectorAll("textarea,input")].some(x=>x.value.includes("second book"))','Reflections shows it');check(true,'Reflections shows the same words');
 await go(`/envision?view=aspirations&year=${Y}`,'!!document.querySelector("main")','atlas');await wait(1500);await shoot('11-atlas');
 // Phone
 for(const[width,n]of[[390,'m'],[430,'l']]){await viewport(width,844,true);for(const[k,p]of[['overview',overview],['travel',`${overview}&page=${(await page('The Travel Edit')).id}`],['list',`${overview}&page=${(await page('The Big List')).id}`],['months',`${overview}&page=${(await page('Month by Month')).id}`],['highlights',hi]]){await go(p,'!!document.querySelector(".muse-space-main")',k);await wait(1600);check(!(await overflow()),`${k} fits a ${width}px phone`);if(n==='m')await shoot(`p-${k}`,true);}}
 await go(overview,'!!document.querySelector(".muse-space-pages")','overview');check((await cols())===1,'one wish per row on a phone');for(const v of ['List','Compact']){await click('.muse-space-pages .muse-view-switch button',v);await wait(500);await evaluate(()=>document.querySelector('.muse-space-pages').scrollIntoView());await shoot(`p-pages-${v}`);check((await space()).page_view===v.toLowerCase(),`${v} is remembered`);}
});
