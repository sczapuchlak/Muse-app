import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.mjs';
const {createSampleBackend}=load('native/src/data/sampleBackend');
const {sampleRecords}=load('native/src/data/samples');
test('sample records cover the canonical domains and preserve references',()=>{
 const s=sampleRecords();assert.ok(s.money.cards.length>=3);assert.ok(s.money.paychecks.length);assert.ok(s.money.transactions.length);assert.ok(s.money.recurring.some(r=>r.kind==='subscription'));
 assert.ok(s.wellness.savedMeals.length);assert.ok(s.wellness.assignments.length>=14);assert.ok(s.wellness.activities.length);assert.ok(s.wellness.goals.length);assert.ok(s.wellness.water.length>=14);
 for(const item of s.wellness.groceryItems)assert.ok(item.sectionId==='unsorted'||s.wellness.grocerySections.some(c=>c.id===item.sectionId));
 for(const entry of s.rituals.entries)assert.ok(s.rituals.rituals.some(r=>r.id===entry.ritualId));
 assert.ok(s.rituals.entries.some(r=>r.value===0));assert.ok(s.rituals.entries.some(r=>r.value>1));
 for(const kind of ['books','sessions','dreams','tarot','questWeeks','questCompletions','fortunes','saved','goals'])assert.ok(s.whimsy[kind].length,kind);
 for(const table of ['journal_journals','journal_conversations','journal_messages','routines','routine_steps','routine_sessions','aspirations','bucket_entries','inner_discoveries','inner_chapters','inner_experiences','reflection_reviews','intention_pages','step_days','nutrition_days','daily_memories','meal_ideas','no_spend_days'])assert.ok(s.tables[table]?.length,table);
});
test('sample table edits acknowledge their revision and reject a stale writer',async()=>{
 const c=createSampleBackend();const original=await c.from('journal_journals').select('*').single();assert.equal(original.error,null);
 const saved=await c.from('journal_journals').update({name:'Changed locally'}).eq('id',original.data.id).eq('revision',1).select('*').single();assert.equal(saved.data.revision,2);assert.equal(saved.data.name,'Changed locally');
 const stale=await c.from('journal_journals').update({name:'Stale'}).eq('revision',1).maybeSingle();assert.equal(stale.data,null);
 const reread=await c.from('journal_journals').select('*').single();assert.equal(reread.data.name,'Changed locally');
});
test('sample upserts use compound keys and deletion remains local',async()=>{
 const c=createSampleBackend('empty');await c.from('step_days').upsert({local_date:'2026-12-07',steps:5000},{onConflict:'user_id,local_date'});await c.from('step_days').upsert({local_date:'2026-12-07',steps:8000},{onConflict:'user_id,local_date'});
 const r=await c.from('step_days').select('*');assert.equal(r.data.length,1);assert.equal(r.data[0].steps,8000);
 await c.from('step_days').delete().eq('local_date','2026-12-07');assert.deepEqual((await c.from('step_days').select('*')).data,[]);
 assert.ok((await createSampleBackend().from('step_days').select('*')).data.length);
});
test('canonical Whimsy saves and reads work locally; unknown server actions fail closed',async()=>{
 const c=createSampleBackend();const p=await c.rpc('read_whimsy_page',{p_kind:'books'}),book=p.data.rows[0];
 const receipt=await c.rpc('save_whimsy_record',{p_kind:'books',p_expected_revision:book.revision,p_record:{...book,title:'Sample · Changed'}});assert.equal(receipt.error,null);
 assert.equal((await c.rpc('read_whimsy_record',{p_kind:'books',p_id:book.id})).data.title,'Sample · Changed');
 assert.equal((await c.rpc('save_whimsy_record',{p_kind:'books',p_expected_revision:1,p_record:book})).error.code,'40001');
 assert.equal((await c.rpc('send_email',{})).error.code,'SAMPLE_UNSUPPORTED');
 assert.equal((await c.auth.updateUser({email:'never@example.invalid'})).error.code,'SAMPLE_UNSUPPORTED');
});
test('release builds ignore saved sample-mode choices and preview environment flags',()=>{
 const previous=globalThis.__DEV__,env=process.env.EXPO_PUBLIC_MUSE_PREVIEW;
 try{globalThis.__DEV__=false;process.env.EXPO_PUBLIC_MUSE_PREVIEW='1';const mode=load('native/src/data/previewMode',true);mode.initializeSampleMode('populated');assert.equal(mode.SAMPLE_TOOLS,false);assert.equal(mode.PREVIEW,false);assert.equal(mode.sampleMode,'account');}finally{if(previous===undefined)delete globalThis.__DEV__;else globalThis.__DEV__=previous;if(env===undefined)delete process.env.EXPO_PUBLIC_MUSE_PREVIEW;else process.env.EXPO_PUBLIC_MUSE_PREVIEW=env;}
});
test('sample Daily supports the Mood period, influence and deletion contracts',async()=>{
 const {previewDaily}=load('native/src/data/preview'),store=previewDaily('UTC'),date=Object.keys(store.getSnapshot().days)[0];
 assert.ok(['morning','evening'].includes(store.period(date)));
 const id=await store.createInfluence('Sample · Creativity');assert.ok(store.getSnapshot().influences.some(i=>i.id===id));
 store.edit(date,{kind:'morning',patch:{reflection:'Sample changed locally',causeTagIds:[id]}});assert.equal(store.period(date),'morning');
 const checkin=store.getSnapshot().days[date].checkins.find(c=>c.period==='morning');assert.equal(checkin.reflection,'Sample changed locally');assert.equal(checkin.checkin_influences[0].influence_id,id);
 store.edit(date,{kind:'delete',id:checkin.id});assert.ok(!store.getSnapshot().days[date].checkins.some(c=>c.id===checkin.id));
});


