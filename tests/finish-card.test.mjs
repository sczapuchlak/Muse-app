import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.mjs';
const card=load('lib/books/finish-card'),{coverHostAllowed}=load('lib/books/cover-hosts');

const session=(id,date,minutes,extra={})=>({id,userId:'u',bookId:'b',date,timeZone:'UTC',pages:40,activeSegments:[{start:`${date}T10:00:00.000Z`,end:new Date(Date.parse(`${date}T10:00:00.000Z`)+minutes*60000).toISOString()}],createdAt:`${date}T11:00:00.000Z`,updatedAt:`${date}T11:00:00.000Z`,revision:1,...extra});
const base={id:'b',userId:'u',title:'Onyx Storm',author:'Rebecca Yarros',reviewEmojis:[],totalPages:544,createdAt:'2026-11-01T00:00:00.000Z',updatedAt:'2026-11-01T00:00:00.000Z',revision:3};

test('a finished read shares pages, sessions, time, rating and emojis, and no dates',()=>{
 const book={...base,status:'finished',startedOn:'2026-11-01',finishedOn:'2026-11-20',completions:[{id:'r1',startedOn:'2026-11-01',finishedOn:'2026-11-20',recordedAt:'2026-11-20T00:00:00.000Z',rating:4.5,emojis:['😭','🔥']}]};
 const sessions=[session('s1','2026-11-02',90,{cycleId:'r1'}),session('s2','2026-11-10',150,{cycleId:'r1'})];
 const reads=card.shareableReads(book);assert.equal(reads.length,1);
 const c=card.finishCardFor(book,sessions,reads[0],'2026-12-04');
 assert.equal(c.state,'finished');assert.equal(c.pages,544);assert.equal(c.sessions,2);assert.equal(c.rating,4.5);assert.deepEqual(c.emojis,['😭','🔥']);
 assert.deepEqual(card.cardFacts(c).map(f=>`${f.value} ${f.label}`),['544 pages','2 sessions','4h read']);
 assert.ok(!JSON.stringify(c).includes('2026-11'),'no dates on the card');
 assert.equal(card.cardKicker(c),'Just finished');
});

test('a read in progress shares how far in, pages so far and time so far',()=>{
 const book={...base,status:'reading',startedOn:'2026-11-25',cycleId:'open1'};
 const sessions=[session('s1','2026-11-26',120,{cycleId:'open1',startingPage:0,endingPage:150,positionRecordedAt:'2026-11-26T12:00:00.000Z'}),session('s2','2026-11-28',130,{cycleId:'open1',startingPage:150,endingPage:283,positionRecordedAt:'2026-11-28T12:00:00.000Z'})];
 const reads=card.shareableReads(book);assert.equal(reads.length,1);assert.ok(reads[0].open);
 const c=card.finishCardFor(book,sessions,reads[0],'2026-12-04');
 assert.equal(c.state,'reading');assert.equal(c.page,283);assert.equal(c.percent,52);assert.equal(c.rating,undefined);
 assert.deepEqual(card.cardFacts(c).map(f=>`${f.value} ${f.label}`),['283/544 pages','2 sessions','4h 10m so far']);
 assert.equal(card.cardKicker(c),'Currently reading · 52% in');
});

test('planned books have nothing to share',()=>{assert.equal(card.shareableReads({...base,status:'planned'}).length,0);});

test('the cover route only fetches known cover hosts over https',()=>{
 for(const ok of ['https://covers.openlibrary.org/b/id/1-L.jpg','https://ia800.us.archive.org/x.jpg','https://books.google.com/books/content?id=1','https://assets.hardcover.app/x.jpg','https://m.media-amazon.com/images/x.jpg','https://abc.supabase.co/storage/v1/x.png'])assert.ok(coverHostAllowed(ok),ok);
 for(const bad of ['http://covers.openlibrary.org/x.jpg','https://localhost/x.png','https://169.254.169.254/latest','https://evilopenlibrary.org/x.jpg','https://covers.openlibrary.org.evil.com/x.jpg','https://user:pw@covers.openlibrary.org/x','https://covers.openlibrary.org:8443/x','not a url'])assert.ok(!coverHostAllowed(bad),bad);
});
