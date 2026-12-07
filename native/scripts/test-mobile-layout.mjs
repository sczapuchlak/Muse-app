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
const cssFiles = ['app/themes.css','app/materials.css','app/surfaces.css','app/journals.css','app/globals.css','app/typography.css','app/design-language.css','components/AppShell.css','components/MusePageHeader.css','components/MuseHeader.css','components/MuseSectionNav.css','components/journal/Journal.css','components/whimsy/ReadingDesk.css','components/whimsy/goals/DashV3.css','components/envision/aspirations/LifeAtlas.css','components/planner/Planner.css','components/astrology/CosmicObservatory.css','components/astrology/ObservatoryGlow.css','components/whimsy/WhimsyExperienceHeader.css'];
const fonts = [['Fraunces','@expo-google-fonts/fraunces/400Regular_Italic/Fraunces_400Regular_Italic.ttf','italic'],['Jakarta','@expo-google-fonts/plus-jakarta-sans/400Regular/PlusJakartaSans_400Regular.ttf','normal']].map(([name,file,style])=>`@font-face{font-family:${name};font-style:${style};src:url(data:font/ttf;base64,${readFileSync(resolve(native,'node_modules',file)).toString('base64')})}`).join('');
const css = cssFiles.map(file=>readFileSync(resolve(root,file),'utf8').replace(/@import[^;]+;/g,'')).join('\n') + fonts + '\n:root{--font-interface:Jakarta;--font-editorial:Fraunces;--font-ui:Jakarta;--font-whimsy:Fraunces;}*{box-sizing:border-box}body{margin:0;background:var(--background);color:var(--foreground);font-family:Jakarta}button{font-family:inherit}';
const button = (label,cls='',content=label)=>`<button type="button" aria-label="${label}" class="muse-button ${cls}">${content}</button>`;
const stars = '<span class="muse-header-signature"><span class="muse-star-cluster" aria-hidden="true"><svg width="17" height="26"></svg><svg width="31" height="42"></svg><svg width="13" height="20"></svg></span></span>';
const header = (title,action='')=>`<header class="muse-header-layout muse-module-header"><div class="muse-header-identity"><div class="muse-header-title-row"><h1>${title}</h1>${stars}</div><p class="muse-mantra">Your little corner of Muse.</p></div>${action?`<div class="muse-header-context muse-module-context">${action}</div>`:''}</header>`;
const tabs = labels=>`<nav class="muse-section-nav">${labels.map((name,i)=>`<a href="#" aria-current="${i?'false':'page'}"><span class="muse-nav-mark muse-mark"></span>${name}</a>`).join('')}</nav>`;
const nav = '<nav class="muse-bottom-navigation" aria-label="Mobile navigation">'+['Today','Planner','Journal','More'].map(name=>`<a class="muse-bottom-link">${name}</a>`).join('')+'</nav>';
const shell = (module,body)=>`<!doctype html><html data-theme="afterglow" data-mobile-density="compact"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div class="muse-app-shell" data-module="${module}"><div class="muse-app-main"><div class="muse-app-content">${body}</div></div>${nav}</div></body></html>`;
const journal = shell('journal',`<main class="muse-page mj-page">${header('Journal',`<div class="mj-header-tools">${button('Journal preferences','mj-tb-settings','⚙')}</div>`)}<div class="mj-navrow">${tabs(['Journal','History','Insights'])}<div class="mj-header-slot"><div class="mj-header-toolbar"><div class="mj-toolbar">${button('Journal: My journal','mj-tb-button','▤')}${button('Companion: My Homegirl','mj-tb-button','<span class="mj-tb-text"><span class="mj-tb-value">My Homegirl</span></span>')}${button('New entry','mj-tb-new','+')}</div></div></div></div><section class="muse-journal-archive mj-workspace mj-reveal"><div class="mj-ws-page"><div class="mj-blank"><div class="mj-blank-copy"><p class="muse-kicker">Sunday, December 6</p><h2 class="type-display mj-greeting">Late tonight.</h2><p class="mj-blank-line">A place to think out loud.</p></div><div class="mj-blank-week"><svg class="mj-constellation" viewBox="0 0 400 100"></svg></div></div><form class="mj-composer"><textarea rows="2" placeholder="What's on your mind? Type or dictate…"></textarea></form></div><div class="mj-live-compose"><div class="mj-composer-dock"><div class="mj-composer-tools" data-voice="true">${button('Voice typing','mj-mic','Mic')}${button('Add photos','mj-mic mj-attach','Photo')}</div><div class="mj-composer-bar">${button('Send','mj-send button-primary','Send →')}</div></div></div></section><footer class="muse-footer">Your journal is private.</footer></main>`);
const atlas = shell('envision',`<main class="muse-page">${header('Envision')}${tabs(['Life Atlas','Visions','Bucket List'])}<section class="muse-lifeatlas-hero"><div class="muse-lifeatlas-hero-copy"><p>The art of becoming</p><h2 class="muse-lifeatlas-hero-title">Your 2027</h2><p>Ten areas of life, and the aspirations you're growing in each.</p>${button('Revisit My 2027')}</div><div class="muse-lifeatlas-hero-sky"><svg class="muse-lifeatlas-constellation" data-web viewBox="0 0 400 100"></svg><dl class="muse-lifeatlas-counts">${['Aspirations','Achieved','Milestones'].map(label=>`<div><dt>${label}</dt><dd>0</dd></div>`).join('')}</dl></div></section></main>`);
const also = title=>`<button class="muse-desk-also"><span class="muse-desk-pick-cover" style="aspect-ratio:2/3"><span class="muse-cal-cover-blank">Book</span></span><span class="muse-desk-also-copy"><strong>${title}</strong><small>Example Author</small><span class="muse-desk-also-meter"><i></i></span><small>0% read</small></span></button>`;
const books = shell('collections',`<main class="muse-page muse-collections">${header('Books',button('Books settings','','⚙'))}<div class="muse-dv4"><div class="muse-dash-reading"><div class="muse-desk-reading"><h3>Currently reading</h3><div class="muse-desk-split"><div class="muse-desk-current"><p>Current read</p><article class="muse-desk-spot"><div class="muse-desk-spot-cover" style="aspect-ratio:2/3">Cover</div><div class="muse-desk-spot-body"><h4>Current book</h4><p>Example Author</p><p>1% · 3 of 496 pages</p></div><div class="muse-desk-spot-actions">${button('Continue reading')}${button('Log progress','','+')}${button('More','','…')}</div></article></div><div class="muse-desk-others"><div class="muse-desk-others-head"><span>Also reading</span><span class="muse-desk-others-nav">${button('Previous books','','‹')}${button('Next books','','›')}</span></div><div class="muse-desk-picks">${also('Forever, Interrupted')}${also("I'm Thinking of Ending Things")}</div></div></div></div></div></div></main>`);
const planner = shell('planner',`<main class="muse-page muse-planner-page">${header('Planner')}${tabs(['Tasks','Intentions','Reflections'])}<p>Scheduled Board · Task List</p><div class="muse-planner-layout"><div class="muse-planner-days"><section class="muse-planner-day"><div class="muse-day-drop"><header class="muse-planner-day-heading">Sunday 6</header><div class="muse-day-content"><p>A little breathing room.</p></div><form class="muse-task-quick-add"><input placeholder="Add a task…">${button('Add task','','+')}</form></div></section></div></div></main>`);
const cosmic = shell('whimsy',`<main class="muse-page muse-whimsy-page muse-observatory">${header('The Cosmic Observatory')}<header class="muse-whimsy-experience-header"><div class="muse-whimsy-experience-side"><span class="muse-whimsy-experience-context">Local sky. Personal meaning.</span><div class="muse-whimsy-experience-actions">${button('My Cosmic Profile','muse-cosmic-profile-button','<span class="muse-zodiac-tile">♍</span><span><small>My Cosmic Profile</small>Virgo · birth details</span>')}</div></div></header>${tabs(['Horoscopes','Birth Chart','Library'])}<section><h2>Your birth chart</h2></section></main>`);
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
  check(await page.evaluate(()=>Math.abs(document.querySelector('.muse-day-drop').getBoundingClientRect().bottom-(document.querySelector('.muse-bottom-navigation').getBoundingClientRect().top-8))<2),`${width}: Planner card reaches within eight points of navigation`);
  await load(cosmic);
  check(await page.evaluate(()=>{const header=document.querySelector('.muse-header-layout').getBoundingClientRect(),profile=document.querySelector('.muse-native-cosmic-profile').getBoundingClientRect();return Math.abs(header.right-profile.right)<2&&Math.abs(header.top-profile.top)<2;}),`${width}: Cosmic Profile sits at the top right`);
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${width}: Observatory has no horizontal overflow`);
  if(width===440)await page.screenshot({path:resolve(shots,'observatory.png')});
  if(width===440)for(const theme of themes){
    await page.setContent(journal.replace('data-theme="afterglow"',`data-theme="${theme.id}"`));
    const paint=()=>{const c=getComputedStyle(document.querySelector('.mj-workspace'));return [c.backgroundColor,c.backgroundImage,c.borderColor,c.color,c.fontFamily];};
    const before=await page.evaluate(paint);
    await page.addScriptTag({content:nativeViewportScript({top:62,bottom:34,left:0,right:0},'null')});
    await page.addScriptTag({content:nativeMobileLayoutScript('null')});
    check(JSON.stringify(await page.evaluate(paint))===JSON.stringify(before),`${theme.id}: Journal theme paint and typeface are unchanged`);
  }
  check(errors.length===0,`${width}: no uncaught fixture errors (${errors.join("; ")})`);
  await page.close();
 }
 console.log(`${checks} isolated layout checks passed. Screenshots: ${shots}`);
}finally{await browser.close();}