test('local Journal messages update canonical history counts and preserve the saved entry',async()=>{
 const c=createSampleBackend('empty'),P=load('lib/journal/persistence');
 const entry=await P.createConversation(c,'preview',{id:'local-entry',journalId:'local-journal',companion:null,mode:'open',localDate:'2026-12-08',timeZone:'America/Los_Angeles',status:'active'});
 assert.equal(entry.origin,'journal');assert.equal(entry.userWords,0);
 await P.addMessage(c,'preview',{id:'local-message',conversationId:entry.id,body:'These are five sample words.',localDate:entry.localDate});
 const current=await P.refreshConversation(c,'preview',entry.id);assert.equal(current.userWords,5);assert.equal(current.messageCount,1);
 const done=await P.completeConversation(c,'preview',current,false);assert.equal(done.status,'completed');
 const messages=await P.loadMessages(c,'preview',entry.id);assert.equal(messages.messages[0].body,'These are five sample words.');
});
test('Books sample shares the local backend: Bookshelf is on, the Books switch round-trips, Empty clears it',async()=>{
 const {readWhimsy,saveWhimsyRecord}=load('lib/whimsy/persistence'),{replaceSampleWhimsy}=load('native/src/data/sampleBackend');
 const c=createSampleBackend(),first=await readWhimsy(c),pref=first.widgets.find(w=>w.experience==='bookshelf');
 assert.equal(pref?.enabled,true);assert.ok(first.books.some(b=>b.id===pref.featuredBookId&&b.status==='reading'));
 assert.ok(first.books.filter(b=>b.status==='finished').length>=5);assert.ok(first.books.some(b=>b.favorite));
 for(const s of first.sessions)assert.ok(first.books.some(b=>b.id===s.bookId),s.id);
 // Library settings: "Show my current read on the Daily Edit" off, then on again, as saved records with revisions.
 await saveWhimsyRecord(c,'widgets',{record:{id:pref.id,experience:'bookshelf',enabled:false,featuredBookId:pref.featuredBookId},expectedRevision:pref.revision,commandId:'off'});
 const off=(await readWhimsy(c)).widgets.find(w=>w.experience==='bookshelf');assert.equal(off.enabled,false);assert.equal(off.featuredBookId,pref.featuredBookId);
 await assert.rejects(saveWhimsyRecord(c,'widgets',{record:{id:pref.id,experience:'bookshelf',enabled:true},expectedRevision:pref.revision,commandId:'stale'}));
 await saveWhimsyRecord(c,'widgets',{record:{id:pref.id,experience:'bookshelf',enabled:true},expectedRevision:off.revision,commandId:'on'});
 assert.equal((await readWhimsy(c)).widgets.find(w=>w.experience==='bookshelf').enabled,true);
 // A Whimsy store's cache patch is written back, so a later reload keeps it.
 const patched=await readWhimsy(c);replaceSampleWhimsy(c,{...patched,dreams:[]});assert.equal((await readWhimsy(c)).dreams.length,0);
 replaceSampleWhimsy({},{dreams:[]});
 const empty=await readWhimsy(createSampleBackend('empty'));for(const kind of ['books','sessions','widgets','goals'])assert.equal(empty[kind].length,0,kind);
});
test('local guided drafts preserve question snapshots and redate without changing message timestamps',async()=>{
 const P=load('lib/journal/persistence'),M=load('lib/journal/model'),c=createSampleBackend('empty');
 const guide=await P.saveGuide(c,'preview',{id:'sample-guide-check',name:'Sample · Questions',description:'',icon:'',intro:'',mode:'steps',companion:false,questions:[{id:'q1',text:'Original question?',optional:false}],version:1,archivedAt:null,revision:1,createdAt:''},true,false);
 const entry=await P.createConversation(c,'preview',{id:'sample-guided-check',journalId:'sample-journal',companion:null,mode:'open',localDate:'2026-12-07',timeZone:'America/Los_Angeles',status:'draft',guide:{id:guide.id,snapshot:M.snapshotOf(guide),state:{answers:{q1:'Sample answer'}}}});
 await P.saveGuide(c,'preview',{...guide,questions:[{id:'q1',text:'Changed later?',optional:false}]},false,true);
 await P.saveGuideState(c,'preview',entry.id,{answers:{q1:'Sample answer retained'},step:0});
 const recovered=await P.refreshConversation(c,'preview',entry.id);assert.equal(recovered.guideSnapshot.questions[0].text,'Original question?');assert.equal(recovered.guideState.answers.q1,'Sample answer retained');
 const message=await P.addMessage(c,'preview',{id:'sample-guided-message',conversationId:entry.id,body:'Sample answer retained',localDate:entry.localDate,guideQuestionId:'q1',guideQuestion:'Original question?'});
 const fresh=await P.refreshConversation(c,'preview',entry.id);await P.redateConversation(c,fresh,'2026-12-06','2026-12-06T18:00:00Z');
 const moved=await P.loadMessages(c,'preview',entry.id);assert.equal(moved.messages[0].localDate,'2026-12-06');assert.equal(moved.messages[0].createdAt,message.createdAt);assert.equal(moved.messages[0].guideQuestion,'Original question?');
});
test('Journal corrections keep originals, companion replies, images and unambiguous highlight anchors',async()=>{
 const P=load('lib/journal/persistence'),M=load('lib/journal/model'),c=createSampleBackend(),records=sampleRecords();
 const user=records.tables.journal_messages.find(m=>m.role==='user'),before=await P.loadMessages(c,'preview',user.conversation_id),original=before.messages.find(m=>m.id===user.id),replies=before.messages.filter(m=>m.role==='assistant');
 await P.addMessageImages(c,'preview',user.conversation_id,user.id,[{position:0,path:'sample-private-image.webp',thumbnailPath:'sample-private-image.thumb.webp',width:32,height:24,mime:'image/webp'}]);
 const corrected=await P.correctMessage(c,user.id,'Sample corrected dictation with clear words.');assert.ok(corrected.correctedAt);assert.equal(corrected.createdAt,original.createdAt);
 const after=await P.loadMessages(c,'preview',user.conversation_id);assert.equal(after.corrections.at(-1).previousBody,original.body);assert.equal(after.messages.find(m=>m.id===user.id).images[0].path,'sample-private-image.webp');assert.deepEqual(after.messages.filter(m=>m.role==='assistant'),replies);
 await P.correctMessage(c,user.id,corrected.body);assert.equal((await P.loadMessages(c,'preview',user.conversation_id)).corrections.length,after.corrections.length);
 if(replies[0])await assert.rejects(()=>P.correctMessage(c,replies[0].id,'Changed assistant'),/Only your own words/);
 const excerpt='clear words',range=M.anchorHighlight(corrected.body,{excerpt,start:null,end:null}),mark=await P.addBookmark(c,'preview',{conversationId:user.conversation_id,messageId:user.id,excerpt,note:'Sample note',start:range.start,end:range.end});assert.equal(mark.start,corrected.body.indexOf(excerpt));
 assert.equal(M.anchorHighlight('Repeated. Repeated.',{excerpt:'Repeated.',start:null,end:null}),null);
});
test('entry photos remain separate from messages; captions preserve concurrent metadata and removal keeps shared files',async()=>{
 const P=load('lib/journal/persistence'),E=load('native/src/features/journal/entry-photo-actions'),c=createSampleBackend();
 let original=await P.refreshConversation(c,'preview','sample-entry-0'),messages=await P.loadMessages(c,'preview',original.id),deletes=[];
 c.storage.from=()=>({remove:async paths=>{deletes.push(paths);return {data:[],error:null};}});
 const photo={key:'sample-entry-photo',uri:'file:local',thumbnailUri:'file:thumb',width:32,height:24,mime:'image/webp',name:'Sample photo'};
 const uploaded={position:0,path:`preview/${original.id}/entry-photo.webp`,thumbnailPath:`preview/${original.id}/entry-photo.thumb.webp`,width:32,height:24,mime:'image/webp'};
 const saved=await E.addEntryPhotos(c,'preview',original,[photo],async()=>{await P.updateMeta(c,'preview',{...original,title:'Sample · Changed while uploading'});return uploaded;});
 assert.equal(saved.title,'Sample · Changed while uploading');assert.equal(saved.images.length,1);assert.deepEqual((await P.loadMessages(c,'preview',original.id)).messages,messages.messages);
 const captioned=await E.captionEntryPhoto(c,'preview',saved,saved.images[0].id,'Sample · A photo kept with the entry.');assert.equal(captioned.images[0].caption,'Sample · A photo kept with the entry.');assert.equal(captioned.images[0].alt,captioned.images[0].caption);
 await P.addMessageImages(c,'preview',original.id,messages.messages[0].id,[uploaded]);
 const removed=await E.removeEntryPhoto(c,'preview',captioned,captioned.images[0].id);assert.equal(removed.conversation.images.length,0);assert.equal(deletes.length,0);assert.equal((await P.loadMessages(c,'preview',original.id)).messages[0].images[0].path,uploaded.path);
 const second=await E.addEntryPhotos(c,'preview',removed.conversation,[{...photo,key:'second'}],async()=>({...uploaded,path:`preview/${original.id}/other.webp`,thumbnailPath:`preview/${original.id}/other.thumb.webp`}));
 await E.removeEntryPhoto(c,'preview',second,second.images[0].id);assert.equal(deletes.length,1);
});

