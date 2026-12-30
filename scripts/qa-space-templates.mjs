// Local check + screenshots for Spaces 2.0 section and page templates (save, add from, independence, library shelf).
import assert from 'node:assert/strict';
import {isDeepStrictEqual as same} from 'node:util';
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
 const coven=crypto.randomUUID(),home=crypto.randomUUID(),gather=crypto.randomUUID(),materials=crypto.randomUUID(),intent=crypto.randomUUID(),mats=crypto.randomUUID();
 ins('lists',{id:coven,user_id:userId,title:'The Coven',preset:'project',position:0,accent:'pop',scene:'moonlit'});
 ins('lists',{id:home,user_id:userId,title:'Life admin',preset:'project',position:1,accent:'info'});
 ins('space_pages',{id:gather,user_id:userId,list_id:coven,title:'November gathering',icon:'🌙',position:0});
 ins('space_pages',{id:materials,user_id:userId,list_id:coven,parent_id:gather,title:'Materials',position:0});
 ins('list_sections',{id:intent,user_id:userId,list_id:coven,page_id:gather,title:'Intentions',position:0,accent:'pop'});
 ins('list_sections',{id:mats,user_id:userId,list_id:coven,page_id:materials,title:'On the altar',position:0});
 const F=(id,label,type,value,extra={})=>({id,label,type,value,...extra});
 const look={bg:{kind:'gradient',gradient:{colors:['#7b2ff7','#f107a3'],angle:135}},border:{kind:'solid',color:'#ffd166'},iconBg:{kind:'gradient',gradient:{colors:['#ffd166','#f107a3'],angle:45}}};
 const word=crypto.randomUUID(),far=crypto.randomUUID(),mirror=crypto.randomUUID(),list=crypto.randomUUID(),cand=crypto.randomUUID();
 ins('list_blocks',{id:word,user_id:userId,list_id:coven,page_id:gather,section_id:intent,kind:'card',position:0,width:'half',data:{preset:'custom',title:'Release',template:{id:'starter-guiding-word',name:'Guiding word'},look,fields:[F('meaning','Meaning','text','Let go of what is finished'),F('status','Status','choice','Doing',{options:['To do','Doing','Done'],role:'status'})]}});
 ins('list_blocks',{id:far,user_id:userId,list_id:home,kind:'card',position:0,width:'half',data:{preset:'custom',title:'Moon calendar',fields:[F('next','Next full moon','date','2026-12-04',{role:'date'})]}});
 ins('list_blocks',{id:mirror,user_id:userId,list_id:coven,page_id:gather,section_id:intent,kind:'mirror',position:1,width:'half',data:{},source_block_id:far});
 ins('list_blocks',{id:list,user_id:userId,list_id:coven,page_id:materials,section_id:mats,kind:'checklist',position:0,width:'full',data:{}});
 ins('list_items',{id:cand,user_id:userId,list_id:coven,page_id:materials,section_id:mats,block_id:list,title:'White candle',position:0,completed_at:new Date().toISOString(),completed_on:'2026-11-13'});
 const before=sql(`select count(*) from public.list_blocks where list_id='${coven}'`).trim();
 const menuOf=async(label,act)=>{await click('button',`Options for ${label}`);await until(a=>!!document.querySelector(`[data-act="${a}"]`),`menu for ${label}`,act);await click(`[data-act="${act}"]`);};
 const saveAs=async(name,everything)=>{await until(()=>!!document.querySelector('#space-save-piece input[type=text],#space-save-piece input:not([type])'),'save dialog');
  await setValue('#space-save-piece label.muse-space-field input',name);if(everything)await evaluate(()=>document.querySelectorAll('#space-save-piece input[name=piece-filled]')[1].click());
  await evaluate(()=>document.querySelector('#space-save-piece form').requestSubmit());await until(()=>!!document.querySelector('#space-save-piece [data-saved]'),'saved');};
 for(const [theme,tag] of [['disco-damage','dark'],['nightbloom','light']]){
  await evaluate(t=>localStorage.setItem('muse.theme',t),theme);await viewport(1440,1000);
  await go(`/spaces?list=${coven}&page=${gather}`,'!!document.querySelector(".muse-space-card, .muse-space-mirror")','gathering page');await wait(500);
  if(tag==='dark'){
   await menuOf('Intentions','save-template');await shoot(`${tag}-t1-save-section`);await saveAs('Gathering intentions',false);
   const t=(await rows('space_templates',{kind:'section'}))[0];
   check(t&&t.filled===false&&t.payload.sections.length===1,'a section saves as a layout-only template');
   const tc=t.payload.blocks.find(b=>b.id===word);check(tc.data.title===''&&tc.data.fields[0].value===''&&same(tc.data.look,look),'the template keeps fields, gradient and border, not what was written');
   const tm=t.payload.blocks.find(b=>b.id===mirror);check(tm.kind==='card'&&!tm.sourceId,'a mirror of a card elsewhere is saved as its own card');
   await click('#space-save-piece button','Done');await wait(300);
   await menuOf('November gathering','save-template');await saveAs('Coven gathering',true);await click('#space-save-piece button','Done');
   const p=(await rows('space_templates',{kind:'page'}))[0];
   check(p&&p.filled&&p.payload.pages.length===2&&p.payload.items.length===1&&p.payload.items[0].completed_at===undefined&&p.payload.items[0].completedAt===null,'a page saves with its subpage, content and checklist (ticks cleared)');
   // Use them in another space
   await go(`/spaces?list=${home}`,'!!document.querySelector(".muse-space-addmenu")','life admin');
   await click('.muse-space-addmenu');await until(()=>!!document.querySelector('[data-add=template]'),'add menu');await click('[data-add=template]');
   await until(()=>document.querySelectorAll('#space-use-piece .muse-space-piece-list li').length===2,'two templates offered');await shoot(`${tag}-t2-use`);
   check(true,'+ Add → From a template lists both templates');
   await evaluate(()=>[...document.querySelectorAll('#space-use-piece li')].find(li=>li.textContent.includes('Coven gathering')).querySelector('.muse-button').click());
   await until(()=>new URLSearchParams(location.search).get('page'),'went to the new page');
   const np=await rows('space_pages',{list_id:home});check(np.length===2&&np.every(x=>![gather,materials].includes(x.id)),'the page template made a new page and subpage with new ids');
   const nb=await rows('list_blocks',{list_id:home});check(nb.some(b=>b.kind==='card'&&b.data.title==='Release'&&b.id!==word),'content came along as a fresh card');
   check(!nb.some(b=>b.kind==='mirror'),'nothing made from the template is live-linked');
   const ni=await rows('list_items',{list_id:home});check(ni.length===1&&ni[0].completed_at===null&&ni[0].id!==cand,'checklist items come along unticked');
   await shoot(`${tag}-t3-made-page`,true);
   // Section template on the main page
   await go(`/spaces?list=${home}`,'!!document.querySelector(".muse-space-addmenu")','life admin main');
   await click('.muse-space-addmenu');await until(()=>!!document.querySelector('[data-add=template]'),'add menu');await click('[data-add=template]');
   await until(()=>!!document.querySelector('#space-use-piece li'),'templates');
   await evaluate(()=>[...document.querySelectorAll('#space-use-piece li')].find(li=>li.textContent.includes('Gathering intentions')).querySelector('.muse-button').click());await wait(1200);
   const ns=await rows('list_sections',{list_id:home,page_id:null});check(ns.some(x=>x.title==='Intentions'),'the section template adds a section here');
   const sc=(await rows('list_blocks',{list_id:home,page_id:null})).find(b=>b.kind==='card'&&b.data.template?.name==='Guiding word');
   check(sc&&sc.data.title===''&&same(sc.data.look,look),'its card arrives empty, with the saved gradient and border');
   // Independence: edit the copy, the template and the original stay put
   sql(`update public.list_blocks set data=jsonb_set(data,'{title}','"Changed copy"') where id='${sc.id}'`);
   const t2=(await rows('space_templates',{kind:'section'}))[0];check(t2.payload.blocks.find(b=>b.id===word).data.title==='','editing a copy never changes the template');
   check(sql(`select data->>'title' from public.list_blocks where id='${word}'`).trim()==='Release'&&sql(`select count(*) from public.list_blocks where list_id='${coven}'`).trim()===before,'the original section is untouched');
  }
  // Library shelf
  await go('/spaces','!!document.querySelector(".muse-lists-scopes")','library');
  await until(()=>{const b=[...document.querySelectorAll('.muse-lists-scopes button')].find(b=>b.textContent.startsWith('Templates'));b.click();return b.getAttribute('aria-pressed')==='true';},'templates tab');
  await until(()=>document.querySelectorAll('.muse-space-piece-shelf li').length===2,'shelf');
  if(tag==='dark')check(true,'the library’s Templates tab lists section and page templates');
  await shoot(`${tag}-t4-shelf`,true);
  await viewport(390,844,true);
  await go(`/spaces?list=${home}`,'!!document.querySelector(".muse-space-addmenu")','phone');
  await click('.muse-space-addmenu');await until(()=>!!document.querySelector('[data-add=template]'),'add menu');await click('[data-add=template]');
  await until(()=>!!document.querySelector('#space-use-piece li'),'phone templates');await shoot(`${tag}-t5-phone-use`);
  check(!(await overflow()),`${tag}: phone has no sideways scroll`);
 }
 check(!errors.length,'no page errors'+(errors.length?': '+errors.join(' | '):''));
 console.log(`\n${passed} checks passed. Screenshots: ${shots}`);
}finally{
 socket?.close();chrome?.kill();await new Promise(r=>setTimeout(r,500));try{rmSync(directory,{recursive:true,force:true,maxRetries:5});}catch{}
 if(userId)await admin.auth.admin.deleteUser(userId).catch(()=>{});
}
