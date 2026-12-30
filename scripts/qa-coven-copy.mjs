// Local dry run: copy a real Inner Compass experience (snapshot + photos from COVEN_DIR, never committed) into a space, through the real New space flow; side-by-side screenshots.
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
 const go=async(path,ready,label,_x,tries=300)=>{await evaluate(()=>{window.__old=1;}).catch(()=>{});await send('Page.navigate',{url:`${origin}${path}`});await until(new Function(`return !window.__old&&(${ready})`),label,undefined,tries);};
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
 const dir=process.env.COVEN_DIR;assert.ok(dir,'COVEN_DIR (a folder with coven-prod-snapshot.json and coven-photos/) is required');
 const snap=JSON.parse(readFileSync(join(dir,'coven-prod-snapshot.json'),'utf8')).rows[0].snap;
 const old=snap.experience.user_id,swap=v=>JSON.parse(JSON.stringify(v).split(old).join(userId));
 const e=swap(snap.experience),mods=swap(snap.modules),col=swap(snap.collection);
 // Photos: the same files, under this test user's folder.
 for(const f of ['a901b6fc-2f9d-50d1-4e1e-175e5b2ff52c','a759d63a-f440-ff64-2313-a6126f93ee7e'])for(const x of ['.jpg','.thumb.jpg'])
  must(await admin.storage.from('constellation-images').upload(`${userId}/${e.id}/${f}${x}`,readFileSync(join(dir,'coven-photos',f+x)),{contentType:'image/jpeg',upsert:true}));
 const row=o=>Object.fromEntries(Object.entries(o).filter(([k])=>!['created_at','updated_at'].includes(k)));
 const put=async(t,r)=>must(await admin.from(t).insert(r));
 await put('inner_experience_collections',row(col));await put('inner_experiences',row(e));
 for(const m of mods)await put('inner_modules',row(m));
 await put('inner_collection_experiences',{user_id:userId,collection_id:col.id,experience_id:e.id,position:0});
 const fingerprint=()=>sql(`select md5(coalesce((select row_to_json(x)::text from public.inner_experiences x where id='${e.id}'),'')||coalesce((select json_agg(m order by m.position)::text from public.inner_modules m where experience_id='${e.id}'),''))`).trim();
 const before=fingerprint();
 await evaluate(t=>localStorage.setItem('muse.theme',t),process.env.COVEN_THEME??'nightbloom');
 for(const [w,h,tag] of [[1440,1000,'desk']]){
  await viewport(w,h);
  await go(`/envision?view=inner-compass&realm=experiences&experience=${e.id}`,`document.body.textContent.includes(${JSON.stringify(e.title)})&&document.querySelectorAll('img').length>0`,'experience page',undefined,900);await wait(2500);
  await shoot(`coven-a-original-${tag}`,true);
 }
 // The real flow: New space → Or copy in an Inner Compass experience → The Coven
 await go('/spaces','!!document.querySelector(".muse-lists-new")','library');
 await until(()=>{document.querySelector('.muse-lists-new').click();return !!document.querySelector('#lists-new');},'new space dialog');
 await until(id=>!!document.querySelector(`input[value="experience:${id}"]`),'experience offered',e.id);
 check(true,'New space offers the experience');
 await evaluate(id=>document.querySelector(`input[value="experience:${id}"]`).click(),e.id);
 await setValue('#list-new-title','The Coven');await shoot('coven-b-new-space');
 await evaluate(()=>document.querySelector('.muse-lists-new-form').requestSubmit());
 await until(()=>!!new URLSearchParams(location.search).get('page'),'opened the new page',undefined,600);
 await until(()=>document.querySelectorAll('.muse-space-tile').length>=4&&[...document.querySelectorAll('img')].some(i=>i.complete&&i.naturalWidth>0),'page drawn',undefined,300);await wait(2500);
 await shoot('coven-c-space-desk',true);
 const list=(await rows('lists',{title:'The Coven'}))[0];check(!!list&&list.section_columns===2,'a new space “The Coven”, sections in two columns');
 const pages=await rows('space_pages',{list_id:list.id});check(pages.length===1&&pages[0].title===e.title,'the experience is its first page');
 const secs=await rows('list_sections',{list_id:list.id});check(secs.length>=1&&secs.length<=mods.length,'modules with several things are sections; single ones are their own tiles');
 const blocks=await rows('list_blocks',{list_id:list.id});const text=JSON.stringify(blocks)+JSON.stringify(secs)+JSON.stringify(pages);
 const words=[];const walk=(v,k='')=>{if(typeof v==='string'){if(k==='name'&&/\.(jpe?g|png|webp|gif|heic)$/i.test(v))return;if(v.trim()&&!['id','path','thumbnailPath','mime','refKey','category','kind','alt','type','createdOn','date'].includes(k))words.push(v.trim());return;}if(Array.isArray(v))return v.forEach(x=>walk(x,k));if(v&&typeof v==='object')for(const [kk,x] of Object.entries(v))walk(x,kk);};
 for(const m of mods)walk(m.content);
 const missing=words.filter(w=>!text.includes(JSON.stringify(w).slice(1,-1)));
 check(!missing.length,`every piece of writing came along (${words.length} pieces)${missing.length?': missing '+missing.map(m=>m.slice(0,40)).join(' | '):''}`);
 const imgs=blocks.flatMap(b=>[...(b.data.images??[]),...(b.data.image?[b.data.image]:[])]);
 check(imgs.length===2&&imgs.every(i=>i.path.startsWith(`${userId}/${list.id}/`)),'both photos are new files in the space’s own folder');
 const files=must(await admin.storage.from('constellation-images').list(`${userId}/${list.id}`));check(files.length===4,'the photo files (and thumbnails) were really copied');
 const orig=must(await admin.storage.from('constellation-images').list(`${userId}/${e.id}`));check(orig.length===4,'the original photos are still there');
 check(fingerprint()===before,'the original experience and its modules are byte-for-byte unchanged');
 await viewport(390,844,true);await go(`/spaces?list=${list.id}&page=${pages[0].id}`,'document.querySelectorAll(".muse-space-tile").length>=4','phone');await wait(2000);await shoot('coven-d-space-phone',true);
 check(!(await overflow()),'phone has no sideways scroll');
 check(!errors.length,'no page errors'+(errors.length?': '+errors.join(' | '):''));
 console.log(`\n${passed} checks passed. Screenshots: ${shots}`);
}finally{
 socket?.close();chrome?.kill();await new Promise(r=>setTimeout(r,500));try{rmSync(directory,{recursive:true,force:true,maxRetries:5});}catch{}
 if(userId&&!process.env.KEEP)await admin.auth.admin.deleteUser(userId).catch(()=>{});
}
