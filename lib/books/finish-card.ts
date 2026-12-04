import type {Book,ReadingSession} from '@/lib/whimsy/models';
import {bookReads,readOpinion,readStats,type ReadEntry} from '@/lib/whimsy/reading-cycles';
import {bookPosition} from '@/lib/whimsy/books';

/**
 * Share a finished book (Dec 4): an Instagram-Story image (1080×1920) of one finished read, drawn on this device in
 * the reader's current theme. Nothing is saved or uploaded by Muse; Books stays the only owner of the read.
 * Shows the cover, title, author, page count, sessions, time read, rating and the read's emojis. No dates.
 * A read in progress can be shared too ("currently reading"): how far in, pages so far, sessions and time so far.
 */
export type FinishCard={state:'finished'|'reading';title:string;author?:string;coverUrl?:string;pages?:number;page?:number;percent?:number;sessions:number;seconds:number;rating?:number;emojis:string[];readNumber:number;favorite?:boolean};
export type FinishTemplate='starlight'|'receipt'|'polaroid'|'poster';
export const finishTemplates:{id:FinishTemplate;label:string;note:string}[]=[
 {id:'starlight',label:'Starlight',note:'The cover glowing in your theme’s sky'},
 {id:'receipt',label:'Receipt',note:'An itemised reading receipt'},
 {id:'polaroid',label:'Polaroid',note:'A taped snapshot with emoji stickers'},
 {id:'poster',label:'Poster',note:'Big type and big numbers'},
];
export const CARD_W=1080,CARD_H=1920;

/** The reads a card can be made for, newest first: the read in progress (when the book is being read) and every finished read. */
export function shareableReads(book:Book):ReadEntry[]{return bookReads(book).filter(r=>r.open?book.status==='reading'||book.status==='paused':!!r.completion).reverse();}

export function finishCardFor(book:Book,sessions:ReadingSession[],read:ReadEntry,today:string):FinishCard{
 const stats=readStats(book,sessions,read,today),opinion=read.completion?readOpinion(book,read.completion):{};
 const total=book.totalPages&&book.totalPages>0?book.totalPages:undefined;
 if(read.open){const page=bookPosition(book,sessions),percent=total&&page?Math.min(99,Math.max(1,Math.round(page/total*100))):undefined;
  return {state:'reading',title:book.title,...(book.author?{author:book.author}:{}),...(book.coverUrl?{coverUrl:book.coverUrl}:{}),...(total?{pages:total}:{}),...(page?{page}:{}),...(percent?{percent}:{}),sessions:stats.sessions,seconds:stats.seconds,emojis:[],readNumber:read.number};}
 const pages=total??(stats.pages>0?stats.pages:undefined);
 return {state:'finished',title:book.title,...(book.author?{author:book.author}:{}),...(book.coverUrl?{coverUrl:book.coverUrl}:{}),...(pages?{pages}:{}),sessions:stats.sessions,seconds:stats.seconds,
  ...(opinion.rating!==undefined?{rating:opinion.rating}:{}),emojis:(opinion.emojis??[]).slice(0,6),readNumber:read.number,...(read.completion?.favorite?{favorite:true}:{})};
}

/** "8h 20m", "45m", or null when no time was recorded. */
export function readTime(seconds:number){if(seconds<60)return null;const m=Math.round(seconds/60),h=Math.floor(m/60),r=m%60;return h?`${h}h${r?` ${r}m`:''}`:`${m}m`;}
/** The facts a card shows, in order, leaving out what is unknown. */
export function cardFacts(c:FinishCard){
 const time=readTime(c.seconds);
 if(c.state==='reading')return [...(c.page?[{value:c.pages?`${c.page.toLocaleString('en-US')}/${c.pages.toLocaleString('en-US')}`:c.page.toLocaleString('en-US'),label:'pages'}]:c.pages?[{value:c.pages.toLocaleString('en-US'),label:'pages'}]:[]),...(c.sessions?[{value:String(c.sessions),label:c.sessions===1?'session':'sessions'}]:[]),...(time?[{value:time,label:'so far'}]:[])];
 return [...(c.pages?[{value:c.pages.toLocaleString('en-US'),label:c.pages===1?'page':'pages'}]:[]),...(c.sessions?[{value:String(c.sessions),label:c.sessions===1?'session':'sessions'}]:[]),...(time?[{value:time,label:'read'}]:[])];
}
export const cardFileName=(c:FinishCard,t:FinishTemplate)=>`muse-${c.state==='reading'?'reading-':''}${c.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'book'}-${t}.png`;

