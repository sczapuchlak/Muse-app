// Local check + screenshots: every kind of tile on a Space page shares one header (icon you can change + name).
import {withSpaceQa} from './space-qa.mjs';
await withSpaceQa(async({check,wait,evaluate,until,viewport,shoot,overflow,go,setValue,click,rows,ins,userId})=>{
 const space=crypto.randomUUID(),sec=crypto.randomUUID(),note=crypto.randomUUID(),bare=crypto.randomUUID();
 ins('lists',{id:space,user_id:userId,title:'The Coven',preset:'project',position:0,scene:'moonlit'});
 ins('list_sections',{id:sec,user_id:userId,list_id:space,title:'Materials & meaningful objects',icon:'💎',position:0});
 const p=t=>({type:'doc',content:[{type:'paragraph',content:[{type:'text',text:t}]}]}),F=(id,label,type,value,x={})=>({id,label,type,value,...x});
 let n=0;const add=(kind,data,x={})=>ins('list_blocks',{id:x.id??crypto.randomUUID(),user_id:userId,list_id:space,section_id:x.section??null,kind,position:n++,width:x.width??'half',data});
 add('note',{title:'Intentions',icon:'🌱',doc:p('I welcome the unknown. I keep my word to myself.'),text:'I welcome'},{id:note});
 add('note',{doc:p('A quiet note with no name.'),text:'A quiet note'},{id:bare});
 add('card',{preset:'custom',title:'Prosperity',icon:'✨',template:{id:'starter-guiding-word',name:'Guiding word'},fields:[F('m','Meaning','text','Enough, and more to share')]});
 add('card',{preset:'info',title:'The Night Circus',icon:'📚',template:{id:'starter-book',name:'Book'},fields:[F('a','Author','text','Erin Morgenstern'),F('s','Status','choice','Reading',{options:['To read','Reading'],role:'status'}),F('d','Finish by','date','2027-01-20',{role:'date'})]});
 add('checklist',{title:'To bring'});add('images',{title:'From the night',images:[]});add('widget',{type:'countdown'});
 for(const [name,icon] of [['Garnet','art:garnet:stone'],['Yarrow','art::botanical']])add('card',{preset:'info',title:name,icon,display:'row',fields:[F('m','Meaning','text','Courage')]},{section:sec,width:'full'});
 const head=label=>evaluate(l=>[...document.querySelectorAll('.muse-list-section-head')].some(h=>h.querySelector('.muse-list-section-title')?.textContent===l&&h.querySelector('.muse-list-section-icon,.muse-space-tile-icon')),label);
 for(const [theme,tag] of [['disco-damage','dark'],['nightbloom','light']]){
  await evaluate(t=>localStorage.setItem('muse.theme',t),theme);await viewport(1440,1100);
  await go(`/spaces?list=${space}`,'document.querySelectorAll(".muse-space-tile").length>=7','space');await wait(900);
  if(tag==='dark')for(const l of ['Intentions','To bring','From the night','Countdown','Materials & meaningful objects'])check(await head(l),`“${l}” has the shared header`);
  check(await evaluate(()=>document.querySelectorAll('.muse-space-tile .muse-space-art, .muse-list-section .muse-space-art').length===2),`${tag}: both material drawings show`);
  check(await evaluate(()=>[...document.querySelectorAll('.muse-space-tile-icon')].every(i=>!/[a-z]/i.test(i.textContent))),`${tag}: every header icon is drawn`);
  await shoot(`${tag}-heads`,true);
  if(tag==='dark'){
   await click('button','Change icon for Intentions');await until(()=>!!document.querySelector('.muse-space-headopts'),'header options');await shoot('dark-heads-options');
   const saved=async()=>(await rows('list_blocks',{id:note}))[0].data;
   await click('.muse-space-icon-grid button','heart');await wait(500);let r=await saved();check(r.icon==='heart'&&r.title==='Intentions'&&!!r.doc,'a Muse icon saves and the writing stays');
   await click('.muse-space-icon-grid button','Garnet');await wait(500);r=await saved();check(r.icon==='art:garnet:','an illustration saves');
   await click('.muse-space-headopts-styles [data-style=large]');await wait(600);r=await saved();check(r.head==='large','a large title saves');await shoot('dark-heads-large');
   await click('.muse-space-headopts button','Back to the default');await wait(500);r=await saved();check(!('head' in r)&&!('icon' in r),'back to the default clears both');
   await evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));await wait(300);
   // The same choices from the ⋯ menu, on a card
   await evaluate(()=>[...document.querySelectorAll('.muse-space-block')].find(b=>b.getAttribute('aria-label')==='Prosperity').querySelector('.muse-space-more').click());await wait(300);
   await click('.popover-choice','Header and icon…');await until(()=>!!document.querySelector('.muse-space-headopts'),'card header options');await click('.muse-space-headopts-styles [data-style=plain]');await wait(600);
   check((await rows('list_blocks',{list_id:space})).find(b=>b.data.title==='Prosperity').data.head==='plain'&&await evaluate(()=>!document.querySelector('[aria-label=Prosperity] .muse-space-card-head .muse-space-emoji')),'a card can show its name only');await shoot('dark-heads-card');
   await evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));await wait(300);
   await click('button','Note name: Intentions. Edit');await until(()=>!!document.querySelector('input[aria-label="Note name"]'),'rename');await setValue('input[aria-label="Note name"]','Our intentions');
   await evaluate(()=>document.querySelector('input[aria-label="Note name"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})));await wait(800);
   const r2=(await rows('list_blocks',{id:note}))[0];check(r2.data.title==='Our intentions'&&!!r2.data.doc,'a new name saves and nothing else changes');
  }
  await viewport(390,844,true);await go(`/spaces?list=${space}`,'document.querySelectorAll(".muse-space-tile").length>=7','phone');await wait(600);await shoot(`${tag}-heads-phone`,true);check(!(await overflow()),`${tag}: phone has no sideways scroll`);
 }
});
