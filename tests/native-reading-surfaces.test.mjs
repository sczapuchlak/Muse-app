import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.mjs';
const m=load('native/src/reading/model'), {ReadingSurfaceDriver}=load('native/src/reading/driver');
const book=(id,over={})=>({id,title:`Book ${id}`,author:'An Author',status:'reading',createdAt:'2026-12-01T00:00:00Z',updatedAt:'2026-12-01T00:00:00Z',currentPage:37,totalPages:317,...over});
const session=(date,over={})=>({id:`s-${date}`,bookId:'a',date,timeZone:'UTC',pages:10,activeSegments:[],createdAt:`${date}T12:00:00Z`,...over});
const timer=(over={})=>({bookId:'a',sessionId:'sitting-1',sessionCommandId:'cmd',phase:'running',date:'2026-12-18',timeZone:'UTC',startedAt:'2026-12-18T12:00:00Z',runningSince:'2026-12-18T12:10:00Z',segments:[{start:'2026-12-18T12:00:00Z',end:'2026-12-18T12:05:00Z'}],revision:1,updatedAt:'2026-12-18T12:10:00Z',...over});
const snapshot=(books=[book('a')],sessions=[],t=null,preferred=null,today='2026-12-18',scheme='muse')=>m.readingSnapshot(books,sessions,t,preferred,today,scheme);

test('widget uses existing saved position; unknown totals stay unknown; metadata is bounded',()=>{
 const b=book('a',{title:'x'.repeat(500),journal:'private',token:'secret'});
 const s=snapshot([b],[session('2026-12-18',{endingPage:90,positionRecordedAt:'2026-12-18T12:00:00Z'})]);
 assert.equal(s.page,90);assert.equal(s.percent,28);assert.equal(s.title.length,140);
 assert.ok(!JSON.stringify(s).includes('secret'));assert.ok(!('journal' in s));
 assert.equal(snapshot([book('a',{totalPages:undefined})]).percent,null);
 assert.equal(snapshot([book('a',{currentPage:999})]).page,317);
});
test('active timer wins, then the most recently read title, then the Bookshelf pick; archived/completed titles never become fallback',()=>{
 const books=[book('a',{startedOn:'2026-12-01'}),book('b',{startedOn:'2026-12-17'}),book('c',{archivedAt:'now'}),book('d',{status:'finished'})];
 assert.equal(snapshot(books,[],timer(),'b').bookId,'a');
 assert.equal(snapshot(books,[],null,'a').bookId,'a');
 assert.equal(snapshot(books).bookId,'a'); // Bookshelf's first current read
 assert.equal(snapshot(books,[],null,'b').bookId,'b'); // Bookshelf's featured pick
 assert.equal(snapshot(books,[session('2026-12-18',{bookId:'b'})],null,'a').bookId,'b'); // last read beats the pick
 assert.equal(snapshot(books,[session('2026-12-18')]).bookId,'a');
 assert.equal(snapshot([books[2],books[3]]).empty,true);
});
test('streaks count only saved sessions and decay through calendar boundaries; no second counter',()=>{
 const sessions=Array.from({length:6},(_,i)=>session(`2026-12-${13+i}`));
 assert.equal(snapshot([book('a')],sessions,timer()).streak,6);
 assert.equal(snapshot([book('a')],sessions,null,null,'2026-12-19').streak,6);
 assert.equal(snapshot([book('a')],sessions,null,null,'2026-12-20').streak,0);
 assert.equal(snapshot([book('a')],[],timer()).streak,0);
});
test('audio action tracks listening without claiming playback; Dev and Beta links are distinct',()=>{
 const b=book('a',{format:'audiobook'});
 assert.equal(snapshot([b]).action,'Continue listening');
 assert.match(snapshot([b],[],null,null,'2026-12-18','muse-dev').url,/^muse-dev:\/\/\/reading\/a/);
 assert.match(snapshot([b]).url,/^muse:\/\/\/reading\/a/);
 assert.equal(snapshot([]).url,'muse:///books');
});
test('native timer origin derives from persisted active segments, excludes paused time and honors corrections',()=>{
 const now=Date.parse('2026-12-18T12:12:00Z');
 const p=m.activitySnapshot(snapshot(),timer(),now,'muse');
 assert.equal(p.elapsed,420);assert.equal(p.origin,now-420000);
 const paused=m.activitySnapshot(snapshot(),timer({phase:'paused'}),now,'muse');
 assert.equal(paused.elapsed,300);assert.equal(paused.pausedClock,'5:00');
 const corrected=m.activitySnapshot(snapshot(),timer({phase:'paused',correctedSegments:[{start:'2026-12-18T12:00:00Z',end:'2026-12-18T12:02:00Z'}]}),now,'muse');
 assert.equal(corrected.elapsed,120);
});
test('intent handling returns to any current sitting; stale activity links never start a replacement',()=>{
 assert.deepEqual(m.launchDecision(book('b'),timer(),'continue'),{kind:'open',bookId:'a'});
 assert.equal(m.launchDecision(book('a'),null,'continue').kind,'start');
 assert.equal(m.launchDecision(book('a'),null,'open','old-session').kind,'open');
 assert.equal(m.launchDecision(book('a'),null,'continue','old-session').kind,'open');
 assert.equal(m.launchDecision(book('a',{status:'finished'}),null,'continue').kind,'open');
 assert.equal(m.launchDecision(undefined,null,'continue').kind,'empty');
});
test('next midnight respects spring and fall DST boundaries',()=>{
 for(const [now,expected] of [['2026-03-08T08:00:00Z','2026-03-09T07:00:00Z'],['2026-11-01T07:00:00Z','2026-11-02T08:00:00Z']]){
  assert.ok(Math.abs(m.nextReadingMidnight('America/Los_Angeles',Date.parse(now))-Date.parse(expected))<=1000);
 }
});

