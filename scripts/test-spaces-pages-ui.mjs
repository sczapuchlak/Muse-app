// Authenticated LOCAL browser journey for Spaces 2.0 milestone 1 with a disposable account: Spaces as its own
// destination, a Trip space, pages and subpages (add, rename, content on a subpage, move, duplicate, delete), the main
// page left exactly as it was, breadcrumbs, folders (create, move a space in, browse, delete keeps the space), old
// Mindspace links redirecting, reload persistence, and iPad / phone layouts. Requires `npm run dev`.
// Run: node scripts/test-spaces-pages-ui.mjs
import assert from 'node:assert/strict';
import {loadEnvFile} from 'node:process';
import {mkdtempSync,readFileSync,existsSync,rmSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir,homedir} from 'node:os';
import {join} from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {createClient} from '@supabase/supabase-js';
loadEnvFile('.env.local');
const origin=process.env.SPACES_UI_ORIGIN??'http://localhost:3000',url=process.env.NEXT_PUBLIC_SUPABASE_URL;
for(const endpoint of [origin,url])assert.ok(['localhost','127.0.0.1'].includes(new URL(endpoint).hostname),'Disposable checks must remain local');
const shots=process.env.SPACES_UI_SHOTS??join(tmpdir(),'muse-spaces-ui');mkdirSync(shots,{recursive:true});
const options={auth:{persistSession:false,autoRefreshToken:false}},admin=createClient(url,process.env.SUPABASE_SECRET_KEY,options),must=r=>{if(r.error)throw Error(r.error.message);return r.data;};
const docker=process.env.MUSE_DOCKER_PATH||(existsSync(homedir()+'/.docker/bin/docker')?homedir()+'/.docker/bin/docker':'docker');
const sql=text=>{const r=spawnSync(docker,['exec','-i','supabase_db_muse-local','psql','-U','postgres','-d','postgres','-At','-v','ON_ERROR_STOP=1'],{input:text,encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);return r.stdout;};
const directory=mkdtempSync(join(tmpdir(),'muse-spaces-ui-'));let chrome,socket,passed=0,userId='';
const check=(cond,label)=>{assert.ok(cond,label);passed++;console.log('✓',label);};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
 const link0=must(await admin.auth.admin.generateLink({type:'invite',email:`spaces-ui-${crypto.randomUUID()}@example.test`}));userId=link0.user.id;
 const client=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,options);must(await client.auth.verifyOtp({type:'invite',token_hash:link0.properties.hashed_token}));
 sql(`update public.profiles set first_name='Sol',time_zone='UTC',time_zone_confirmed_at=now(),onboarded_at=now() where id='${userId}'`);

 chrome=spawn(process.env.CHROME_BIN??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless','--disable-gpu','--no-first-run','--hide-scrollbars','--remote-debugging-port=0',`--user-data-dir=${join(directory,'profile')}`],{stdio:'ignore'});
 const portFile=join(directory,'profile/DevToolsActivePort');for(let i=0;!existsSync(portFile)&&i<100;i++)await wait(100);
 const port=readFileSync(portFile,'utf8').split('\n')[0],targets=await fetch(`http://127.0.0.1:${port}/json/list`).then(r=>r.json());
 socket=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>socket.onopen=r);
 let id=0;const pending=new Map(),errors=[];
 socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown'){const t=m.params.exceptionDetails.exception?.description??m.params.exceptionDetails.text;if(!/negative time stamp/.test(t))errors.push(t);}
  if(m.method==='Page.javascriptDialogOpening')void send('Page.handleJavaScriptDialog',{accept:true});
  if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p.reject(Error(m.error.message));else p.resolve(m.result);}};
 const send=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});socket.send(JSON.stringify({id:key,method,params}));});
 const evaluate=async(fn,args)=>{const r=await send('Runtime.evaluate',{expression:`(${fn})(${JSON.stringify(args)})`,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value;};
 const until=async(fn,message,args,tries=300)=>{for(let i=0;i<tries;i++){if(await evaluate(fn,args).catch(()=>false))return;await wait(100);}throw Error(message);};
 const viewport=(width,height=900,touch=false)=>Promise.all([send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:touch?2:1,mobile:touch}),send('Emulation.setTouchEmulationEnabled',touch?{enabled:true,maxTouchPoints:5}:{enabled:false})]);
 const shoot=async(name,full=false)=>{await wait(500);const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:full});writeFileSync(join(shots,`${name}.png`),Buffer.from(r.data,'base64'));};
 const overflow=()=>evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1);
 const go=async(path,ready,label)=>{await evaluate(()=>{window.__old=1;}).catch(()=>{});await send('Page.navigate',{url:`${origin}${path}`});await until(new Function(`return !window.__old&&(${ready})`),label);};
 const setValue=(selector,value)=>evaluate(({selector,value})=>{const t=document.querySelector(selector);if(!t)throw Error('missing '+selector);const proto=t instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(t,value);t.dispatchEvent(new Event('input',{bubbles:true}));},{selector,value});
 const enter=selector=>evaluate(selector=>{const t=document.querySelector(selector);t.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));const f=t.closest('form');if(f&&t.tagName==='INPUT'&&!t.classList.contains('muse-inline-input'))f.requestSubmit();},selector);
 const click=(selector,text)=>evaluate(({selector,text})=>{const b=[...document.querySelectorAll(selector)].find(x=>(text==null||x.textContent.trim()===text||x.getAttribute('aria-label')===text)&&!x.disabled);if(!b)throw Error('missing '+selector+' '+text);b.click();},{selector,text});
 const q=new URLSearchParams();const param=k=>evaluate(k=>new URLSearchParams(location.search).get(k),k);
 const lit=v=>v===null?'null':`'${String(v).replace(/'/g,"''")}'`;
 const rows=async(table,filter={})=>{const where=[`user_id='${userId}'`,...Object.entries(filter).map(([k,v])=>v===null?`${k} is null`:`${k}=${lit(v)}`)].join(' and ');const out=sql(`select coalesce(json_agg(t),'[]') from public.${table} t where ${where}`).trim();return JSON.parse(out||'[]');};
 await send('Page.enable');await send('Runtime.enable');await send('DOM.enable');await viewport(1440,1000);
 const magic=must(await admin.auth.admin.generateLink({type:'magiclink',email:link0.user.email}));
 await send('Page.navigate',{url:`${origin}/auth/confirm?token_hash=${magic.properties.hashed_token}&type=email&next=/`});await until(()=>location.pathname==='/'&&!!document.querySelector('main'),'signed in');

 // ---- Navigation: Spaces and Sticky Notes are separate destinations ----
 await go('/spaces','!!document.querySelector(".muse-lists")&&!/Loading your spaces/.test(document.body.textContent)','Spaces library');
 const nav=await evaluate(()=>[...document.querySelectorAll('nav a')].map(a=>[a.textContent.trim(),a.getAttribute('href')]));
 check(nav.some(([t,h])=>t.includes('Spaces')&&h==='/spaces')&&nav.some(([t,h])=>t.includes('Sticky Notes')&&h==='/notes'),'the sidebar has Spaces and Sticky Notes');
 check(!nav.some(([t])=>t==='Mindspace'),'Mindspace is no longer a destination');
 check(await evaluate(()=>document.querySelector('h1')?.textContent==='Spaces'),'Spaces has its own page title');

 // ---- A Trip space ----
 await click('button[aria-label="New space"]');await until(()=>!!document.querySelector('#list-new-title'),'new space form');
 await setValue('#list-new-title','Portugal');await click('.muse-lists-start input[value="starter:trip"]');await click('#lists-new button[type=submit]');
 await until(()=>new URLSearchParams(location.search).get('list')&&!!document.querySelector('.muse-list-hero'),'space opens');
 const listId=await param('list');
 const mainBefore={sections:(await rows('list_sections',{list_id:listId})).length,blocks:(await rows('list_blocks',{list_id:listId})).length,items:(await rows('list_items',{list_id:listId})).length};
 check(mainBefore.sections===8&&(await rows('list_sections',{list_id:listId})).every(s=>s.page_id===null),'a new space keeps everything on its main page');
 check(await evaluate(()=>!document.querySelector('.muse-space-tree')),'no page tree until the space has pages');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-space-crumbs li')].map(l=>l.textContent.trim()).join('/')==='Spaces/Portugal'),'breadcrumbs: Spaces › Portugal');
 await shoot('01-space-main');

 // ---- Add a page, rename it ----
 await click('.muse-space-addmenu',null);await until(()=>!!document.querySelector('[data-add=page]'),'add menu opens');await click('[data-add=page]',null);
 await until(()=>!!new URLSearchParams(location.search).get('page')&&!!document.querySelector('.muse-page-hero'),'new page opens');
 const itinerary=await param('page');
 await click('.muse-page-hero button.muse-list-title');await until(()=>!!document.querySelector('.muse-page-hero input.muse-inline-input'),'rename field');
 await setValue('.muse-page-hero input.muse-inline-input','Itinerary');await enter('.muse-page-hero input.muse-inline-input');
 await until(()=>document.querySelector('.muse-page-hero .muse-list-title')?.textContent==='Itinerary','renamed');
 check((await rows('space_pages',{id:itinerary}))[0]?.title==='Itinerary','the page is saved with its new name');
 check(await evaluate(()=>!!document.querySelector('.muse-space-tree [role=tree]')),'the page tree appears beside the page');

 // ---- Subpages from the tree ----
 const addSub=async(title)=>{
  const before=await param('page');
  await click('.muse-space-tree-wide button',`Add a subpage to Itinerary`);
  await until(()=>!!document.querySelector('.muse-space-tree-wide input.muse-space-tree-rename'),'tree rename');
  await setValue('.muse-space-tree-wide input.muse-space-tree-rename',title);await enter('.muse-space-tree-wide input.muse-space-tree-rename');
  await until(t=>[...document.querySelectorAll('.muse-space-tree-wide .muse-space-tree-name')].some(n=>n.textContent===t),'subpage named',title);
  await until(b=>new URLSearchParams(location.search).get('page')!==b,'url moves to the new page',before);
  return param('page');
 };
 const lisbon=await addSub('Lisbon');const sintra=await addSub('Sintra');
 await new Promise(r=>setTimeout(r,800));const sub=await rows('space_pages',{id:lisbon});
 check(sub[0]?.parent_id===itinerary,'a subpage lives under its parent');
 check(await evaluate(()=>document.querySelector('.muse-space-tree-wide [data-current] .muse-space-tree-name')?.textContent==='Sintra'),'the new subpage is the one shown');

 // ---- Content on a subpage stays on that subpage ----
 await go(`/spaces?list=${listId}&page=${lisbon}`,'!!document.querySelector(".muse-page-hero")','Lisbon');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-space-crumbs li')].map(l=>l.textContent.trim()).join('/')==='Spaces/Portugal/Itinerary/Lisbon'),'breadcrumbs: Spaces › Portugal › Itinerary › Lisbon');
 await click('.muse-space-addmenu',null);await until(()=>!!document.querySelector('[data-add=section]'),'add menu');await click('[data-add=section]',null);
 await until(()=>!!document.querySelector('input[aria-label="New section name"]'),'section name');await setValue('input[aria-label="New section name"]','Food');
 await evaluate(()=>document.querySelector('.muse-space-addmenu-section').requestSubmit());
 await until(()=>[...document.querySelectorAll('.muse-list-section-title')].some(t=>t.textContent==='Food'),'section added');
 await setValue('.muse-list-section input[aria-label="Add an item"]','Pastéis de nata');await enter('.muse-list-section input[aria-label="Add an item"]');
 await until(()=>/Pastéis de nata/.test(document.querySelector('.muse-list-items')?.textContent??''),'item added');
 await wait(800);
 const food=(await rows('list_sections',{list_id:listId})).find(s=>s.title==='Food'),nata=(await rows('list_items',{list_id:listId})).find(i=>i.title==='Pastéis de nata');
 check(food?.page_id===lisbon&&nata?.page_id===lisbon&&nata.section_id===food.id,'a section and its item save to the subpage');
 await viewport(1366,1024);await shoot('02-ipad-landscape-subpage');
 await viewport(1024,1366);await shoot('03-ipad-portrait-subpage');check(!(await overflow()),'iPad portrait has no sideways scroll');
 await viewport(1440,1000);

 // ---- The main page is exactly as it was ----
 await click('.muse-space-crumbs button','Portugal');
 await until(()=>!new URLSearchParams(location.search).get('page')&&!!document.querySelector('.muse-list-hero:not(.muse-page-hero)'),'main page');
 check(await evaluate(()=>![...document.querySelectorAll('.muse-list-section-title')].some(t=>t.textContent==='Food')),'subpage content never shows on the main page');
 check(await evaluate(()=>document.querySelectorAll('.muse-list-sections > .muse-list-section').length)===8,'the main page still shows its 8 sections');
 check(await evaluate(()=>document.querySelectorAll('.muse-space-subpage').length)===1,'the main page lists its top-level page as a card');
 await shoot('04-main-with-tree');

 // ---- Move, duplicate, delete ----
 await go(`/spaces?list=${listId}&page=${sintra}`,'!!document.querySelector(".muse-page-hero")','Sintra');
 await click('.muse-page-hero button','Options for Sintra');await until(()=>!!document.querySelector('#page-menu-'+CSS.escape(new URLSearchParams(location.search).get('page'))),'page menu');
 await click('.popover-choice','Move to…');await until(()=>!!document.querySelector('#page-move'),'move dialog');
 check(await evaluate(()=>![...document.querySelectorAll('#page-move .muse-space-move-option')].some(o=>o.textContent.trim()==='Sintra')),'a page is never offered as its own new home');
 await evaluate(()=>[...document.querySelectorAll('#page-move .muse-space-move-option')].find(o=>/Top level/.test(o.textContent)).querySelector('input').click());
 await click('#page-move button','Move here');await wait(800);
 check((await rows('space_pages',{id:sintra}))[0]?.parent_id===null,'Move to… puts it at the top level');
 await click('.muse-page-hero button','Options for Sintra');await wait(200);await click('.popover-choice','Duplicate page');
 await until(()=>document.querySelector('.muse-page-hero .muse-list-title')?.textContent==='Sintra copy','duplicate opens');
 const copyId=await param('page');
 await click('.muse-page-hero button','Options for Sintra copy');await wait(200);await click('.popover-choice','Delete page…');
 await until(()=>!!document.querySelector('#page-delete'),'delete dialog');await click('#page-delete button','Delete page');await wait(800);
 check((await rows('space_pages',{id:copyId})).length===0,'Delete page removes the page');
 // Deleting a parent takes its subpages and their content (after the dialog said so).
 await go(`/spaces?list=${listId}&page=${itinerary}`,'!!document.querySelector(".muse-page-hero")','Itinerary');
 await click('.muse-page-hero button','Options for Itinerary');await wait(200);await click('.popover-choice','Delete page…');
 await until(()=>!!document.querySelector('#page-delete'),'delete dialog');
 check(await evaluate(()=>/1 subpage, 1 section, .*1 item/.test(document.querySelector('#page-delete p')?.textContent??'')),'the dialog says what goes with it');
 await click('#page-delete button','Delete page');await wait(900);
 check((await rows('space_pages',{list_id:listId})).map(p=>p.title).join()==='Sintra','the parent and its subpage are gone; the other page stays');
 check(!(await rows('list_items',{list_id:listId})).some(i=>i.title==='Pastéis de nata'),'their content went with them');
 const mainAfter={sections:(await rows('list_sections',{list_id:listId})).length,blocks:(await rows('list_blocks',{list_id:listId})).length,items:(await rows('list_items',{list_id:listId})).length};
 check(JSON.stringify(mainAfter)===JSON.stringify(mainBefore),'the main page has exactly what it had before pages were added');

 // ---- Folders ----
 await go('/spaces','!!document.querySelector(".muse-lists-grid")','library');
 await click('button[aria-label="New folder"]');await until(()=>!!document.querySelector('.muse-space-folder input'),'folder name');
 await setValue('.muse-space-folder input','Travel');await enter('.muse-space-folder input');
 await until(()=>/Travel/.test(document.querySelector('.muse-space-folders')?.textContent??''),'folder appears');
 await click('.muse-lists-card button','More for Portugal');await wait(250);await click('.muse-lists-menu button','Travel');await wait(700);
 const folder=(await rows('space_folders'))[0];
 check((await rows('lists',{id:listId}))[0].folder_id===folder.id,'Move to folder saves');
 check(await evaluate(()=>![...document.querySelectorAll('.muse-lists-grid .muse-lists-card strong')].some(s=>s.textContent==='Portugal')),'a space in a folder leaves the loose library');
 check(await evaluate(()=>/1 space/.test(document.querySelector('.muse-space-folder')?.textContent??'')),'the folder tile counts it');
 await shoot('05-library-folders');
 await click('.muse-space-folder-open');await until(()=>new URLSearchParams(location.search).get('folder')&&!!document.querySelector('.muse-space-folder-hero'),'folder opens');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-lists-card strong')].some(s=>s.textContent==='Portugal')),'the folder shows its space');
 await click('.muse-lists-card-open');await until(()=>!!document.querySelector('.muse-list-hero'),'space from folder');
 check(await evaluate(()=>[...document.querySelectorAll('.muse-space-crumbs li')].map(l=>l.textContent.trim()).join('/')==='Spaces/Travel/Portugal'),'breadcrumbs include the folder');
 await click('.muse-space-crumbs button','Travel');await until(()=>!!document.querySelector('.muse-space-folder-hero'),'back to folder');
 await click('.muse-space-folder-hero button','Delete');await until(()=>!!document.querySelector('#folder-delete'),'folder delete dialog');
 await click('#folder-delete button','Delete folder');await wait(800);
 check((await rows('lists',{id:listId})).length===1&&(await rows('lists',{id:listId}))[0].folder_id===null,'deleting a folder keeps its space');

 // ---- Old Mindspace links, reload, phone ----
 await go(`/notes?view=lists&list=${listId}`,'location.pathname==="/spaces"&&!!document.querySelector(".muse-list-hero")','old link');
 check(await param('list')===listId,'an old Mindspace › Spaces link opens the same space at /spaces');
 await go(`/spaces?list=${listId}&page=${sintra}`,'!!document.querySelector(".muse-page-hero")','reload');
 check(await evaluate(()=>document.querySelector('.muse-page-hero .muse-list-title')?.textContent==='Sintra'),'a page link survives a reload');
 await viewport(390,844,true);await go(`/spaces?list=${listId}&page=${sintra}`,'!!document.querySelector(".muse-page-hero")','phone');
 check(await evaluate(()=>getComputedStyle(document.querySelector('.muse-space-tree-fold')).display!=='none'&&getComputedStyle(document.querySelector('.muse-space-tree-wide')).display==='none'),'on a phone the tree folds into one Pages button');
 check(!(await overflow()),'the phone page has no sideways scroll');
 await shoot('06-phone-subpage');
 await click('.muse-space-tree-fold summary');await wait(300);await shoot('07-phone-tree-open');
 await go('/notes','!!document.querySelector("h1")','sticky notes');
 check(await evaluate(()=>document.querySelector('h1')?.textContent==='Sticky Notes'&&!document.querySelector('[aria-label="Mindspace views"]')),'Sticky Notes has no Spaces tab');
 check(errors.length===0,'no page errors'+(errors.length?`: ${errors.join(' | ')}`:''));
 console.log(`\n${passed} checks passed. Screenshots: ${shots}`);
}finally{
 socket?.close();chrome?.kill();await new Promise(r=>setTimeout(r,500));try{rmSync(directory,{recursive:true,force:true,maxRetries:5});}catch{}
 if(userId)await admin.auth.admin.deleteUser(userId).catch(()=>{});
}
