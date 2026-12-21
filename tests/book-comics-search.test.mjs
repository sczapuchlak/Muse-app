import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.mjs';

const c=load('lib/books/comics');
const r=load('lib/books/search-rank');
const m=load('lib/books/metadata');

test('publisher "Collects" lines become verified issue runs',()=>{
 assert.deepEqual(c.collectsFromDescription('Collects Books of Doom #1-6. From the black steppes…'),[{series:'Books of Doom',from:1,to:6}]);
 const omni=c.collectsFromDescription('Collecting FANTASTIC FOUR (1961) #5-6, #39-40, #258 and ANNUAL #2; IRON MAN (1968) #149-150 -- plus material from ASTONISHING TALES (1970) #1-3.');
 assert.deepEqual(omni.map(x=>[x.series,x.label??'',x.from,x.to]),[['Fantastic Four (1961)','',5,6],['Fantastic Four (1961)','',39,40],['Fantastic Four (1961)','',258,258],['Fantastic Four (1961)','Annual',2,2],['Iron Man (1968)','',149,150],['Astonishing Tales (1970)','',1,3]]);
 assert.deepEqual(c.collectsFromDescription('A sweeping saga of tragedy and destiny.'),[]);
});

test('volume years keep different series apart; formatting is readable',()=>{
 assert.notEqual(c.issueKey('Fantastic Four (1961)',67),c.issueKey('Fantastic Four (1998)',67));
 assert.equal(c.issueKey('The Books of Doom',1),c.issueKey('BOOKS OF DOOM',1));
 assert.equal(c.formatRuns([{series:'Books of Doom',from:1,to:6},{series:'Fantastic Four',label:'Annual',from:1,to:1}]),'Books of Doom #1–6, Fantastic Four Annual #1');
 assert.equal(c.issueCount([{series:'Books of Doom',from:1,to:6},{series:'books of doom',from:4,to:8}]),8);
});

test('comic detection: issue, collected edition, omnibus; ordinary books untouched',()=>{
 assert.equal(c.detectComic({title:'Doctor Doom',subtitle:'Books Of Doom',description:'Collects Books of Doom #1-6.',categories:['Comics & Graphic Novels']}).type,'collected');
 assert.equal(c.detectComic({title:'Doctor Doom: The Book of Doom Omnibus'}).type,'omnibus');
 assert.deepEqual(c.detectComic({title:'Books of Doom #1',categories:['Comics & Graphic Novels'],pageCount:32}).issues,[{series:'Books of Doom',from:1,to:1}]);
 assert.equal(c.detectComic({title:'A Court of Thorns and Roses',categories:['Fiction'],pageCount:419}),undefined);
 // A novel numbered in its series is not mistaken for a comic issue.
 assert.equal(c.detectComic({title:'The Notebook of Doom #1',categories:['Juvenile Fiction'],pageCount:96}),undefined);
});

test('Google subtitles complete comic titles only',()=>{
 const doom=m.fromGoogleVolume({id:'v',volumeInfo:{title:'Doctor Doom',subtitle:'Books Of Doom',authors:['Ed Brubaker'],categories:['Comics & Graphic Novels'],description:'Collects Books of Doom #1-6.'}});
 assert.equal(doom.title,'Doctor Doom: Books Of Doom');assert.equal(doom.comic.type,'collected');
 const novel=m.fromGoogleVolume({id:'n',volumeInfo:{title:'A Court of Thorns and Roses',subtitle:'Enter the EPIC fantasy worlds of Sarah J. Maas',categories:['Fiction']}});
 assert.equal(novel.title,'A Court of Thorns and Roses');assert.equal(novel.comic,undefined);
});

