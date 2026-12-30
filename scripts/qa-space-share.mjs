// Local end-to-end check of read-only sharing: make a link in the app, open it with no session, inspect what's delivered, turn it off.
import {readFileSync} from 'node:fs';
import {withSpaceQa} from './space-qa.mjs';
await withSpaceQa(async({origin,admin,sql,check,wait,send,evaluate,until,viewport,shoot,overflow,go,click,rows,ins,userId})=>{
 const space=crypto.randomUUID(),trip=crypto.randomUUID(),hidden=crypto.randomUUID(),sec=crypto.randomUUID(),flight=crypto.randomUUID(),secret=crypto.randomUUID();
 const path=`${userId}/${space}/${crypto.randomUUID()}.png`,thumb=path.replace('.png','.thumb.png'),png=readFileSync('public/icon-192.png');
 for(const p of [path,thumb]){const r=await admin.storage.from('constellation-images').upload(p,png,{contentType:'image/png'});if(r.error)throw r.error;}
 const F=(id,label,type,value,x={})=>({id,label,type,value,...x}),photo={id:crypto.randomUUID(),path,thumbnailPath:thumb,width:192,height:192,mime:'image/png',caption:'The coast'};
 ins('lists',{id:space,user_id:userId,title:'Portugal',description:'Two weeks by the sea',icon:'🌊',preset:'project',position:0,scene:'moonlit'});
 ins('space_pages',{id:trip,user_id:userId,list_id:space,title:'Flights and stays',icon:'✈️',position:0});ins('space_pages',{id:hidden,user_id:userId,list_id:space,title:'SECRET surprise',position:1});
 ins('list_sections',{id:sec,user_id:userId,list_id:space,title:'To pack',icon:'🧳',position:0});
 let n=0;const add=(kind,data,x={})=>ins('list_blocks',{id:x.id??crypto.randomUUID(),user_id:userId,list_id:space,...(x.page?{page_id:x.page}:{}),...(x.section?{section_id:x.section}:{}),...(x.source?{source_block_id:x.source}:{}),kind,position:n++,width:x.width??'half',data});
 add('note',{title:'The plan',icon:'🌱',doc:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Lisbon first, then the coast.'}]}]},text:'x'});
 add('images',{title:'Mood',images:[photo]});add('widget',{type:'countdown',scope:'space'});add('widget',{type:'board',scope:'space'},{width:'full'});add('widget',{type:'budget',scope:'space',budget:'96150382'});
 add('checklist',{title:'Before we go'});
 sql(`insert into public.list_items (id,user_id,list_id,section_id,title,notes,position,completed_at) values (gen_random_uuid(),'${userId}','${space}','${sec}','Swimsuit','SECRET item note',0,now()),(gen_random_uuid(),'${userId}','${space}','${sec}','Adapter',null,1,null)`);
 add('card',{preset:'flight',title:'TAP 204',fields:[F('from','From','text','SFO'),F('to','To','text','LIS'),F('date','Date','date','2027-05-01',{role:'date'}),F('confirmation','Confirmation','text','SECRET-PNR'),F('cost','Cost','money','83920174'),F('status','Status','choice','Done',{role:'status'})]},{id:flight,page:trip});
 add('card',{preset:'info',title:'SECRET proposal',fields:[F('s','Status','choice','SECRET lane',{role:'status'})]},{id:secret,page:hidden});add('mirror',{},{source:secret});
 await viewport(1440,1100);await evaluate(()=>localStorage.setItem('muse.theme','nightbloom'));
 await go(`/spaces?list=${space}`,'!!document.querySelector(".muse-space-share")','space');await wait(500);
 await click('.muse-space-share');await until(()=>!!document.querySelector('.muse-share-pages'),'share dialog');
 await evaluate(()=>[...document.querySelectorAll('.muse-share-pages label')].find(l=>l.textContent.includes('SECRET surprise')).querySelector('input').click());
 await until(()=>/Pages left out: SECRET surprise/.test(document.querySelector('.muse-share-kept').textContent),'left-out page listed');await wait(500);
 check((await rows('space_pages',{id:hidden}))[0].share_hidden===true,'a page can be left out of links');
 check(await evaluate(()=>/Confirmation/.test(document.querySelector('.muse-share-kept').textContent)&&/Costs/.test(document.querySelector('.muse-share-kept').textContent)),'the dialog says what stays private');
 await shoot('share-dialog');await click('.muse-share .button-primary');await until(()=>!!document.querySelector('.muse-share-links input'),'link made');await shoot('share-dialog-link');
 const url=await evaluate(()=>document.querySelector('.muse-share-links input').value),token=url.split('/s/')[1],link=(await rows('space_share_links'))[0];
 check(/^[A-Za-z0-9_-]{43}$/.test(token)&&link.token_hash.length===64&&!JSON.stringify(link).includes(token),'the link is 256 bits and the database keeps only its hash');
 // What's delivered to someone with no session, over plain HTTP
 const r=await fetch(url),html=await r.text(),h=k=>r.headers.get(k)??'';
 check(r.status===200&&html.includes('Lisbon first')&&html.includes('TAP 204')&&html.includes('Adapter'),'the shared page opens with no account');
 const leaks=['SECRET','83920174','83,920,174','96150382','96,150,382',userId,space,trip,hidden,flight,secret,sec,photo.id,'constellation-images',link.id,link.token_hash].filter(x=>html.includes(x));check(!leaks.length,`nothing private is in the delivered page or its data${leaks.length?`: ${leaks}`:''}`);
 check(/noindex/.test(h('x-robots-tag'))&&h('referrer-policy')==='no-referrer'&&/no-store/.test(h('cache-control'))&&/connect-src 'self'/.test(h('content-security-policy'))&&/frame-ancestors 'none'/.test(h('content-security-policy')),'headers: not indexed, no referrer, never cached, talks only to Muse');
 const back=await fetch(origin+'/themes/pretty-toxic.webp',{redirect:'manual'});check(back.status===200,'the theme’s background picture loads with no account');
 check(/class="muse-space-prose"><p>Lisbon first/.test(html)&&html.includes('>🌊<')&&!html.includes('muse-emoji-fallback'),'writing and emoji arrive with the page');
 check(!h('set-cookie'),'no cookies are set for a visitor');check(!h('x-middleware-rewrite'),'the unavailable page isn’t used for a live link');
 const pic=html.match(/\/s\/[\w-]{43}\/photo\/[\w-]+/)?.[0],p=await fetch(origin+pic);check(p.status===200&&p.headers.get('content-type')==='image/png'&&(await p.arrayBuffer()).byteLength===png.length,'its photos load');
 const twist=pic.slice(0,-3)+(pic.endsWith('AAA')?'BBB':'AAA');check((await fetch(origin+twist)).status===404,'a changed photo address opens nothing');
 for(const [bad,why] of [['/s/'+'A'.repeat(43),'a guessed link'],['/s/short','a broken link'],[`/s/${token}/journal`,'anything else under the link']]){const x=await fetch(origin+bad,{redirect:'manual'});check(x.status===404,`${why} is a 404 (${x.status})`);}
 check((await fetch(url,{method:'POST',redirect:'manual'})).status===405,'nothing can be sent to a shared page');
 for(const m of ['GET','POST','DELETE']){const x=await fetch(`${origin}/api/spaces/share?list=${space}&id=${link.id}`,{method:m,redirect:'manual'});check([307,401,403].includes(x.status),`links can’t be managed signed out (${m} ${x.status})`);}
 await wait(300);check(!!(await rows('space_share_links'))[0].last_viewed_at,'“last opened” is noted');
 // A page added while the link is on stays out until it's included, and saving anything else about it doesn't let it in.
 await go(`/spaces?list=${space}`,'!!document.querySelector(".muse-space-tree-new")','space again');await wait(500);await click('.muse-space-tree-new');
 await until(()=>!!document.querySelectorAll('.muse-space-tree-private')[1],'new page starts left out');
 const fresh=(await rows('space_pages')).find(p=>![trip,hidden].includes(p.id));check(fresh.share_hidden===true,'a page added later starts left out of the link');
 sql(`update public.space_pages set title='SECRET new page' where id='${fresh.id}'`);check(!(await(await fetch(url)).text()).includes('SECRET'),'and isn’t on the shared page');
 // Moving a page into a shared place doesn't share it by surprise; moving between shared places keeps it shared.
 const kid=crypto.randomUUID(),free=crypto.randomUUID();ins('space_pages',{id:kid,user_id:userId,list_id:space,parent_id:hidden,title:'SECRET kid',position:0});ins('space_pages',{id:free,user_id:userId,list_id:space,title:'Open page',position:5});
 sql(`update public.space_pages set share_hidden=false where id in ('${kid}','${free}')`);sql(`update public.space_pages set parent_id='${trip}' where id in ('${kid}','${free}')`);
 const moved=await rows('space_pages');check(moved.find(p=>p.id===kid).share_hidden===true&&moved.find(p=>p.id===free).share_hidden===false,'a page moved out of a private one stays private; a shared one stays shared');
 sql(`delete from public.space_pages where id in ('${kid}','${free}')`);
 // As a visitor's browser: cookies gone, their own theme kept
 await send('Network.enable');await send('Network.clearBrowserCookies');await evaluate(()=>localStorage.setItem('muse.theme','disco-damage'));
 await go(`/s/${token}`,'document.querySelectorAll(".muse-space-tile").length>4','visitor');await wait(900);
 check(await evaluate(()=>document.documentElement.dataset.theme==='nightbloom'&&localStorage.getItem('muse.theme')==='disco-damage'),'it wears the link’s theme and leaves the visitor’s own alone');
 await evaluate(()=>document.querySelector('.muse-space-images')?.scrollIntoView());await until(()=>{const x=[...document.querySelectorAll('.muse-shared-page img')];return x.length>0&&x.every(i=>i.complete&&i.naturalWidth>0);},'photos never loaded',undefined,60);check(true,'photos show');await evaluate(()=>scrollTo(0,0));
 check(await evaluate(()=>!document.querySelector('.muse-shared-page :is(input,textarea,[contenteditable=true],[draggable=true],.muse-space-more,.muse-space-grip,.muse-space-tree-add,.muse-space-tree-new,.muse-board-addcol)')),'nothing on it can be edited');
 check(await evaluate(()=>{const r=document.querySelector('.muse-atmosphere-photo').getBoundingClientRect(),i=document.querySelector('.muse-shared-icon .muse-emoji-trigger').getBoundingClientRect();return r.left===0&&i.width>=44;}),'the background fills the page and the icon is full size');
 await shoot('shared-light');
 await until(()=>Object.keys(document.querySelector('.muse-space-subpage')).some(k=>k.startsWith('__reactProps')),'page interactive');await click('.muse-space-subpage');await until(()=>location.hash==='#p1'&&/TAP 204/.test(document.querySelector('.muse-shared-page').textContent),'subpage');await wait(500);await shoot('shared-subpage',true);check(true,'its pages open');
 await evaluate(()=>history.back());await until(()=>/The plan/.test(document.querySelector('.muse-shared-page').textContent),'back');check(true,'Back works');
 await click('.muse-board-card-open');await until(()=>!!document.querySelector('.muse-shared-card .muse-space-route'),'card opens');check(true,'a card opens from the board');
 await viewport(390,844,true);await go(`/s/${token}`,'document.querySelectorAll(".muse-space-tile").length>4','phone');await wait(700);await shoot('shared-phone',true);check(!(await overflow()),'phone has no sideways scroll');
 // Off means off
 sql(`update public.space_share_links set revoked_at=now() where id='${link.id}'`);
 const off=await fetch(url);check(off.status===404&&!(await off.text()).includes('Portugal'),'turned off, the link is a 404 at once');check((await fetch(origin+pic)).status===404,'and so are its photos');
 await viewport(1440,900);await go(`/s/${token}`,'!!document.querySelector(".muse-shared-gone")','gone');await shoot('shared-gone');
 await admin.storage.from('constellation-images').remove([path,thumb]);
});