test('native selection keeps exact repeated-text and UTF-16 anchors and rejects partial emoji or blank ranges',()=>{
 const {messageSelection:S}=load('native/src/features/journal/selection'),body='First line.\n\nSame 🌟 words. Same 🌟 words.',p=body.slice(13);
 const start=p.lastIndexOf('Same');assert.deepEqual(S(body,13,p,start,p.length),{start:13+start,end:body.length,text:'Same 🌟 words.'});
 assert.equal(S(body,13,p,6,7),null);assert.equal(S(body,13,p,5,6),null);assert.equal(S(body,13,p,4,5),null);assert.equal(S(body,12,p,0,4),null);assert.equal(S(body,13,p,0,0),null);
});
test('continued entry snapshots survive source renaming and imported clocks stay explicitly unknown',async()=>{
 const P=load('lib/journal/persistence'),c=createSampleBackend(),source=await P.refreshConversation(c,'preview','sample-entry-0');
 const child=await P.createConversation(c,'preview',{id:'sample-new-continuation',journalId:source.journalId,companion:null,mode:'open',status:'active',localDate:source.localDate,timeZone:source.timeZone,continues:{id:source.id,title:source.title,date:source.localDate}});
 await P.updateMeta(c,'preview',{...source,title:'Sample · Renamed afterwards'});
 const current=await P.refreshConversation(c,'preview',child.id);assert.equal(current.continuesTitle,source.title);assert.equal(current.continuesDate,source.localDate);assert.equal(current.messageCount,0);
 const provenance=await c.from('journal_import_sources').select('*').eq('conversation_id','sample-imported-entry').maybeSingle();assert.equal(provenance.data.original.time_unknown,true);
});