/** The card's one line of context: finished, or how far in. */
export function cardKicker(c:FinishCard){return c.state==='reading'?(c.percent?`Currently reading · ${c.percent}% in`:'Currently reading'):c.readNumber>1?`Just finished · read ${c.readNumber}`:'Just finished';}
const spaced=(s:string)=>s.toUpperCase().split('').join(' ');

// ── Theme ──────────────────────────────────────────────────────────────────────────────────────────────────────
export type CardTheme={a:string;b:string;pop:string;bg:string;ink:string;dark:boolean;serif:string;sans:string};
type RGB=[number,number,number];
/** Any CSS colour the theme uses (color-mix, oklch, var) as rgb, by letting the browser paint it. */
function resolveColor(value:string,probe:HTMLElement,px:CanvasRenderingContext2D):RGB|null{
 probe.style.color='';probe.style.color=value;if(!probe.style.color)return null;
 px.clearRect(0,0,1,1);px.fillStyle='#000';px.fillStyle=getComputedStyle(probe).color;px.fillRect(0,0,1,1);
 const d=px.getImageData(0,0,1,1).data;return [d[0],d[1],d[2]];
}
const hex=([r,g,b]:RGB)=>`rgb(${r},${g},${b})`;
const lum=([r,g,b]:RGB)=>(0.2126*r+0.7152*g+0.0722*b)/255;
export function readCardTheme():CardTheme{
 const probe=document.createElement('span');probe.style.cssText='position:fixed;left:-9999px;top:0';document.body.append(probe);
 const px=document.createElement('canvas').getContext('2d',{willReadFrequently:true})!;px.canvas.width=px.canvas.height=1;
 const get=(v:string,fallback:RGB)=>resolveColor(`var(${v})`,probe,px)??fallback;
 const style=getComputedStyle(document.body);
 const a=get('--accent-primary',[124,92,255]),b=get('--accent-secondary',[56,214,196]),pop=get('--accent-pop',[255,92,170]),bg=get('--background',[8,8,20]),ink=get('--foreground',[255,255,255]);
 probe.remove();
 const font=(v:string,f:string)=>style.getPropertyValue(v).trim()||f;
 return {a:hex(a),b:hex(b),pop:hex(pop),bg:hex(bg),ink:hex(ink),dark:lum(bg)<0.5,serif:font('--font-editorial','Georgia, serif'),sans:font('--font-interface','system-ui, sans-serif')};
}

