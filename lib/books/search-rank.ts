/**
 * Book search relevance (Dec 2026). Providers return their own order (Google's is popularity-heavy), so Muse
 * re-ranks every page against the reader's words: exact title, then title prefix, then all words present,
 * then author/series matches; small typos are tolerated but never beat a strong exact match. Pure functions.
 */
import type {BookCandidate} from './metadata';
import {seriesKey,verifiedIssues,type ComicDetails} from './comics';

const abbreviations:Record<string,string>={dr:'doctor',mr:'mister',mrs:'missus',st:'saint',vol:'volume',vs:'versus',bk:'book',pt:'part',no:'number',jr:'junior',sr:'senior',ff:'fantastic four',xmen:'x men',spiderman:'spider man'};
const stop=new Set(['a','an','the','of','and','or','to','in','on','for','by','with']);

/** Lowercase, accents and punctuation removed, "&" read as "and", common abbreviations expanded. */
export function normalizeText(value:string){
 return value.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/&/g,' and ').replace(/['’]/g,'').replace(/[^a-z0-9#]+/g,' ').trim()
  .split(/\s+/).filter(Boolean).map(w=>abbreviations[w]??w).join(' ');
}
const words=(s:string)=>normalizeText(s).replace(/#/g,' ').split(' ').filter(Boolean);
const content=(ws:string[])=>ws.filter(w=>!stop.has(w));

/** Damerau-free edit distance, bounded (stops early above `max`). */
function distance(a:string,b:string,max:number){
 if(Math.abs(a.length-b.length)>max)return max+1;
 let prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){const cur=[i];let best=i;for(let j=1;j<=b.length;j++){cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));best=Math.min(best,cur[j]);}if(best>max)return max+1;prev=cur;}
 return prev[b.length];
}
/** A query word matches a title word exactly, as a prefix (the word still being typed), or within a small typo. */
function wordMatch(q:string,pool:string[],last:boolean):number{
 if(pool.includes(q))return 1;
 if(pool.some(w=>w.startsWith(q)&&(last||q.length>=4)))return 0.9;
 if(q.length>=5&&pool.some(w=>distance(q,w,q.length>=8?2:1)<=(q.length>=8?2:1)))return 0.7;
 return 0;
}

const noise=/\b(?:how well do you know|coloring book|colouring book|summary of|summary and analysis|study guide|workbook|quiz|trivia|unofficial|analysis of|sparknotes|cliffsnotes|fan ?fiction|journal for fans|notebook)\b/;
const bundle=/\b(?:bundle|box ?set|boxed set|collection set|books? \d+ ?[-–] ?\d+)\b|\s\/\s/;

export function relevance(query:string,c:Pick<BookCandidate,'title'|'authors'>&{subtitle?:string;series?:string;comic?:ComicDetails}){
 const q=words(query),qc=content(q);if(!q.length)return 0;
 const title=normalizeText(c.title).replace(/#/g,' ').replace(/\s+/g,' ').trim(),full=normalizeText(c.subtitle?`${c.title} ${c.subtitle}`:c.title).replace(/#/g,' ').replace(/\s+/g,' ').trim();
 const qs=q.join(' '),tw=title.split(' '),fw=full.split(' '),aw=c.authors.flatMap(a=>words(a)),sw=c.series?words(c.series):[];
 let score=0;
 if(title===qs||full===qs)score+=100;
 else if(title.startsWith(qs)||full.startsWith(qs))score+=70;
 else if(` ${full} `.includes(` ${qs} `))score+=45;
 // Word coverage: every content word in the title/subtitle, the author or the series.
 const terms=qc.length?qc:q;let covered=0,inTitle=0;
 terms.forEach((w,i)=>{const last=i===terms.length-1;const t=wordMatch(w,fw,last),a=wordMatch(w,aw,last),s=wordMatch(w,sw,last);const best=Math.max(t,a*0.8,s*0.8);covered+=best;inTitle+=t;});
 score+=40*(covered/terms.length)+15*(inTitle/terms.length);
 if(covered/terms.length<0.5)score-=40;
 // Author-only queries ("sarah j maas") still surface the author's books.
 if(aw.length&&terms.every(w=>wordMatch(w,aw,false)>0))score+=30;
 // Shorter, cleaner titles win ties; extra unrelated words cost a little.
 score-=Math.min(12,Math.max(0,tw.length-q.length)*1.2);
 // Issue queries ("Books of Doom #1"): the series itself, and any edition that verifiably contains that issue.
 const issue=query.match(/^(.*?)\s*#\s*(\d{1,4})\s*$/);
 if(issue){
  const series=normalizeText(issue[1]),n=Number(issue[2]),runs=verifiedIssues(c.comic);
  if(runs.some(run=>seriesKey(run.series)===seriesKey(issue[1])&&n>=run.from&&n<=run.to))score+=60;
  else if(series&&(title===series||title.startsWith(`${series} `)||full.endsWith(series)))score+=45;
 }
 if(noise.test(full)&&!noise.test(qs))score-=60;
 if(bundle.test(normalizeText(c.title)+' '+c.title)&&!/bundle|box|set|collection|books/.test(qs))score-=25;
 return score;
}

/** Stable re-rank: relevance first, provider order breaks ties. */
export function rankCandidates<T extends Pick<BookCandidate,'title'|'authors'>&{subtitle?:string;series?:string;comic?:ComicDetails}>(query:string,list:T[]):T[]{
 return list.map((c,i)=>({c,i,s:relevance(query,c)})).sort((a,b)=>b.s-a.s||a.i-b.i).map(x=>x.c);
}