test('relevance: exact and prefix titles first, abbreviations, typos, issue queries, no junk on top',()=>{
 const book=(title,authors=['Someone'],extra={})=>({title,authors,...extra});
 const rank=(q,list)=>r.rankCandidates(q,list).map(x=>x.title);
 assert.equal(rank('A Court of Thorn',[book('Throne of Glass',['Sarah J. Maas']),book('A Court of Mist and Fury',['Sarah J. Maas']),book('How Well Do You Know A Court of Thorns and Roses?'),book('A Court of Thorns and Roses',['Sarah J. Maas'])])[0],'A Court of Thorns and Roses');
 assert.equal(rank('Dr. Doom',[book('Doom Patrol'),book('Doctor Doom Vol. 1: Pottersville')])[0],'Doctor Doom Vol. 1: Pottersville');
 assert.equal(rank('a court of thrones and roses',[book('A Court of Mist and Fury'),book('A Court of Thorns and Roses')])[0],'A Court of Thorns and Roses');
 assert.equal(rank('Books of Doom #1',[book('Brute-Cake (The Binder of Doom #1)'),book('Doctor Doom: Books of Doom',['Ed Brubaker'],{comic:{type:'collected',issues:[{series:'Books of Doom',from:1,to:6}],source:'description'}})])[0],'Doctor Doom: Books of Doom');
 assert.equal(rank('sarah j maas',[book('Unrelated'),book('Throne of Glass',['Sarah J. Maas'])])[0],'Throne of Glass');
 // A bundle stays below the single book unless the reader asks for one.
 assert.equal(rank('A Court of Thorns and Roses',[book('A Court of Thorns and Roses Box Set',['Sarah J. Maas']),book('A Court of Thorns and Roses',['Sarah J. Maas'])])[0],'A Court of Thorns and Roses');
});

test('search pages: no 8-result cap, paging is bounded, duplicates merge',async()=>{
 const {createBookLookup,MAX_SEARCH_PAGES}=load('lib/books/lookup');
 const vol=i=>({id:`g${i}`,volumeInfo:{title:`Doom ${i}`,authors:['A']}});
 const urls=[];const fetcher=async url=>{urls.push(url);return {ok:true,status:200,json:async()=>url.includes('googleapis')?{totalItems:90,items:Array.from({length:20},(_,i)=>vol(i))}:{numFound:0,docs:[]}};};
 const lookup=createBookLookup({fetcher,googleKey:()=>'k'});
 const first=await lookup.search('doom');assert.equal(first.results.length,20);assert.equal(first.hasMore,true);assert.equal(first.page,0);
 await lookup.search('doom',2);assert.ok(urls.some(u=>u.includes('startIndex=40')));
 const last=await lookup.search('doom',99);assert.equal(last.page,MAX_SEARCH_PAGES-1);assert.equal(last.hasMore,false);
});

test('content equivalence: a collection and its issues share stories without double counting',()=>{
 const run={series:'Books of Doom',from:1,to:6};
 const tpb={id:'tpb',title:'Doctor Doom: Books of Doom',status:'finished',comic:{type:'collected',issues:[run],source:'description'}};
 const issues=[1,2,3].map(n=>({id:`i${n}`,title:`Books of Doom #${n}`,status:'finished',comic:{type:'issue',issues:[{series:'Books of Doom',from:n,to:n}],source:'description'}}));
 // Finished the collection: all six issues are read through it.
 let idx=c.comicReadingIndex([tpb,...issues]);
 assert.equal(idx.storiesRead,6);assert.deepEqual(idx.contents(tpb),{total:6,read:6,allRead:true,editionFinished:true,via:[{id:'i1',title:'Books of Doom #1'},{id:'i2',title:'Books of Doom #2'},{id:'i3',title:'Books of Doom #3'}]});
 // Read #1–3 separately, collection unread: 3 of 6, and the edition itself is not marked finished.
 idx=c.comicReadingIndex([{...tpb,status:'planned'},...issues]);
 const p=idx.contents({...tpb,status:'planned'});assert.equal(p.read,3);assert.equal(p.allRead,false);assert.equal(p.editionFinished,false);
 // Unlinked contents are ignored everywhere.
 idx=c.comicReadingIndex([{...tpb,comic:{...tpb.comic,unlinked:true}}]);assert.equal(idx.storiesRead,0);
 // Unverified (title-only) collections never claim contents.
 assert.deepEqual(c.verifiedIssues({type:'collected',issues:[run]}),[]);
});

