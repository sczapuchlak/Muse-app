// Local check + screenshots for Spaces 2.0 mirrors, widgets (countdown, budget, itinerary, table) and the Project Board.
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
 const ins=(t,o)=>sql(`insert into public.${t} (${Object.keys(o).join(',')}) values (${Object.values(o).map(v=>typeof v==='object'&&v!==null?lit(JSON.stringify(v))+'::jsonb':lit(v)).join(',')})`);
 const space=crypto.randomUUID(),other=crypto.randomUUID(),page=crypto.randomUUID();
 ins('lists',{id:space,user_id:userId,title:'Portugal',preset:'project',position:0,accent:'pop',scene:'trip'});
 ins('lists',{id:other,user_id:userId,title:'Life admin',preset:'project',position:1,accent:'info'});
 ins('space_pages',{id:page,user_id:userId,list_id:space,title:'Overview',position:0});
 const F=(id,label,type,value,extra={})=>({id,label,type,value,...extra});
 const status=v=>F('status','Status','choice',v,{options:['To do','Booked','Paid'],role:'status'});
 const cards=[
  ['flight',{preset:'flight',title:'Lisbon, here we come',fields:[F('from','From','text','JFK'),F('to','To','text','LIS'),F('date','Date','date','2027-05-14'),F('departs','Departs','time','19:05'),F('cost','Cost','money','842'),status('Paid')]}],
  ['stay',{preset:'stay',title:'Casa do Largo',fields:[F('address','Address','text','Alfama, Lisbon'),F('checkin','Check-in','date','2027-05-14'),F('checkout','Check-out','date','2027-05-18'),F('cost','Cost','money','690'),status('Booked')]}],
  ['tour',{preset:'reservation',title:'Pena Palace tickets',fields:[F('date','Date','date','2027-05-17'),F('time','Time','time','09:30'),F('cost','Cost','money','40'),status('To do')]}],
  ['fado',{preset:'reservation',title:'Dinner + fado',fields:[F('date','Date','date','2027-05-15'),F('time','Time','time','20:30'),status('To do')]}],
 ];
 const ids={};let pos=0;for(const [k,d] of cards){ids[k]=crypto.randomUUID();ins('list_blocks',{id:ids[k],user_id:userId,list_id:space,kind:'card',position:pos++,width:'half',data:d});}
 const mirror=crypto.randomUUID();ins('list_blocks',{id:mirror,user_id:userId,list_id:space,page_id:page,kind:'mirror',position:0,width:'half',data:{},source_block_id:ids.flight});
 const W=(type,extra={})=>{const id=crypto.randomUUID();ins('list_blocks',{id,user_id:userId,list_id:space,page_id:page,kind:'widget',position:pos++,width:type==='budget'||type==='countdown'?'half':'full',data:{type,scope:'space',...extra}});return id;};
 W('countdown');W('budget',{budget:'3200'});const board=W('board');W('itinerary');W('table');
 for(const [theme,tag] of [['disco-damage','dark'],['nightbloom','light']]){
  await evaluate(t=>localStorage.setItem('muse.theme',t),theme);await viewport(1440,1000);
  await go(`/spaces?list=${space}&page=${page}`,'!!document.querySelector(".muse-board")','overview');await wait(600);
  if(tag==='dark')check(await evaluate(()=>document.querySelector('.muse-space-mirror')?.textContent.includes('Lisbon, here we come')),`${tag}: the mirror shows the original card`);
  if(tag==='dark')check(await evaluate(()=>document.querySelectorAll('.muse-board-lane:not([data-loose])').length===3),`${tag}: board columns come from the status choices`);
  if(tag==='dark')check(await evaluate(()=>document.querySelector('.muse-space-budget')?.textContent.includes('1,572')),`${tag}: budget adds card costs`);
  if(tag==='dark')check(await evaluate(()=>document.querySelectorAll('.muse-space-itin-day').length===4),`${tag}: itinerary has 4 days (with check-out)`);
  if(tag==='dark')check(await evaluate(()=>document.querySelectorAll('.muse-space-datatable tbody tr').length===4),`${tag}: table has one row per card (mirror counted once)`);
  await shoot(`${tag}-w1-overview`,true);
  if(tag==='dark'){
   // Move to column (the accessible way)
   await evaluate(()=>[...document.querySelectorAll('.muse-board-card-move')].find(b=>b.getAttribute('aria-label')==='Move Pena Palace tickets').click());
   await until(()=>[...document.querySelectorAll('.popover-choice')].some(b=>b.textContent.trim()==='Paid'),'move menu');
   await evaluate(()=>[...document.querySelectorAll('.popover-choice')].find(b=>b.textContent.trim()==='Paid').click());await wait(1200);
   const tour=JSON.parse(sql(`select data::text from public.list_blocks where id='${ids.tour}'`));
   check(tour.fields.find(f=>f.id==='status').value==='Paid','Move to column sets the card’s status');
   check(await evaluate(()=>[...document.querySelectorAll('.muse-board-lane')].find(l=>l.getAttribute('aria-label').startsWith('Paid')).textContent.includes('Pena Palace')),'the card shows in its new column');
   const w=JSON.parse(sql(`select data::text from public.list_blocks where id='${board}'`));
   check(Array.isArray(w.order)&&w.order.includes(ids.tour)&&w.columns.length===3,'the board saves its order and columns');
   // Reorder within the column
   await evaluate(()=>[...document.querySelectorAll('.muse-board-card-move')].find(b=>b.getAttribute('aria-label')==='Move Lisbon, here we come').click());
   await until(()=>[...document.querySelectorAll('.popover-choice')].some(b=>b.textContent.trim()==='Move down'),'move down');
   await evaluate(()=>[...document.querySelectorAll('.popover-choice')].find(b=>b.textContent.trim()==='Move down').click());await wait(1000);
   check(await evaluate(()=>{const l=[...document.querySelectorAll('.muse-board-lane')].find(l=>l.getAttribute('aria-label').startsWith('Paid'));return [...l.querySelectorAll('.muse-board-card strong')].map(s=>s.textContent).join('|')==='Pena Palace tickets|Lisbon, here we come';}),'Move down reorders within the column');
   // Edit the card through the mirror: the original changes
   await evaluate(()=>document.querySelector('.muse-space-mirror .muse-space-card').dispatchEvent(new MouseEvent('dblclick',{bubbles:true})));
   await until(()=>!!document.querySelector('.muse-card-builder input[autofocus], .muse-card-builder .muse-space-field input'),'builder via mirror');
   await setValue('.muse-card-builder .muse-space-field[data-wide] input','Lisbon via the mirror');await wait(900);
   await evaluate(()=>document.querySelector('.muse-modal-universal-close button')?.click());await wait(900);
   check(JSON.parse(sql(`select data::text from public.list_blocks where id='${ids.flight}'`)).title==='Lisbon via the mirror','editing a mirror edits the original');
   check(sql(`select count(*) from public.list_blocks where user_id='${userId}' and kind='card'`).trim()==='4','editing a mirror creates no copy');
   // Duplicate a mirror = separate card; remove a mirror = original stays
   await evaluate(()=>document.querySelector('.muse-space-mirror').closest('.muse-space-block').querySelector('.muse-space-more').click());
   await until(()=>[...document.querySelectorAll('.popover-choice')].some(b=>b.textContent.includes('Make a separate copy')),'mirror menu');
   check(await evaluate(()=>[...document.querySelectorAll('.popover-choice')].some(b=>b.textContent.includes('Go to the original'))),'a mirror offers Go to the original');
   await evaluate(()=>[...document.querySelectorAll('.popover-choice')].find(b=>b.textContent.includes('Make a separate copy')).click());await wait(1200);
   check(sql(`select count(*) from public.list_blocks where user_id='${userId}' and kind='card'`).trim()==='5','Make a separate copy adds an independent card');
   await evaluate(()=>document.querySelector('.muse-space-mirror').closest('.muse-space-block').querySelector('.muse-space-more').click());
   await until(()=>[...document.querySelectorAll('.popover-choice')].some(b=>b.textContent.includes('Remove mirror')),'remove');
   await evaluate(()=>[...document.querySelectorAll('.popover-choice')].find(b=>b.textContent.includes('Remove mirror')).click());
   await until(()=>!!document.querySelector('[id^=block-delete-] h2'),'confirm');
   check(await evaluate(()=>document.querySelector('[id^=block-delete-]').textContent.includes('original card stays')),'removing a mirror says the original stays');
   await evaluate(()=>[...document.querySelectorAll('[id^=block-delete-] .muse-button')].find(b=>b.textContent==='Remove mirror').click());await wait(1200);
   check(sql(`select count(*) from public.list_blocks where id='${mirror}'`).trim()==='0'&&sql(`select count(*) from public.list_blocks where id='${ids.flight}'`).trim()==='1','the mirror is gone; the original stays');
   // Mirror to another space through the dialog, and the original lists where else it shows
   await go(`/spaces?list=${space}`,'!!document.querySelector(".muse-space-card")','main');
   await evaluate(()=>document.querySelector('.muse-space-block .muse-space-more').click());
   await until(()=>[...document.querySelectorAll('.popover-choice')].some(b=>b.textContent.includes('Mirror to another place')),'mirror to');
   await evaluate(()=>[...document.querySelectorAll('.popover-choice')].find(b=>b.textContent.includes('Mirror to another place')).click());
   await until(()=>!!document.querySelector('#space-mirror-to select'),'dialog');await shoot('dark-w2-mirror-dialog');
   await evaluate(o=>{const s=document.querySelector('#space-mirror-to select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,o);s.dispatchEvent(new Event('change',{bubbles:true}));},other);
   await evaluate(()=>document.querySelector('.muse-mirror-form').requestSubmit());await until(()=>!!document.querySelector('#space-mirror-to [role=status]'),'mirrored');
   check(sql(`select count(*) from public.list_blocks where list_id='${other}' and kind='mirror' and source_block_id='${ids.flight}'`).trim()==='1','Mirror to another place puts a mirror in that space');
   await evaluate(()=>[...document.querySelectorAll('#space-mirror-to .muse-button')].find(b=>b.textContent==='Done').click());await wait(500);
   check(await evaluate(()=>[...document.querySelectorAll('.muse-space-mirror-tag')].some(t=>t.textContent.includes('Also shows in 1 place'))),'the original says where else it shows');
   await go(`/spaces?list=${space}&page=${page}`,'!!document.querySelector(".muse-board")','overview again');
  }
  await viewport(390,844,true);
  await go(`/spaces?list=${space}&page=${page}`,'!!document.querySelector(".muse-board")','phone overview');await wait(600);await shoot(`${tag}-w3-phone`,true);
  check(!(await evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${tag}: phone page has no sideways scroll (the board scrolls inside itself)`);
 }
 check(errors.length===0,'no page errors'+(errors.length?`: ${errors.join(' | ')}`:''));
}finally{
 socket?.close();chrome?.kill();await new Promise(r=>setTimeout(r,500));try{rmSync(directory,{recursive:true,force:true,maxRetries:5});}catch{}
 if(userId)await admin.auth.admin.deleteUser(userId).catch(()=>{});
}
