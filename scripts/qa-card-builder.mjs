// Local check + screenshots for the Spaces 2.0 card builder: parts (table, checklist, writing), roles, privacy, option colours.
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
 const space=crypto.randomUUID();ins('lists',{id:space,user_id:userId,title:'Portugal',preset:'project',position:0,accent:'pop',scene:'trip',description:'May 14 – 22'});
 const card={preset:'stay',title:'Casa do Largo',icon:'home',display:'card',aside:'checkin',fields:[
  {id:'address',label:'Address',type:'location',value:'Largo do Chafariz de Dentro 1, Lisbon'},{id:'checkin',label:'Check-in',type:'date',value:'2027-05-14'},{id:'checkout',label:'Check-out',type:'date',value:'2027-05-18'},
  {id:'cost',label:'Cost',type:'money',value:'612',role:'cost',sensitive:true},{id:'conf',label:'Confirmation',type:'text',value:'HX-4471',sensitive:true},
  {id:'status',label:'Status',type:'choice',value:'Booked',options:['Idea','Booked','Paid'],role:'status',colors:{Booked:{kind:'gradient',gradient:{colors:['#22d3ee','#a855f7'],angle:135}}}},
  {id:'vibe',label:'Vibe',type:'tags',value:'Alfama, Rooftop',options:['Alfama','Rooftop','Quiet']},{id:'rating',label:'Rating',type:'rating',value:'4'}],
  look:{border:{kind:'gradient',gradient:{colors:['#f472b6','#f59e0b'],angle:180}},placement:'left',iconBg:{kind:'gradient',gradient:{colors:['#f59e0b','#ef4444'],angle:135}}},
  parts:[{id:'p1',kind:'table',title:'Rooms',columns:[{id:'c1',label:'Room'},{id:'c2',label:'Bed'},{id:'c3',label:'Who'}],rows:[{id:'r1',cells:{c1:'Main',c2:'King',c3:'Us'}},{id:'r2',cells:{c1:'Loft',c2:'Twin',c3:'Mara'}}]},
   {id:'p2',kind:'checklist',title:'Before we go',width:'half',items:[{id:'i1',text:'Send passport details',done:true},{id:'i2',text:'Ask about late check-in',done:false}]},
   {id:'p3',kind:'text',title:'Notes',width:'half',doc:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Ring the blue door. Breakfast on the terrace from 8.'}]}]}}]};
 const blk=crypto.randomUUID();ins('list_blocks',{id:blk,user_id:userId,list_id:space,kind:'card',position:0,data:card});
 for(const [theme,tag] of [['disco-damage','dark'],['nightbloom','light']]){
  await evaluate(t=>localStorage.setItem('muse.theme',t),theme);
  await viewport(1440,1000);
  await go(`/spaces?list=${space}`,'!!document.querySelector(".muse-space-card")','space');
  check(await evaluate(()=>!!document.querySelector('.muse-card-parts .muse-card-table')&&document.querySelectorAll('.muse-card-part').length===3),`${tag}: card shows its table, checklist and notes`);
  await shoot(`${tag}-1-card`,true);
  await evaluate(()=>document.querySelector('.muse-space-card').dispatchEvent(new MouseEvent('dblclick',{bubbles:true})));
  await until(()=>!!document.querySelector('.muse-card-builder'),'builder opens');
  check(await evaluate(()=>document.querySelectorAll('.muse-card-builder-view').length===3),`${tag}: builder previews compact, expanded, detail`);
  await shoot(`${tag}-2-builder`);
  await evaluate(()=>{const s=document.querySelector('.muse-card-builder-side');s.scrollTop=s.scrollHeight*0.55;});await shoot(`${tag}-3-builder-content`);
  await evaluate(()=>{const s=document.querySelector('.muse-card-builder-side');s.scrollTop=s.scrollHeight;});await shoot(`${tag}-4-builder-look`);
  if(tag==='dark'){
   await click('.muse-card-table-edit .muse-card-part-more','Add a row');
   await setValue('.muse-card-table-edit tbody tr:last-child td:first-child input','Sofa bed');
   await evaluate(()=>document.querySelector('.muse-card-table-edit tbody tr:last-child td:first-child input').dispatchEvent(new FocusEvent('blur')));
   await click('.muse-card-part-add-btn','Checklist');
   await wait(1500);
   const saved=JSON.parse(sql(`select data::text from public.list_blocks where id='${blk}'`));
   check(saved.parts.find(p=>p.id==='p1').rows.some(r=>Object.values(r.cells).includes('Sofa bed')),'a new table row saves');
   check(saved.parts.length===4&&saved.parts[3].kind==='checklist','adding a checklist part saves');
   check(saved.fields.find(f=>f.id==='cost').sensitive===true&&saved.fields.find(f=>f.id==='status').colors.Booked.kind==='gradient','roles, privacy and option colours survive a save');
  }
  await evaluate(()=>document.querySelector('.muse-modal-universal-close button')?.click());await until(()=>!document.querySelector('.muse-card-builder'),'builder closes');
  await click('.muse-space-addmenu',null);await until(()=>!!document.querySelector('[data-add=card]'),'add menu');await shoot(`${tag}-7-add-menu`);
  await click('[data-add=card]',null);await until(()=>!!document.querySelector('.muse-card-lib-item'),'library');
  check(await evaluate(()=>document.querySelectorAll('.muse-card-lib-cats button').length===11),`${tag}: library has favourites, my cards, recent + 8 categories`);
  await click('.muse-card-lib-cats button',null);
  await evaluate(()=>[...document.querySelectorAll('.muse-card-lib-cats button')].find(b=>b.textContent.startsWith('Personal Growth')).click());await wait(200);
  await evaluate(()=>document.querySelectorAll('.muse-card-lib-item')[1].click());await shoot(`${tag}-8-library-growth`);
  await setValue('.muse-card-lib-search input','ritual');await wait(200);
  check(await evaluate(()=>[...document.querySelectorAll('.muse-card-lib-item strong')].some(x=>x.textContent==='Ritual')),`${tag}: search finds Ritual`);
  await evaluate(()=>document.querySelector('.muse-card-lib-star').click());
  await evaluate(()=>{document.querySelector('.muse-card-lib-item').click();});await click('.muse-card-lib-foot .button-primary','Add card');
  await until(()=>!!document.querySelector('.muse-card-builder'),'starter opens in the builder');
  check(await evaluate(()=>document.querySelector('.muse-card-builder .muse-kicker').textContent.includes('Ritual')),`${tag}: the Ritual starter opens in the builder`);
  await shoot(`${tag}-9-starter-builder`);
  await evaluate(()=>document.querySelector('.muse-modal-universal-close button')?.click());await wait(800);
  await viewport(390,844,true);
  await go(`/spaces?list=${space}`,'!!document.querySelector(".muse-space-card")','phone space');await shoot(`${tag}-5-phone-card`,true);check(!(await overflow()),`${tag}: phone card has no sideways scroll`);
  await evaluate(()=>document.querySelector('.muse-space-card').dispatchEvent(new MouseEvent('dblclick',{bubbles:true})));
  await until(()=>!!document.querySelector('.muse-card-builder'),'phone builder');await shoot(`${tag}-6-phone-builder`);
  await evaluate(()=>document.querySelector('.muse-modal-universal-close button')?.click());await wait(500);
  await click('.muse-space-addmenu',null);await until(()=>!!document.querySelector('[data-add=card]'),'phone add menu');await click('[data-add=card]',null);
  await until(()=>!!document.querySelector('.muse-card-lib-item'),'phone library');await shoot(`${tag}-10-phone-library`);
  check(await evaluate(()=>[...document.querySelectorAll('.muse-card-part[data-width=half]')].every(p=>p.getBoundingClientRect().width>250)),`${tag}: half parts stack full width on a phone`);
 }
 check(errors.length===0,'no page errors'+(errors.length?`: ${errors.join(' | ')}`:''));
}finally{
 socket?.close();chrome?.kill();await new Promise(r=>setTimeout(r,500));try{rmSync(directory,{recursive:true,force:true,maxRetries:5});}catch{}
 if(userId)await admin.auth.admin.deleteUser(userId).catch(()=>{});
}