test('manual contributors need an explicit role; stored values are validated',()=>{
 assert.deepEqual(c.parseContributors('Ed Brubaker (Writer), Pablo Raimondi (Interior art), Alex Ross (Cover), Someone'),[{name:'Ed Brubaker',role:'writer'},{name:'Pablo Raimondi',role:'artist'},{name:'Alex Ross',role:'cover'}]);
 assert.equal(c.cleanComic({type:'novel'}),undefined);
 assert.deepEqual(c.cleanComic({type:'collected',issues:[{series:'X',from:3,to:1},{series:'Books of Doom',from:1,to:6}],contributors:[{name:'A',role:'wizard'}],source:'manual'}),{type:'collected',issues:[{series:'Books of Doom',from:1,to:6}],source:'manual'});
});

test('comic panel: contents, read-through across editions, and older books inferred from their description',()=>{
 const desc='Doom rises. Collects Books of Doom #1-6.';
 const trade={id:'t',title:'Doctor Doom: Books of Doom',status:'reading',description:desc};
 const i1={id:'a',title:'Books of Doom #1',status:'finished',comic:{type:'issue',issues:[{series:'Books of Doom',from:1,to:1}],source:'description'}};
 const i2={id:'b',title:'Books of Doom #2',status:'finished',comic:{type:'issue',issues:[{series:'Books of Doom',from:2,to:2}],source:'description'}};
 const novel={id:'n',title:'A Court of Thorns and Roses',status:'finished',description:'A huntress.'};
 const p=c.comicPanel(trade,[trade,i1,i2,novel]);
 assert.equal(p.type,'collected');assert.equal(p.total,6);assert.equal(p.read,2);assert.equal(p.status,'2 of 6 issues read');
 assert.deepEqual(p.runs[0].tiles.map(t=>t.read),[true,true,false,false,false,false]);
 assert.equal(p.runs[0].tiles[0].via[0].title,'Books of Doom #1');
 assert.deepEqual(p.related.map(r=>r.id).sort(),['a','b']);
 assert.equal(c.comicPanel(novel,[novel]),null);
 // Finishing the edition: "Edition finished"; the issue reads as read through it.
 const done={...trade,status:'finished'};
 assert.equal(c.comicPanel(done,[done]).status,'Edition finished');
 assert.equal(c.comicPanel(i1,[done,i1]).runs[0].tiles[0].via[0].title,'Doctor Doom: Books of Doom');
 // Unlinked contents stay unlinked.
 const off={...trade,comic:{type:'collected',unlinked:true,source:'manual'}};
 assert.equal(c.comicPanel(off,[off]).total,0);
});

test('comics count as the Comics genre in reading statistics, whatever the catalog tagged',()=>{
 const b=load('lib/whimsy/books'),g=load('lib/collections/genres'),meta=load('lib/books/metadata');
 for(const v of ['Graphic Novel','graphic novels','Comics & Graphic Novels','comic books'])assert.equal(g.canonicalGenre(v),'Comics',v);
 // An older book tagged by the catalog as YA / sci-fi, whose description says what it collects.
 assert.deepEqual(b.bookGenres({title:'Doctor Doom',genre:'Young Adult, Science Fiction',description:'Collects Books of Doom #1-6.'}),['Young Adult','Science Fiction','Comics']);
 // A stored comic counts once, even when Comics is also written in its genres.
 assert.deepEqual(b.bookGenres({title:'X',genre:'Comics, Superhero',comic:{type:'issue'}}),['Comics','Superhero']);
 // A novel is unchanged.
 assert.deepEqual(b.bookGenres({title:'A Court of Thorns and Roses',genre:'Fantasy, Romance'}),['Fantasy','Romance']);
 // New comics from search carry Comics first, even behind a long category list.
 const doom=meta.fromGoogleVolume({id:'v',volumeInfo:{title:'Doctor Doom',subtitle:'Books Of Doom',categories:['Young Adult Fiction / Science Fiction','Fiction / Fantasy','Fiction / Romance','Fiction / Horror','Fiction / Thrillers'],description:'Collects Books of Doom #1-6.'}});
 assert.equal(doom.genres[0],'Comics');assert.ok(doom.genres.length<=4);
});