// ── Drawing helpers ───────────────────────────────────────────────────────────────────────────────────────────
type Ctx=CanvasRenderingContext2D;
function rounded(c:Ctx,x:number,y:number,w:number,h:number,r:number){c.beginPath();c.roundRect(x,y,w,h,r);}
/** A Muse sparkle: four curved points. */
function sparkle(c:Ctx,x:number,y:number,r:number,fill:string,alpha=1){
 c.save();c.globalAlpha=alpha;c.fillStyle=fill;c.beginPath();const k=r*.18;
 c.moveTo(x,y-r);c.quadraticCurveTo(x+k,y-k,x+r,y);c.quadraticCurveTo(x+k,y+k,x,y+r);c.quadraticCurveTo(x-k,y+k,x-r,y);c.quadraticCurveTo(x-k,y-k,x,y-r);c.fill();c.restore();
}
/** A seeded scatter, so a card looks the same every time it is drawn. */
function seeded(seed:string){let h=2166136261;for(const ch of seed)h=Math.imul(h^ch.charCodeAt(0),16777619);return ()=>{h^=h<<13;h^=h>>>17;h^=h<<5;return ((h>>>0)%10000)/10000;};}
function stars(c:Ctx,seed:string,colors:string[],count:number,area={x:0,y:0,w:CARD_W,h:CARD_H}){
 const rnd=seeded(seed);for(let i=0;i<count;i++){const x=area.x+rnd()*area.w,y=area.y+rnd()*area.h,big=rnd()>.86;
  if(big)sparkle(c,x,y,10+rnd()*22,colors[i%colors.length],.55+rnd()*.4);else{c.save();c.globalAlpha=.25+rnd()*.55;c.fillStyle='#fff';c.beginPath();c.arc(x,y,1.5+rnd()*2.5,0,Math.PI*2);c.fill();c.restore();}}
}
/** Wraps text to at most `lines` lines, shrinking the font until it fits, and returns the height used. */
function wrapText(c:Ctx,text:string,x:number,y:number,maxW:number,{size,min=size*.6,lines=2,lead=1.12,font,align='center'}:{size:number;min?:number;lines?:number;lead?:number;font:(s:number)=>string;align?:CanvasTextAlign}){
 let s=size,rows:string[]=[];
 for(;s>=min;s-=4){c.font=font(s);rows=[];let line='';for(const word of text.split(/\s+/)){const t=line?`${line} ${word}`:word;if(c.measureText(t).width>maxW&&line){rows.push(line);line=word;}else line=t;}if(line)rows.push(line);if(rows.length<=lines&&rows.every(r=>c.measureText(r).width<=maxW))break;}
 if(rows.length>lines){rows=rows.slice(0,lines);let last=rows[lines-1];while(last.length>1&&c.measureText(`${last}…`).width>maxW)last=last.slice(0,-1);rows[lines-1]=`${last.trimEnd()}…`;}
 c.textAlign=align;c.textBaseline='alphabetic';rows.forEach((r,i)=>c.fillText(r,x,y+s+i*s*lead));return rows.length*s*lead;
}
function fiveStar(c:Ctx,x:number,y:number,r:number){c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.45:r;c.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);}c.closePath();}
/** Five stars, filled to the rating (halves included), centred on x. */
function ratingStars(c:Ctx,rating:number,cx:number,y:number,r:number,fill:string,empty:string){
 const gap=r*2.5,start=cx-gap*2;
 for(let i=0;i<5;i++){const x=start+i*gap;fiveStar(c,x,y,r);c.fillStyle=empty;c.fill();const part=Math.max(0,Math.min(1,rating-i));
  if(part>0){c.save();fiveStar(c,x,y,r);c.clip();c.fillStyle=fill;c.fillRect(x-r,y-r,r*2*part,r*2);c.restore();}}
}
function progressBar(c:Ctx,x:number,y:number,w:number,h:number,percent:number,fill:string,track:string,t:CardTheme){
 rounded(c,x,y,w,h,h/2);c.fillStyle=track;c.fill();const g=c.createLinearGradient(x,0,x+w,0);g.addColorStop(0,t.b);g.addColorStop(1,fill);rounded(c,x,y,Math.max(h,w*percent/100),h,h/2);c.fillStyle=g;c.fill();
 sparkle(c,x+Math.max(h,w*percent/100),y+h/2,h*1.3,'#fff');
}
function drawCover(c:Ctx,img:CanvasImageSource|null,card:FinishCard,x:number,y:number,w:number,h:number,r:number,t:CardTheme){
 c.save();rounded(c,x,y,w,h,r);c.clip();
 if(img){const iw=(img as HTMLImageElement).width,ih=(img as HTMLImageElement).height,scale=Math.max(w/iw,h/ih);c.drawImage(img,x+(w-iw*scale)/2,y+(h-ih*scale)/2,iw*scale,ih*scale);}
 else{const g=c.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,t.a);g.addColorStop(1,t.pop);c.fillStyle=g;c.fillRect(x,y,w,h);stars(c,card.title,['#fff'],18,{x,y,w,h});
  c.fillStyle='#fff';wrapText(c,card.title,x+w/2,y+h*.32,w*.8,{size:w*.12,lines:4,font:s=>`italic 600 ${s}px ${t.serif}`});}
 c.restore();
}
function wordmark(c:Ctx,x:number,y:number,size:number,ink:string,star:string,t:CardTheme,align:'left'|'center'='center'){
 c.font=`800 ${size}px ${t.sans}`;c.textBaseline='middle';const w=c.measureText('muse').width,total=w+size*.7,left=align==='center'?x-total/2:x;
 c.fillStyle=ink;c.textAlign='left';c.fillText('muse',left,y);sparkle(c,left+w+size*.38,y-size*.08,size*.3,star);
}
function emojiRow(c:Ctx,emojis:string[],cx:number,y:number,size:number){if(!emojis.length)return;c.fillStyle='#000';c.globalAlpha=1;c.font=`${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText(emojis.join(' '),cx,y);}
const mix=(a:string,alpha:number)=>a.replace('rgb(','rgba(').replace(')',`,${alpha})`);

// ── Templates ─────────────────────────────────────────────────────────────────────────────────────────────────
function starlight(c:Ctx,card:FinishCard,img:CanvasImageSource|null,t:CardTheme){
 const g=c.createLinearGradient(0,0,0,CARD_H);g.addColorStop(0,'#07061a');g.addColorStop(1,'#120a2c');c.fillStyle=g;c.fillRect(0,0,CARD_W,CARD_H);
 for(const [col,x,y,r] of [[t.a,200,420,760],[t.b,960,980,700],[t.pop,240,1600,720]] as [string,number,number,number][]){const rg=c.createRadialGradient(x,y,0,x,y,r);rg.addColorStop(0,mix(col,.55));rg.addColorStop(1,mix(col,0));c.fillStyle=rg;c.fillRect(0,0,CARD_W,CARD_H);}
 stars(c,card.title+'sky',[t.b,t.pop,'#fff'],140);
 wordmark(c,CARD_W/2,150,56,'#fff',t.b,t);
 c.fillStyle=mix('rgb(255,255,255)',.75);c.font=`700 30px ${t.sans}`;c.textAlign='center';c.textBaseline='middle';c.fillText(spaced(cardKicker(card)),CARD_W/2,240);
 const cw=560,ch=840,cx=(CARD_W-cw)/2,cy=310;
 c.save();c.shadowColor=t.pop;c.shadowBlur=120;rounded(c,cx,cy,cw,ch,26);c.fillStyle=t.a;c.fill();c.restore();
 drawCover(c,img,card,cx,cy,cw,ch,26,t);
 c.save();c.strokeStyle=mix('rgb(255,255,255)',.35);c.lineWidth=3;rounded(c,cx,cy,cw,ch,26);c.stroke();c.restore();
 sparkle(c,cx+cw-6,cy+20,46,'#fff');sparkle(c,cx+24,cy+ch-30,28,t.b);
 let y=cy+ch+60;c.fillStyle='#fff';y+=wrapText(c,card.title,CARD_W/2,y,900,{size:84,lines:2,font:s=>`italic 600 ${s}px ${t.serif}`});
 if(card.author){c.fillStyle=mix('rgb(255,255,255)',.72);c.font=`500 38px ${t.sans}`;c.textAlign='center';c.textBaseline='top';c.fillText(card.author,CARD_W/2,y+14);y+=62;}
 if(card.rating!==undefined){ratingStars(c,card.rating,CARD_W/2,y+62,30,'#ffd66b',mix('rgb(255,255,255)',.18));y+=104;}
 if(card.emojis.length){emojiRow(c,card.emojis,CARD_W/2,y+54,76);y+=112;}
 if(card.state==='reading'&&card.percent){progressBar(c,190,y+40,700,22,card.percent,'#fff',mix('rgb(255,255,255)',.18),t);y+=100;}
 const facts=cardFacts(card);if(facts.length){
  c.font=`700 34px ${t.sans}`;const parts=facts.map(f=>`${f.value} ${f.label}`),widths=parts.map(p=>c.measureText(p).width+64),total=widths.reduce((a,b)=>a+b,0)+(parts.length-1)*18;let x=(CARD_W-total)/2;const py=Math.min(y+30,CARD_H-170);
  parts.forEach((p,i)=>{rounded(c,x,py,widths[i],76,38);c.fillStyle=mix('rgb(255,255,255)',.12);c.fill();c.strokeStyle=mix('rgb(255,255,255)',.28);c.lineWidth=2;c.stroke();c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.fillText(p,x+widths[i]/2,py+39);x+=widths[i]+18;});
 }
}

function receipt(c:Ctx,card:FinishCard,img:CanvasImageSource|null,t:CardTheme){
 const g=c.createLinearGradient(0,0,CARD_W,CARD_H);g.addColorStop(0,t.a);g.addColorStop(.55,t.pop);g.addColorStop(1,t.b);c.fillStyle=g;c.fillRect(0,0,CARD_W,CARD_H);
 stars(c,card.title+'confetti',['#fff'],60);
 const x=130,w=820,top=170,bottom=1760,ink='#1d1530',muted='#6e6680',zig=22;
 c.save();c.shadowColor='rgba(20,0,40,.35)';c.shadowBlur=60;c.shadowOffsetY=24;c.beginPath();c.moveTo(x,top+zig);
 for(let i=0;i<=w/zig/2;i++){c.lineTo(x+i*zig*2,top+(i%2?0:zig));c.lineTo(Math.min(x+w,x+i*zig*2+zig),top+(i%2?zig:0));}
 c.lineTo(x+w,bottom);for(let i=Math.ceil(w/zig/2);i>=0;i--)c.lineTo(x+i*zig*2,bottom-(i%2?zig:0));c.closePath();c.fillStyle='#fffdf7';c.fill();c.restore();
 const mid=x+w/2,mono=(s:number,wt=600)=>`${wt} ${s}px ui-monospace, "SF Mono", Menlo, monospace`;
 const dash=(y:number)=>{c.save();c.setLineDash([10,10]);c.strokeStyle='#c9c1d6';c.lineWidth=3;c.beginPath();c.moveTo(x+60,y);c.lineTo(x+w-60,y);c.stroke();c.restore();};
 c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';c.font=mono(30,800);c.fillText(card.state==='reading'?'M U S E   P R O G R E S S   R E P O R T':'M U S E   R E A D I N G   R E C E I P T',mid,top+100);
 c.font=mono(24,500);c.fillStyle=muted;c.fillText(card.state==='reading'?'STILL IN IT  ·  SEND HELP':card.readNumber>1?`READ No. ${card.readNumber}  ·  BOOK CLUB OF ONE`:'BOOK CLUB OF ONE',mid,top+145);dash(top+190);
 const cw=300,ch=450;drawCover(c,img,card,mid-cw/2,top+230,cw,ch,14,t);
 let y=top+230+ch+30;c.fillStyle=ink;y+=wrapText(c,card.title,mid,y,700,{size:60,lines:2,font:s=>`italic 650 ${s}px ${t.serif}`});
 if(card.author){c.font=mono(28,500);c.fillStyle=muted;c.textAlign='center';c.textBaseline='top';c.fillText(card.author.toUpperCase(),mid,y+12);y+=56;}
 dash(y+30);y+=70;
 const rows:[string,string][]=[...(card.percent?[['PROGRESS',`${card.percent}%`] as [string,string]]:[]),...cardFacts(card).map(f=>[f.label==='read'?'TIME READ':f.label==='so far'?'TIME SO FAR':f.label.toUpperCase(),f.value] as [string,string]),...(card.favorite?[['FAVOURITE','YES ♥'] as [string,string]]:[])];
 c.font=mono(34,600);for(const [k,v] of rows){c.fillStyle=ink;c.textAlign='left';c.textBaseline='middle';c.fillText(k,x+70,y);c.textAlign='right';c.fillText(v,x+w-70,y);
  c.save();c.setLineDash([3,10]);c.strokeStyle='#c9c1d6';c.lineWidth=3;c.beginPath();c.moveTo(x+70+c.measureText(k).width+20,y+8);c.lineTo(x+w-70-c.measureText(v).width-20,y+8);c.stroke();c.restore();y+=66;}
 if(card.rating!==undefined){c.textAlign='left';c.fillStyle=ink;c.fillText('RATING',x+70,y);ratingStars(c,card.rating,x+w-70-26*2.5*2-26,y,24,t.pop,'#e6e0ee');y+=66;}
 if(card.emojis.length){c.textAlign='left';c.fillStyle=ink;c.font=mono(34,600);c.fillText('VIBES',x+70,y);c.fillStyle='#000';c.font=`52px "Apple Color Emoji","Segoe UI Emoji",sans-serif`;c.textAlign='right';c.fillText(card.emojis.join(''),x+w-70,y);y+=76;}
 dash(y+6);y+=60;c.fillStyle=ink;c.font=mono(40,800);c.textAlign='left';c.fillText('TOTAL',x+70,y);c.textAlign='right';c.fillText(card.state==='reading'?'TO BE CONTINUED ✦':'1 BOOK, FINISHED ✦',x+w-70,y);
 const by=Math.max(y+80,bottom-250),rnd=seeded(card.title+'bars');let bx=x+150;c.fillStyle=ink;while(bx<x+w-150){const bw=2+Math.floor(rnd()*7);c.fillRect(bx,by,bw,110);bx+=bw+3+Math.floor(rnd()*6);}
 c.font=mono(24,500);c.fillStyle=muted;c.textAlign='center';c.fillText('THANK YOU FOR READING  ·  hellomuse.life',mid,by+150);
}

function polaroid(c:Ctx,card:FinishCard,img:CanvasImageSource|null,t:CardTheme){
 const g=c.createLinearGradient(0,0,CARD_W,CARD_H);
 if(t.dark){g.addColorStop(0,'#16112e');g.addColorStop(1,'#0b0a1c');}else{g.addColorStop(0,'#fff6fb');g.addColorStop(1,'#f3f0ff');}
 c.fillStyle=g;c.fillRect(0,0,CARD_W,CARD_H);
 for(const [col,x,y,r] of [[t.pop,980,240,620],[t.b,80,1300,700],[t.a,900,1750,520]] as [string,number,number,number][]){const rg=c.createRadialGradient(x,y,0,x,y,r);rg.addColorStop(0,mix(col,t.dark?.45:.35));rg.addColorStop(1,mix(col,0));c.fillStyle=rg;c.fillRect(0,0,CARD_W,CARD_H);}
 const ink=t.dark?'#fff':'#231a3b',soft=t.dark?'rgba(255,255,255,.72)':'rgba(35,26,59,.7)';
 wordmark(c,90,140,48,ink,t.pop,t,'left');
 c.fillStyle=soft;c.font=`italic 500 44px ${t.serif}`;c.textAlign='right';c.textBaseline='middle';c.fillText(card.state==='reading'?(card.percent?`${card.percent}% in`:'currently reading'):'just finished',CARD_W-90,140);
 c.save();c.translate(CARD_W/2,800);c.rotate(-.06);const pw=700,ph=920,cw=620,ch=720;
 c.shadowColor='rgba(0,0,0,.35)';c.shadowBlur=50;c.shadowOffsetY=26;c.fillStyle='#fffdf8';c.fillRect(-pw/2,-ph/2,pw,ph);c.shadowColor='transparent';
 drawCover(c,img,card,-cw/2,-ph/2+40,cw,ch,4,t);
 c.fillStyle='#2a2140';wrapText(c,card.title,0,ph/2-150,cw,{size:52,lines:2,font:s=>`italic 600 ${s}px ${t.serif}`});
 c.rotate(.12);c.fillStyle=mix(t.b,.55);c.fillRect(-120,-ph/2-30,240,62);c.restore();
 const rnd=seeded(card.title+'stickers'),spots:[number,number][]=[[150,420],[940,560],[120,1180],[960,1220],[200,1330],[900,320]];
 card.emojis.forEach((e,i)=>{const [x,y]=spots[i%spots.length];c.save();c.fillStyle='#000';c.translate(x,y);c.rotate((rnd()-.5)*.6);c.font=`${110+rnd()*30}px "Apple Color Emoji","Segoe UI Emoji",sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText(e,0,0);c.restore();});
 let y=1370;if(card.author){c.fillStyle=soft;c.font=`500 40px ${t.sans}`;c.textAlign='center';c.textBaseline='middle';c.fillText(`by ${card.author}`,CARD_W/2,y);y+=80;}
 if(card.rating!==undefined){ratingStars(c,card.rating,CARD_W/2,y+20,34,t.pop,t.dark?'rgba(255,255,255,.18)':'rgba(35,26,59,.14)');y+=110;}
 if(card.state==='reading'&&card.percent){progressBar(c,190,y,700,20,card.percent,t.pop,t.dark?'rgba(255,255,255,.16)':'rgba(35,26,59,.12)',t);y+=80;}
 const facts=cardFacts(card);if(facts.length){c.fillStyle=ink;c.font=`700 40px ${t.sans}`;c.textAlign='center';c.textBaseline='middle';c.fillText(facts.map(f=>`${f.value} ${f.label}`).join('   ✦   '),CARD_W/2,Math.min(y+30,CARD_H-140));}
 stars(c,card.title+'polaroid',[t.pop,t.b,t.a],26,{x:0,y:1500,w:CARD_W,h:420});
}

