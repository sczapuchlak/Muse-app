// Authenticated LOCAL browser journey for a vision board made in real life, with a disposable account: photograph a board
// hanging on a wall, pull the corners to its edges, get it straightened as the canvas, decorate on top, and do the same from
// a blank canvas (with undo) and on a phone. Requires `npm run dev`. Run: npm run test:vision-real-board:ui
import assert from 'node:assert/strict';
import {loadEnvFile} from 'node:process';
import {mkdtempSync,readFileSync,existsSync,rmSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir,homedir} from 'node:os';
import {join} from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {createClient} from '@supabase/supabase-js';
import sharp from 'sharp';
loadEnvFile('.env.local');
const origin=process.env.VISION_UI_ORIGIN??'http://localhost:3000',url=process.env.NEXT_PUBLIC_SUPABASE_URL;
for(const endpoint of [origin,url])assert.ok(['localhost','127.0.0.1'].includes(new URL(endpoint).hostname),'Disposable checks must remain local');
const shots=process.env.VISION_UI_SHOTS??join(tmpdir(),'muse-vision-ui');mkdirSync(shots,{recursive:true});
const options={auth:{persistSession:false,autoRefreshToken:false}},admin=createClient(url,process.env.SUPABASE_SECRET_KEY,options),must=r=>{if(r.error)throw Error(r.error.message);return r.data;};
const docker=process.env.MUSE_DOCKER_PATH||(existsSync(homedir()+'/.docker/bin/docker')?homedir()+'/.docker/bin/docker':'docker');
const sql=text=>{const r=spawnSync(docker,['exec','-i','supabase_db_muse-local','psql','-U','postgres','-d','postgres','-At','-v','ON_ERROR_STOP=1'],{input:text,encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);return r.stdout.trim();};
const directory=mkdtempSync(join(tmpdir(),'muse-vision-ui-'));let chrome,socket,passed=0,userId='';
const check=(cond,label)=>{assert.ok(cond,label);passed++;console.log('✓',label);};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
 const link0=must(await admin.auth.admin.generateLink({type:'invite',email:`vision-ui-${crypto.randomUUID()}@example.test`}));userId=link0.user.id;
 const client=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,options);must(await client.auth.verifyOtp({type:'invite',token_hash:link0.properties.hashed_token}));
 sql(`update public.profiles set first_name='Vee',time_zone='UTC',time_zone_confirmed_at=now(),onboarded_at=now() where id='${userId}'`);
 // Fixture: a red board with a green bottom-right corner, seen at an angle on a blue wall.
 const photo=join(directory,'my-board.jpg');
 await sharp(Buffer.from('<svg width="2000" height="1500"><rect width="2000" height="1500" fill="#2050c0"/><polygon points="400,300 1600,150 1700,1300 300,1200" fill="#d02030"/><polygon points="1400,1000 1670,1000 1700,1300 1380,1277" fill="#20b040"/></svg>')).jpeg({quality:95}).toFile(photo);

 chrome=spawn(process.env.CHROME_BIN??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless','--disable-gpu','--no-first-run','--hide-scrollbars','--remote-debugging-port=0',`--user-data-dir=${join(directory,'profile')}`],{stdio:'ignore'});
 const portFile=join(directory,'profile/DevToolsActivePort');for(let i=0;!existsSync(portFile)&&i<100;i++)await wait(100);
 const port=readFileSync(portFile,'utf8').split('\n')[0],targets=await fetch(`http://127.0.0.1:${port}/json/list`).then(r=>r.json());
 socket=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>socket.onopen=r);
 let id=0;const pending=new Map(),errors=[];
 socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown'){const t=m.params.exceptionDetails.exception?.description??m.params.exceptionDetails.text;if(!/negative time stamp/.test(t))errors.push(t);}
  if(m.method==='Page.javascriptDialogOpening')void send('Page.handleJavaScriptDialog',{accept:true});
  if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p.reject(Error(m.error.message));else p.resolve(m.result);}};
 const send=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});socket.send(JSON.stringify({id:key,method,params}));});
 const evaluate=async(fn,args)=>{const r=await send('Runtime.evaluate',{expression:`(${fn})(${JSON.stringify(args)})`,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result?.value;};
 const until=async(fn,message,args,tries=300)=>{for(let i=0;i<tries;i++){if(await evaluate(fn,args).catch(()=>false))return;await wait(100);}throw Error(message);};
 const viewport=(width,height=900,touch=false)=>Promise.all([send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:touch?2:1,mobile:touch}),send('Emulation.setTouchEmulationEnabled',touch?{enabled:true,maxTouchPoints:5}:{enabled:false})]);
 const shoot=async name=>{await wait(400);const r=await send('Page.captureScreenshot',{format:'png'});writeFileSync(join(shots,`${name}.png`),Buffer.from(r.data,'base64'));};
 const overflow=()=>evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1);
 const go=async(path,ready,label)=>{await evaluate(()=>{window.__old=1;}).catch(()=>{});await send('Page.navigate',{url:`${origin}${path}`});await until(new Function(`return !window.__old&&(${ready})`),label);};
 const setValue=(selector,value)=>evaluate(({selector,value})=>{const t=document.querySelector(selector);const proto=t instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(t,value);t.dispatchEvent(new Event('input',{bubbles:true}));},{selector,value});
 const click=(selector,text)=>evaluate(({selector,text})=>{const b=[...document.querySelectorAll(selector)].find(x=>(text==null||x.textContent.trim()===text||x.getAttribute('aria-label')===text)&&!x.disabled);if(!b)throw Error('missing '+selector+' '+text);b.click();},{selector,text});
 const saved=()=>until(()=>/All changes saved/.test(document.querySelector('.muse-save-indicator')?.textContent??''),'board saved');
 const canvasBox=()=>evaluate(()=>{const r=document.querySelector('.muse-vision-canvas').getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};});
 const mouse=async(type,x,y)=>send('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1});
 await send('Page.enable');await send('Runtime.enable');await send('DOM.enable');await viewport(1280);
 const magic=must(await admin.auth.admin.generateLink({type:'magiclink',email:link0.user.email}));
 await send('Page.navigate',{url:`${origin}/auth/confirm?token_hash=${magic.properties.hashed_token}&type=email&next=/`});await until(()=>location.pathname==='/'&&!!document.querySelector('main'),'signed in');

 const upload=async selector=>{const doc=await send('DOM.getDocument',{depth:-1}),input=await send('DOM.querySelector',{nodeId:doc.root.nodeId,selector});await send('DOM.setFileInputFiles',{nodeId:input.nodeId,files:[photo]});await until(()=>document.querySelectorAll('.muse-real-board-corner').length===4,'photo with four corners');await wait(300);};
 const boards=async()=>must(await admin.from('vision_boards').select('*').eq('user_id',userId).order('created_at'));
 const pixels=async path=>{const file=must(await admin.storage.from('constellation-images').download(path)),{data,info}=await sharp(Buffer.from(await file.arrayBuffer())).removeAlpha().raw().toBuffer({resolveWithObject:true});return {info,at:(x,y)=>{const o=(Math.floor(y*(info.height-1))*info.width+Math.floor(x*(info.width-1)))*3;return [...data.slice(o,o+3)];}};};
 const red=([r,g,b])=>r>150&&g<90&&b<100,green=([r,g,b])=>g>130&&r<90&&b<120;

 // ---- Empty library → photo → straighten → create ----
 await go('/envision?view=vision-boards','!!document.querySelector(".muse-envision-empty button")','empty library');
 await shoot('01-empty');
 await click('.muse-envision-empty button','I made one in real life');
 await until(()=>document.querySelector('.muse-vision-format-card[aria-checked=true]')?.textContent.includes('Made in real life'),'opens on the real-life choice');
 await shoot('02-choice');
 await setValue('#vision-board-details input[maxlength]','My corkboard');
 check(await evaluate(()=>document.querySelector('#vision-board-details button[type=submit]').disabled),'nothing is created without a photo');
 await upload('#vision-board-details input[type=file]');
 const targetsAt=[[.2,.2],[.8,.1],[.85,1300/1500],[.15,.8]];
 for(let i=0;i<4;i++){
  const p=await evaluate(i=>{const c=document.querySelectorAll('.muse-real-board-corner')[i];c.scrollIntoView({block:'center'});const a=c.getBoundingClientRect(),s=document.querySelector('.muse-real-board-stage').getBoundingClientRect();return {x:a.left+a.width/2,y:a.top+a.height/2,s:{x:s.left,y:s.top,w:s.width,h:s.height}};},i);
  const tx=p.s.x+targetsAt[i][0]*p.s.w,ty=p.s.y+targetsAt[i][1]*p.s.h;
  await mouse('mousePressed',p.x,p.y);await mouse('mouseMoved',(p.x+tx)/2,(p.y+ty)/2);await mouse('mouseMoved',tx,ty);await mouse('mouseReleased',tx,ty);await wait(60);
 }
 await shoot('03-corners');
 await click('#vision-board-details button[type=submit]');
 await until(()=>location.search.includes('board=')&&!!document.querySelector('.muse-vision-canvas canvas'),'editor opens');
 let row=(await boards())[0],e=row.elements[0];
 check(row.size==='custom'&&row.elements.length===1&&e.locked&&e.w===row.canvas_w&&e.h===row.canvas_h,'the photo fills its own canvas, locked');
 const img=await pixels(e.image.path);
 check(img.info.width>1100&&img.info.width<=2800,'the board keeps the photo’s detail');
 check([[.03,.03],[.97,.03],[.03,.97],[.5,.5]].every(([x,y])=>red(img.at(x,y))),'straightened: the wall is gone from every edge');
 check(green(img.at(.96,.96)),'the board is the right way round');
 await wait(900);await shoot('04-editor');

 // ---- It behaves like a board: tapping it selects nothing, and pieces go on top ----
 const c=await canvasBox();await mouse('mousePressed',c.x+c.w/2,c.y+c.h/2);await mouse('mouseReleased',c.x+c.w/2,c.y+c.h/2);await wait(200);
 check(await evaluate(()=>document.querySelector('.muse-vision-canvas').getAttribute('aria-label').includes('Nothing selected')),'pressing the photo doesn’t grab it');
 await click('.muse-vision-toolbar button','Library');await until(()=>!!document.querySelector('.muse-asset-tabs'),'library');
 await click('.muse-asset-tabs button','Doodles');await until(()=>!!document.querySelector('[aria-label="Add Heart"]'),'doodles');await click('[aria-label="Add Heart"]');
 await until(()=>/2 pieces/.test(document.querySelector('.muse-vision-canvas').getAttribute('aria-label')),'heart added');await saved();
 row=(await boards())[0];check(row.elements.map(x=>x.kind).join()==='image,sticker','a sticker sits on top of the real board');
 await mouse('mouseMoved',c.x+c.w/2,c.y+c.h/2);await shoot('05-decorated');

 // ---- From a blank canvas, with undo ----
 await go('/envision?view=vision-boards','!!document.querySelector(".muse-search-add")','library');await wait(900);await shoot('06-library');
 await click('.muse-search-add');await until(()=>!!document.querySelector('#vision-board-details input[maxlength]'),'new vision');await setValue('#vision-board-details input[maxlength]','Blank one');
 await click('#vision-board-details button[type=submit]','Create board');
 await until(()=>!!document.querySelector('.muse-vision-canvas-empty button'),'blank canvas offers the photo');await wait(500);await shoot('07-blank');
 check(await evaluate(()=>{const s=getComputedStyle(document.querySelector('.muse-vision-canvas-empty button'));return s.color==='rgb(74, 61, 92)'&&s.backgroundColor==='rgb(255, 255, 255)';}),'the photo button is readable on the board in any theme');
 await click('.muse-vision-canvas-empty button');await until(()=>!!document.querySelector('#vision-real-board'),'sheet');
 await upload('#vision-real-board input[type=file]');await shoot('08-sheet');
 await click('#vision-real-board button','Fill the canvas');
 await until(()=>!document.querySelector('#vision-real-board')&&/1 pieces/.test(document.querySelector('.muse-vision-canvas').getAttribute('aria-label')),'placed');await saved();
 row=(await boards())[1];check(row.canvas_w===1600&&row.canvas_h===1200,'an untouched photo is used whole, in its proportions');
 await click('.muse-vision-toolbar button','Undo');await saved();row=(await boards())[1];
 check(row.size==='landscape'&&row.elements.length===0,'one Undo brings the blank board back');

 // ---- An existing board with a leftover piece: the toolbar button replaces the canvas ----
 await click('.muse-vision-toolbar button','Library');await until(()=>!!document.querySelector('.muse-asset-tabs'),'library again');
 await click('.muse-asset-tabs button','Doodles');await until(()=>!!document.querySelector('[aria-label="Add Heart"]'),'doodles again');await click('[aria-label="Add Heart"]');await saved();
 const real=async choice=>{await click('.muse-vision-editor-head button','Real-life board');await until(()=>!!document.querySelector('#vision-real-board'),'sheet from the toolbar');await upload('#vision-real-board input[type=file]');await click('#vision-real-board .muse-segmented button',choice);await shoot(`11-${choice.split(' ')[0]}`);check(await evaluate(()=>{const b=[...document.querySelectorAll('#vision-real-board button')].find(x=>x.textContent==='Fill the canvas').getBoundingClientRect(),d=document.querySelector('#vision-real-board').getBoundingClientRect();return b.bottom<=d.bottom;}),'the button to finish is in view');await click('#vision-real-board button','Fill the canvas');await until(()=>!document.querySelector('#vision-real-board'),'replaced');await saved();return (await boards())[1].elements.map(x=>x.kind).join();};
 check(await real('Keep on top')==='image,sticker','a board with pieces: the photo goes underneath');
 await shoot('12-toolbar');
 check(await real('Clear the board')==='image','or the board is cleared, and the earlier photo replaced');

 // ---- Phone ----
 await viewport(390,844,true);
 await go('/envision?view=vision-boards','!!document.querySelector(".muse-search-add")','phone library');
 await click('.muse-search-add');await until(()=>!!document.querySelector('.muse-vision-format-card'),'phone choices');
 await evaluate(()=>[...document.querySelectorAll('.muse-vision-format-card')].at(-1).click());await shoot('09-phone-choice');
 await upload('#vision-board-details input[type=file]');await evaluate(()=>document.querySelector('.muse-real-board-stage').scrollIntoView({block:'center'}));await shoot('10-phone-corners');
 check(!await overflow(),'no sideways scroll on a phone');
 await go(`/envision?view=vision-boards&board=${row.id}`,'!!document.querySelector(".muse-vision-canvas canvas")','phone editor');await wait(800);await shoot('13-phone-editor');check(!await overflow(),'the phone editor fits too');
 check(await evaluate(()=>{const h=document.querySelector('.muse-vision-editor-head'),box=h.getBoundingClientRect(),b=[...h.querySelectorAll(':scope>.muse-button')].slice(1).map(x=>x.getBoundingClientRect()),t=h.querySelector('.muse-save-indicator').getBoundingClientRect(),mid=r=>r.top+r.height/2;return b.length===2&&Math.abs(b[0].top-b[1].top)<2&&Math.abs(mid(t)-mid(b[0]))<4&&t.right<=box.right&&t.height<=44;}),'Real-life board, Details and the save state share one row on a phone, unclipped');
 check(!errors.length,`no page errors ${errors.join(' | ')}`);
 console.log(`${passed} checks passed. Screenshots: ${shots}`);
}finally{
 try{socket?.close();}catch{/* closed */}chrome?.kill();
 if(userId){const {deleteConstellationFiles}=await import('../tests/helpers.mjs').then(h=>h.load('lib/auth/constellation-storage-cleanup'));await deleteConstellationFiles(admin,userId).catch(()=>undefined);await admin.auth.admin.deleteUser(userId);}
 rmSync(directory,{recursive:true,force:true});console.log('Disposable Vision Boards account and images removed.');
}
