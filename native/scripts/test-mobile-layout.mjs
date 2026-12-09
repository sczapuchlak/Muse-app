// Isolated rendering checks: original CSS + representative component markup, no auth or live records.
// This is desktop Chromium at phone dimensions, not iPhone/WKWebView acceptance.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { themes } from '../../lib/themes.ts';
import { nativeViewportScript } from '../src/web/viewport.ts';
import { nativeMobileLayoutScript } from '../src/web/mobile-layout.ts';
const native = resolve(dirname(fileURLToPath(import.meta.url)), '..'), root = resolve(native, '..');
const cssFiles = ['app/themes.css','app/materials.css','app/surfaces.css','app/journals.css','app/globals.css','app/typography.css','app/design-language.css','components/AppShell.css','components/MusePageHeader.css','components/MuseHeader.css','components/MuseStarCluster.css','components/astrology/ZodiacGlyph.css','components/MuseSectionNav.css','components/journal/Journal.css','components/journal/JournalArt.css','components/whimsy/ReadingDesk.css','components/whimsy/goals/DashV3.css','components/envision/aspirations/LifeAtlas.css','components/planner/Planner.css','components/planner/Agenda.css','components/astrology/CosmicObservatory.css','components/astrology/ObservatoryGlow.css','components/whimsy/WhimsyExperienceHeader.css'];
const fonts = [['Fraunces','@expo-google-fonts/fraunces/400Regular_Italic/Fraunces_400Regular_Italic.ttf','italic'],['Jakarta','@expo-google-fonts/plus-jakarta-sans/400Regular/PlusJakartaSans_400Regular.ttf','normal']].map(([name,file,style])=>`@font-face{font-family:${name};font-style:${style};src:url(data:font/ttf;base64,${readFileSync(resolve(native,'node_modules',file)).toString('base64')})}`).join('');
const css = cssFiles.map(file=>readFileSync(resolve(root,file),'utf8').replace(/@import[^;]+;/g,'')).join('\n') + fonts + '\n:root{--font-interface:Jakarta;--font-editorial:Fraunces;--font-ui:Jakarta;--font-whimsy:Fraunces;}*{box-sizing:border-box}body{margin:0;background:var(--background);color:var(--foreground);font-family:Jakarta}button{font-family:inherit}';
const button = (label,cls='',content=label)=>`<button type="button" aria-label="${label}" class="muse-button ${cls}">${content}</button>`;
const starPath=readFileSync(resolve(root,'components/MuseStar.tsx'),'utf8').match(/MUSE_STAR_PATH="([^"]+)"/)[1];
const stars = '<span class="muse-header-signature"><span class="muse-star-cluster muse-star-cluster-compact" aria-hidden="true">'+[17,31,13].map(size=>`<svg class="muse-star" width="${size*.6}" height="${size}" viewBox="0 0 24 40" fill="currentColor"><path d="${starPath}"/></svg>`).join('')+'</span></span>';
const header = (title,action='')=>`<header class="muse-header-layout muse-module-header"><div class="muse-header-identity"><div class="muse-header-title-row"><h1>${title}</h1>${stars}</div><p class="muse-mantra">Your little corner of Muse.</p></div>${action?`<div class="muse-header-context muse-module-context">${action}</div>`:''}</header>`;
const tabs = labels=>`<nav class="muse-section-nav">${labels.map((name,i)=>`<a href="#" aria-current="${i?'false':'page'}"><span class="muse-nav-mark muse-mark"></span>${name}</a>`).join('')}</nav>`;
const nav = '<nav class="muse-bottom-navigation" aria-label="Mobile navigation">'+['Today','Planner','Journal','More'].map(name=>`<a class="muse-bottom-link">${name}</a>`).join('')+'</nav>';
const shell = (module,body)=>`<!doctype html><html data-theme="afterglow" data-mobile-density="compact"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div class="muse-app-shell" data-module="${module}"><div class="muse-app-main"><div class="muse-app-content">${body}</div></div>${nav}</div></body></html>`;
const weekPoints=Array.from({length:7},(_,i)=>({x:14+i*32,y:40-Math.sin((i/6)*Math.PI)*22+(i%2?4:-2)}));
const weekArt='<svg class="mj-constellation" viewBox="0 0 220 64" role="img" aria-label="This week: 0 of 7 days written">'+weekPoints.slice(1).map((p,i)=>`<line x1="${weekPoints[i].x}" y1="${weekPoints[i].y}" x2="${p.x}" y2="${p.y}" class="mj-constellation-line"/>`).join('')+weekPoints.map(({x,y},i)=>`<g class="mj-constellation-star" ${i===0?'data-today="true"':''}>${i===0?`<circle cx="${x}" cy="${y}" r="9" class="mj-constellation-today"/>`:''}<path d="${starPath}" transform="translate(${x-2.1} ${y-3.5}) scale(.175)"/><text x="${x}" y="62" text-anchor="middle">${'MTWTFSS'[i]}</text></g>`).join('')+'</svg>';
const journal = shell('journal',`<main class="muse-page mj-page">${header('Journal',`<div class="mj-header-tools">${button('Journal preferences','mj-tb-settings','⚙')}</div>`)}<div class="mj-navrow">${tabs(['Journal','History','Insights'])}<div class="mj-header-slot"><div class="mj-header-toolbar"><div class="mj-toolbar">${button('Journal: My journal','mj-tb-button','<span class="muse-mark" data-size="sm"></span><span class="mj-tb-text"><small>Journal</small><span class="mj-tb-value">My journal</span></span><svg width="13" height="13"></svg>')}${button('Companion: My Homegirl','mj-tb-button','<span class="muse-mark" data-size="sm"></span><span class="mj-tb-text"><span class="mj-tb-value">My Homegirl</span></span><svg width="13" height="13"></svg>')}${button('New entry','mj-tb-new','+')}</div></div></div></div><section class="muse-journal-archive mj-workspace mj-reveal"><div class="mj-ws-page"><div class="mj-blank"><div class="mj-blank-copy"><p class="muse-kicker">Sunday, December 6</p><h2 class="type-display mj-greeting">Late tonight.</h2><p class="mj-blank-line">A place to think out loud.</p></div><div class="mj-blank-week">${weekArt}</div></div><form class="mj-composer"><textarea rows="2" placeholder="What's on your mind? Type or dictate…"></textarea></form></div><div class="mj-live-compose"><div class="mj-composer-dock"><div class="mj-composer-tools" data-voice="true">${button('Voice typing','mj-mic','Mic')}${button('Add photos','mj-mic mj-attach','Photo')}</div><div class="mj-composer-bar">${button('Send','mj-send button-primary','Send →')}</div></div></div></section><footer class="muse-footer">Your journal is private.</footer></main>`);
const atlas = shell('envision',`<main class="muse-page">${header('Envision')}${tabs(['Life Atlas','Visions','Bucket List'])}<section class="muse-lifeatlas-hero"><div class="muse-lifeatlas-hero-copy"><p>The art of becoming</p><h2 class="muse-lifeatlas-hero-title">Your 2027</h2><p>Ten areas of life, and the aspirations you're growing in each.</p>${button('Revisit My 2027')}</div><div class="muse-lifeatlas-hero-sky"><svg class="muse-lifeatlas-constellation" data-web viewBox="0 0 400 100"></svg><dl class="muse-lifeatlas-counts">${['Aspirations','Achieved','Milestones'].map(label=>`<div><dt>${label}</dt><dd>0</dd></div>`).join('')}</dl></div></section><div class="muse-lifeatlas-empty"><p class="muse-lifeatlas-empty-title">2027 is an open book.</p><p>Design your year with the guided ritual, or write straight into any Life Area below. 1 more live in other years: <button class="text-button">see them all</button>.</p></div></main>`);
const also = title=>`<button class="muse-desk-also"><span class="muse-desk-pick-cover" style="aspect-ratio:2/3"><span class="muse-cal-cover-blank">Book</span></span><span class="muse-desk-also-copy"><strong>${title}</strong><small>Example Author</small><span class="muse-desk-also-meter"><i></i></span><small>0% read</small></span></button>`;
const books = shell('collections',`<main class="muse-page muse-collections">${header('Books',button('Books settings','','⚙'))}<div class="muse-dv4"><div class="muse-dash-reading"><div class="muse-desk-reading"><h3>Currently reading</h3><div class="muse-desk-split"><div class="muse-desk-current"><p>Current read</p><article class="muse-desk-spot"><div class="muse-desk-spot-cover" style="aspect-ratio:2/3">Cover</div><div class="muse-desk-spot-body"><h4>Current book</h4><p>Example Author</p><p>1% · 3 of 496 pages</p></div><div class="muse-desk-spot-actions">${button('Continue reading')}${button('Log progress','','+')}${button('More','','…')}</div></article></div><div class="muse-desk-others"><div class="muse-desk-others-head"><span>Also reading</span><span class="muse-desk-others-nav">${button('Previous books','','‹')}${button('Next books','','›')}</span></div><div class="muse-desk-picks">${also('Forever, Interrupted')}${also("I'm Thinking of Ending Things")}</div></div></div></div></div></div></main>`);
const planner = shell('planner',`<main class="muse-page muse-planner-page">${header('Planner')}${tabs(['Tasks','Intentions','Reflections'])}<div class="muse-agenda-toolbar muse-planner-bar" data-rows="date-actions"><div class="muse-toolbar-period"><h2 class="muse-agenda-title"><button class="muse-period-title">Dec 7 – 9</button></h2></div><div class="muse-agenda-tools"><nav class="muse-agenda-nav" data-native-week-controls="true">${button('Previous planning day','','‹')}${button('Today','muse-agenda-today')}${button('Next planning day','','›')}</nav><div class="muse-choice-menu">${button('Tasks view','muse-choice-trigger','Scheduled Board')}</div><div class="muse-toolbar-secondary">${button('Task List')}</div>${button('Board Settings','muse-agenda-icon','⚙')}</div></div><div class="muse-planner-layout"><div class="muse-planner-days"><section class="muse-planner-day"><div class="muse-day-drop"><header class="muse-planner-day-heading">Sunday 6</header><div class="muse-day-content"><p class="muse-planner-empty">A little breathing room.</p></div><form class="muse-task-quick-add"><input placeholder="Add a task…">${button('Add task','','+')}</form></div></section></div></div></main>`);
const cosmic = shell('whimsy',`<main class="muse-page muse-whimsy-page muse-observatory">${header('The Cosmic Observatory').replace('Your little corner of Muse.','Your little corner of the cosmos.')}<header class="muse-whimsy-experience-header"><div class="muse-whimsy-experience-side"><span class="muse-whimsy-experience-context">Local sky. Personal meaning.</span><div class="muse-whimsy-experience-actions">${button('My Cosmic Profile','muse-cosmic-profile-button','<span class="muse-zodiac-tile">♍</span><span><small>My Cosmic Profile</small>Virgo · birth details</span>')}</div></div></header>${tabs(['Horoscopes','Birth Chart','Library'])}<section><h2>Your birth chart</h2></section></main>`);
const shots=process.env.MUSE_LAYOUT_SHOTS??'/tmp/muse-native-layout-shots';mkdirSync(shots,{recursive:true});
const chromePath=process.env.MUSE_LAYOUT_BROWSER??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser=await chromium.launch({headless:true,...(existsSync(chromePath)?{executablePath:chromePath}:{})});
let checks=0;const check=(value,label)=>{assert.ok(value,label);checks++;console.log('PASS',label)};
try{
 for(const [width,height] of [[440,956],[390,844],[320,568]]){
  const page=await browser.newPage({viewport:{width,height}});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>route.abort());
  const load=async html=>{await page.setContent(html);await page.evaluate(()=>{scrollTo(0,0);return document.fonts.ready;});await page.addScriptTag({content:nativeViewportScript({top:62,bottom:34,left:0,right:0},'null')});await page.addScriptTag({content:nativeMobileLayoutScript('null')});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));};
  await load(journal);
  const state=await page.evaluate(()=>({height:document.documentElement.scrollHeight,viewport:innerHeight,position:getComputedStyle(document.querySelector('.mj-live-compose')).position,settings:document.querySelector('.muse-native-journal-settings').getBoundingClientRect().top,toolbar:document.querySelector('.mj-toolbar').getBoundingClientRect().top,nav:document.querySelector('.muse-bottom-navigation').getBoundingClientRect().top,card:document.querySelector('.mj-workspace').getBoundingClientRect().bottom}));
  if(width>=390)check(state.height<=state.viewport+2,`${width}: blank Journal starts without document scroll (${state.height}/${state.viewport})`);
  check(await page.evaluate(()=>{
    const button=document.querySelector('.mj-tb-button[aria-label^="Journal"]');
    return getComputedStyle(button,'::after').content==='"Journals"'&&button.scrollWidth<=button.clientWidth+1;
  }),`${width}: Journals label is visible and fits beside its icon`);
  if(width>=390)check(await page.evaluate(()=>{
    const j=document.querySelector('.mj-tb-button[aria-label^="Journal"]').getBoundingClientRect(),c=document.querySelector('.mj-tb-button[aria-label^="Companion"]').getBoundingClientRect();return Math.abs(j.width-c.width)<2;
  }),`${width}: journal and companion menus share the row evenly`);
  check(await page.evaluate(()=>{
    const art=document.querySelector('.mj-blank-week .mj-constellation'),r=art.getBoundingClientRect(),parent=art.parentElement.getBoundingClientRect();return Math.abs(r.width-parent.width)<2&&Math.abs(r.height/r.width-64/220)<.01;
  }),`${width}: Journal constellation fills the width at the original proportions`);
  check(state.position==='static',`${width}: Journal controls stay in normal flow`);
  check(Math.abs(state.settings-state.toolbar)<6,`${width}: settings shares the journal control row`);
  if(width>=390)check(state.card<=state.nav+1,`${width}: Journal card clears navigation`);
  else { await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));check(await page.evaluate(()=>document.querySelector('.mj-send').getBoundingClientRect().bottom<=document.querySelector('.muse-bottom-navigation').getBoundingClientRect().top),`${width}: short-screen Journal keeps Send reachable above navigation`); }
  await page.evaluate(()=>{window.__settingsClicks=0;document.querySelector('.mj-header-tools .mj-tb-settings').addEventListener('click',()=>window.__settingsClicks++);});
  await page.locator('.muse-native-journal-settings').click();
  check(await page.evaluate(()=>window.__settingsClicks===1),`${width}: relocated settings invokes the original action once`);
  if(width===440)await page.screenshot({path:resolve(shots,'journal.png')});
  if(width>=390){
    const before=await page.evaluate(()=>document.documentElement.scrollHeight);
    await page.locator('.mj-composer textarea').fill(Array(40).fill('A longer journal draft can keep growing.').join('\n'));
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    check(await page.evaluate(before=>document.documentElement.scrollHeight>before,before),`${width}: a long draft expands the page naturally`);
  }
  await load(atlas);
  check(await page.evaluate(()=>{const copy=document.querySelector('.muse-lifeatlas-hero-copy').getBoundingClientRect(),sky=document.querySelector('.muse-lifeatlas-hero-sky').getBoundingClientRect();return sky.top>=copy.bottom;}),`${width}: Life Atlas stacks its hero`);
  check(await page.evaluate(()=>[...document.querySelectorAll('.muse-lifeatlas-counts dt')].every(n=>n.scrollWidth<=n.clientWidth+1)),`${width}: Atlas labels fit`);
  if(width===440)await page.screenshot({path:resolve(shots,'atlas.png')});
  await load(books);
  check(await page.evaluate(()=>{const [a,b]=[...document.querySelectorAll('.muse-desk-also')].map(n=>n.getBoundingClientRect());return Math.abs(a.top-b.top)<1&&b.left>=a.right;}),`${width}: Also reading shows two cards across`);
  await page.evaluate(()=>{window.__bookPages=0;document.querySelector('button[aria-label="Next books"]').addEventListener('click',()=>window.__bookPages++);});
  await page.locator('.muse-desk-picks').dispatchEvent('touchstart',{touches:[{identifier:0,clientX:240,clientY:20}]});
  await page.locator('.muse-desk-picks').dispatchEvent('touchend',{changedTouches:[{identifier:0,clientX:120,clientY:25}]});
  check(await page.evaluate(()=>window.__bookPages===1),`${width}: a horizontal swipe uses the original book pager once`);
  if(width===440)await page.screenshot({path:resolve(shots,'books.png')});
  await load(planner);
  check(await page.evaluate(()=>{
    const bar=document.querySelector('.muse-planner-bar'),period=bar.querySelector('.muse-toolbar-period');
    const controls=[...bar.querySelectorAll('.muse-choice-menu,.muse-toolbar-secondary > button,.muse-agenda-icon')].map(n=>n.getBoundingClientRect());
    return getComputedStyle(period).display==='none'&&controls.every(r=>Math.abs(r.top-bar.getBoundingClientRect().top)<2);
  }),`${width}: Planner removes the redundant date row without leaving an empty grid track`);
  await page.evaluate(()=>document.querySelector('.muse-agenda-nav').removeAttribute('data-native-week-controls'));
  check(await page.evaluate(()=>getComputedStyle(document.querySelector('.muse-toolbar-period')).display!=='none'),`${width}: Planner date controls return when week-strip navigation is absent`);
  await page.evaluate(()=>document.querySelector('.muse-agenda-nav').setAttribute('data-native-week-controls','true'));
  if(width>=390)check(await page.evaluate(()=>Math.abs(document.querySelector('.muse-day-drop').getBoundingClientRect().bottom-(document.querySelector('.muse-bottom-navigation').getBoundingClientRect().top-8))<2),`${width}: Planner card reaches within eight points of navigation`);
  else { await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));check(await page.evaluate(()=>document.querySelector('.muse-task-quick-add').getBoundingClientRect().bottom<=document.querySelector('.muse-bottom-navigation').getBoundingClientRect().top),`${width}: short-screen Planner keeps task creation reachable`); }
  check(await page.evaluate(()=>{
    const empty=document.querySelector('.muse-planner-empty'),r=empty.getBoundingClientRect(),art=getComputedStyle(empty,'::before');
    const range=document.createRange();range.selectNodeContents(empty);
    return range.getBoundingClientRect().top>=r.top+parseFloat(art.top)+parseFloat(art.height)+8;
  }),`${width}: Planner moon clears the real empty-state sentence`);
  if(width===440)await page.screenshot({path:resolve(shots,'planner.png')});
  await load(cosmic);
  check(await page.evaluate(()=>{const header=document.querySelector('.muse-header-layout').getBoundingClientRect(),profile=document.querySelector('.muse-native-cosmic-profile').getBoundingClientRect();return Math.abs(header.right-profile.right)<2&&Math.abs(header.top-profile.top)<2;}),`${width}: Cosmic Profile sits at the top right`);
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${width}: Observatory has no horizontal overflow`);
  check(await page.evaluate(()=>{
    const button=document.querySelector('.muse-native-cosmic-profile'),label=button.querySelector('.muse-native-profile-label'),r=button.getBoundingClientRect(),l=label.getBoundingClientRect();
    return label.textContent==='Profile'&&label.scrollWidth<=label.clientWidth+1&&l.left>=r.left&&l.right<=r.right&&l.bottom<=r.bottom;
  }),`${width}: Cosmic Profile label fits inside its control`);
  check(await page.evaluate(()=>{
    const copy=document.querySelector('.muse-header-identity > .muse-mantra').getBoundingClientRect(),stars=document.querySelector('.muse-header-signature').getBoundingClientRect();
    return stars.left>=copy.right&&stars.left-copy.right<12&&Math.abs((stars.top+stars.bottom)/2-(copy.top+copy.bottom)/2)<2;
  }),`${width}: Observatory stars share the cosmos subtitle row`);
  check(await page.evaluate(()=>getComputedStyle(document.querySelector('.muse-whimsy-experience-context')).display==='none'&&getComputedStyle(document.querySelector('.muse-whimsy-experience-header')).display==='none'),`${width}: Observatory removes the extra context line and its empty header`);
  await page.evaluate(()=>{window.__profiles=0;document.querySelector('[data-native-relocated-source="cosmic-profile"]').addEventListener('click',()=>window.__profiles++);});
  await page.locator('.muse-native-cosmic-profile').click();
  check(await page.evaluate(()=>window.__profiles===1),`${width}: compact Profile opens the original profile action`);
  if(width===440)await page.screenshot({path:resolve(shots,'observatory.png')});
  if(width===440)for(const theme of themes){
    await page.setContent(journal.replace('data-theme="afterglow"',`data-theme="${theme.id}"`));
    const paint=()=>{const c=getComputedStyle(document.querySelector('.mj-workspace'));return [c.backgroundColor,c.backgroundImage,c.borderColor,c.color,c.fontFamily];};
    const before=await page.evaluate(paint);
    await page.addScriptTag({content:nativeViewportScript({top:62,bottom:34,left:0,right:0},'null')});
    await page.addScriptTag({content:nativeMobileLayoutScript('null')});
    check(JSON.stringify(await page.evaluate(paint))===JSON.stringify(before),`${theme.id}: Journal theme paint and typeface are unchanged`);
  }
  if(width===440)for(const theme of themes){
    await load(atlas.replace('data-theme="afterglow"',`data-theme="${theme.id}"`));
    for(const material of ['crystal','frosted']){
      await page.evaluate(material=>document.documentElement.dataset.material=material,material);
      const ratio=await page.evaluate(()=>{
        const el=document.querySelector('.muse-lifeatlas-empty'),styles=getComputedStyle(el),canvas=document.createElement('canvas');canvas.width=canvas.height=1;const ctx=canvas.getContext('2d');
        const rgb=color=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=color;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data].slice(0,3);};
        ctx.fillStyle=styles.getPropertyValue('--background');ctx.fillRect(0,0,1,1);ctx.fillStyle=styles.getPropertyValue('--glass-background');ctx.fillRect(0,0,1,1);
        const bg=[...ctx.getImageData(0,0,1,1).data].slice(0,3),fg=rgb(styles.color);
        const lum=c=>c.map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;}).reduce((sum,n,i)=>sum+n*[.2126,.7152,.0722][i],0);
        const a=lum(bg),b=lum(fg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
      });
      check(ratio>=4.5,`${theme.id}/${material}: Life Atlas empty-state text contrast ${ratio.toFixed(2)}:1`);
    }
    if(theme.id==='hot-summer-nights')await page.screenshot({path:resolve(shots,'atlas-readable.png')});
  }
  check(errors.length===0,`${width}: no uncaught fixture errors (${errors.join("; ")})`);
  await page.close();
 }
 console.log(`${checks} isolated layout checks passed. Screenshots: ${shots}`);
}finally{await browser.close();}