function poster(c:Ctx,card:FinishCard,img:CanvasImageSource|null,t:CardTheme){
 const g=c.createLinearGradient(0,0,CARD_W,CARD_H);g.addColorStop(0,t.a);g.addColorStop(1,t.pop);c.fillStyle=g;c.fillRect(0,0,CARD_W,CARD_H);
 c.fillStyle='rgba(10,6,30,.28)';c.fillRect(0,0,CARD_W,CARD_H);
 stars(c,card.title+'poster',['#fff',t.b],50);
 c.save();c.fillStyle='#fff';c.font=`italic 700 250px ${t.serif}`;c.textAlign='left';c.textBaseline='alphabetic';const word=card.state==='reading'?(card.percent?`${card.percent}%`:'Reading'):'Finished',echo=card.state==='reading'?'in…':'Finished';
 let size=250;c.font=`italic 700 ${size}px ${t.serif}`;while(size>120&&Math.max(c.measureText(word).width,c.measureText(echo).width)>CARD_W-110){size-=8;c.font=`italic 700 ${size}px ${t.serif}`;}
 c.fillText(word,50,90+size*.96);c.lineWidth=4;c.strokeStyle='rgba(255,255,255,.55)';c.strokeText(echo,50,90+size*1.88);c.restore();
 c.save();c.translate(600,1020);c.rotate(.05);c.shadowColor='rgba(0,0,0,.45)';c.shadowBlur=60;c.shadowOffsetY=30;c.fillStyle='#000';rounded(c,-200,-300,400,600,18);c.fill();c.restore();
 c.save();c.translate(600,1020);c.rotate(.05);drawCover(c,img,card,-200,-300,400,600,18,t);c.restore();
 sparkle(c,860,700,60,'#fff');sparkle(c,330,1240,34,t.b);
 c.fillStyle='#fff';const ty=640;c.textAlign='left';let used=wrapText(c,card.title,70,ty,330,{size:58,lines:5,min:36,font:s=>`italic 650 ${s}px ${t.serif}`,align:'left'});
 if(card.author){c.font=`600 30px ${t.sans}`;c.fillStyle='rgba(255,255,255,.8)';c.textBaseline='top';c.fillText(card.author,70,ty+used+18);used+=60;}
 if(card.rating!==undefined)ratingStars(c,card.rating,70+30*2.5*2,ty+used+70,26,'#fff','rgba(255,255,255,.28)');
 const facts=cardFacts(card),top=1400,colW=(CARD_W-140)/Math.max(1,facts.length);
 c.strokeStyle='rgba(255,255,255,.45)';c.lineWidth=3;c.beginPath();c.moveTo(70,top-30);c.lineTo(CARD_W-70,top-30);c.stroke();
 facts.forEach((f,i)=>{const x=70+colW*i+colW/2;c.fillStyle='#fff';c.textAlign='center';c.textBaseline='alphabetic';c.font=`700 ${f.value.length>5?84:110}px ${t.serif}`;c.fillText(f.value,x,top+110);c.font=`800 28px ${t.sans}`;c.fillStyle='rgba(255,255,255,.82)';c.fillText(f.label.toUpperCase().split('').join(' '),x,top+165);});
 if(card.emojis.length)emojiRow(c,card.emojis,CARD_W/2,top+290,84);
 wordmark(c,CARD_W/2,CARD_H-110,52,'#fff',t.b,t);
}

const painters:Record<FinishTemplate,(c:Ctx,card:FinishCard,img:CanvasImageSource|null,t:CardTheme)=>void>={starlight,receipt,polaroid,poster};
export function drawFinishCard(canvas:HTMLCanvasElement,card:FinishCard,template:FinishTemplate,cover:CanvasImageSource|null,theme:CardTheme){
 canvas.width=CARD_W;canvas.height=CARD_H;const c=canvas.getContext('2d')!;c.clearRect(0,0,CARD_W,CARD_H);c.save();painters[template](c,card,cover,theme);c.restore();
}

/** The cover through Muse's own cover route, so the canvas can be saved; null when it can't be fetched. */
export async function loadCover(url:string|undefined):Promise<ImageBitmap|null>{
 if(!url)return null;
 try{const r=await fetch('/api/books/cover',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url})});if(!r.ok)return null;return await createImageBitmap(await r.blob());}catch{return null;}
}