const harness=()=>{
 const out={entries:[],handles:[],saved:null,starts:0,ends:0,updates:0,clears:0};
 const handle=()=>({id:`activity-${out.starts}`,update:async()=>{out.updates++;},end:async()=>{out.ends++;out.handles=out.handles.filter(h=>h!==a);}});let a;
 const port={widget:entries=>{out.entries=entries;},cover:async()=>'',activities:()=>out.handles,start:()=>{out.starts++;a=handle();out.handles.push(a);return a;},record:async()=>out.saved,remember:async(_s,r)=>{out.saved=r;},clearCovers:async()=>{out.clears++;}};
 const input={books:[book('a')],sessions:[],timer:timer(),preferred:null,timeZone:'UTC',scope:'muse.owner',scheme:'muse',foreground:true,now:Date.parse('2026-12-18T12:12:00Z')};
 return {out,port,input};
};
test('one Live Activity per canonical session; pause updates, save ends, app relaunch reuses it',async()=>{
 const {out,port,input}=harness();const driver=new ReadingSurfaceDriver(port);
 await driver.publish(input);assert.equal(out.starts,1);assert.equal(out.entries.length,3);
 await driver.publish({...input,timer:timer({phase:'paused'})});assert.equal(out.starts,1);assert.equal(out.updates,1);
 await new ReadingSurfaceDriver(port).publish(input);assert.equal(out.starts,1);assert.equal(out.updates,2);
 await driver.publish({...input,timer:null});assert.equal(out.ends,1);assert.equal(out.saved,null);
});
test('finishing ends the activity before saving; background does not start one; dismissed same-session cards stay dismissed',async()=>{
 const {out,port,input}=harness();const driver=new ReadingSurfaceDriver(port);
 await driver.publish({...input,foreground:false});assert.equal(out.starts,0);
 await driver.publish(input);out.handles=[];
 await driver.publish(input);assert.equal(out.starts,1);
 await driver.publish({...input,timer:timer({phase:'finishing'})});assert.equal(out.saved,null);
});
test('sign-out invalidates an in-flight cover; old account cannot republish its snapshot',async()=>{
 const {out,port,input}=harness();let release;
 port.cover=()=>new Promise(r=>{release=r;});const driver=new ReadingSurfaceDriver(port);
 const pending=driver.publish(input);await Promise.resolve();
 const clearing=driver.clear('muse');assert.equal(out.entries[0].props.empty,true);
 release('file:///old-account.jpg');await pending;await clearing;
 assert.equal(out.entries[0].props.empty,true);assert.equal(out.starts,0);assert.equal(out.clears,1);
});
