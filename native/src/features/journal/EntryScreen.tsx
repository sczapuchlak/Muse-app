import { isHidden } from '@/lib/module-visibility';
import {JournalDock,JournalWriter} from './JournalComposer';
import {BlankHead} from './BlankPage';
import {SavedEntryHead} from './SavedEntryHead';
import {JournalPanel} from '@native/features/whimsy/JournalKit';
import {setActiveEntry} from './entryBridge';
import {formatDay} from '@/components/journal/format';
import {DateField,TimeField} from '@native/components/DateField';
import {localReadingInstant} from '@/lib/whimsy/books';
import {PREVIEW} from '@native/data/previewMode';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { redateConversation, addMessage, completeConversation, createConversation, deleteConversation, loadMessages, refreshConversation, saveDraft, updateMeta,companionVersion,saveGuideState,correctMessage,addBookmark,addMessageImages } from '@/lib/journal/persistence';
import { entryTitle, tagKinds, tagKindSingular, tagLabel, type Conversation, type Message, type Mode, type TagKind,type CompanionVersion, type GuideState,type GuideQuestion,type Correction,type MessageImage,MAX_MESSAGE_IMAGES,anchorHighlight,snapshotOf } from '@/lib/journal/model';
import type { AiStatus } from '@/lib/journal/ai-client';
import { Atmosphere, Divider } from '@native/components/Surfaces';
import { Sheet, Section } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, IconButton, Row, tap } from '@native/components/Controls';
import {pickJournalPhotos,uploadJournalPhoto,type JournalPhoto} from './media';
import {PrivatePhoto} from '@native/features/mindspace/media';
import {receiveSavedDiscovery} from '@native/features/envision/compass/store';
import {saveDiscovery} from '@/lib/inner-compass/persistence';
import {blankDiscovery} from '@/lib/inner-compass/model';
import {categories,categoryInfo,type Category} from '@/lib/inner-compass/categories';
import {ChoiceMenu,MuseButton} from '@native/components/MusePrimitives';
import {useCelebrate} from '@native/components/NativeCelebrations';
import {EntryContext,useEntryProvenance} from './EntryContext';
import {EntryPhotos} from './EntryPhotos';
import {EntryAnalysis} from './EntryAnalysis';
import {MuseSegmented} from '@native/components/MuseSegmented';
import {GuidedEntry} from './GuidedEntry';
import {JournalMessage} from './JournalMessage';
import {DailyCard} from '@native/features/today/DailyCard';
import {mixColor} from '@native/components/MusePrimitives';
import { Icon } from '@native/components/Icon';
import { Empty, Loading } from '@native/components/Feedback';
import { useProfile } from '@native/data/session';
import { useToday, longDate } from '@native/data/hooks';
import { supabase } from '@native/lib/supabase';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts, layout, radius, header } from '@native/theme/tokens';
import { useJournal,patchJournal, putConversation, dropConversation, loadJournalCache, activeCompanions, activeJournals, defaultCompanionFor, primaryJournal, tagsFor, tagEntry, untagEntry, switchCompanion, type Companion } from './data';
import { aiStatus, aiStream, aiAction, AiError } from './ai';

type DisplayMessage=Message&{rowKey?:string};
type Pending = { kind: 'opening' } | { kind: 'reply'; messageId: string };
const short = (c: { name: string } | null | undefined) => c?.name.replace(/^The /, '') ?? 'your companion';

/**
 * The Journal conversation on iPhone. The AI is Muse Web's own (/api/journal/ai, unchanged): the same opening,
 * replies, companion, memory, analysis and tagging. Only the presentation is native: editorial dialogue, a composer
 * pinned above the keyboard, and bottom sheets for the companion and the entry's details.
 * Route: /journal/<id> for an entry, /journal/new?journal=<id> for a fresh page (created on first send, or by
 * the companion's greeting when "start new entries with a greeting" is on — the web's rule).
 */
export type EntryParams={id:string;journal?:string;text?:string;date?:string;continueFrom?:string;highlight?:string;message?:string};
export function EntryScreen({initial,initialPhotos,embedded=false,onClose,onFilter,onFinished,onOpenEntry,onContinue}:{initial?:EntryParams;initialPhotos?:JournalPhoto[];embedded?:boolean;onClose?:()=>void;onFilter?:(id:string)=>void;onFinished?:(c:Conversation)=>void;onOpenEntry?:(id:string)=>void;onContinue?:(c:Conversation)=>void}={}) {
  const routeParams=useLocalSearchParams<EntryParams>();
  const params=initial??routeParams;
  const goBack=()=>onClose?onClose():router.back();
  const insets = useSafeAreaInsets();
  const profile = useProfile();
  const today = useToday();
  const { theme } = useTheme();
  const { state } = useJournal();
  const [convId, setConvId] = useState<string | null>(params.id === 'new' ? null : params.id);
  const conv = state?.conversations.find((x) => x.id === convId) ?? null;
  const journal = state ? (state.journals.find((j) => j.id === (conv?.journalId ?? params.journal)) ?? primaryJournal(state)) : null;
  const [pendingReference,setPendingReference]=useState(params.continueFrom??null);
  const provenance=useEntryProvenance(conv);
  const openEntry=(id:string)=>onOpenEntry?onOpenEntry(id):router.push({pathname:'/journal/[id]',params:{id}});
  const continueEntry=(c:Conversation)=>onContinue?onContinue(c):router.replace({pathname:'/journal',params:{continue:c.id}});
  const guideSource=!conv&&!pendingReference&&journal?.guided?state?.guides.find(g=>g.id===journal.defaultGuideId)??null:null;
  const guide=conv?.guideSnapshot??(guideSource?snapshotOf(guideSource):null);
  const [guideState,setGuideState]=useState<GuideState>(conv?.guideState??{});
  const guideRef=useRef(guideState);guideRef.current=guideState;
  const guideTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const guideWrites=useRef<Promise<void>>(Promise.resolve());
  const [nextCompanionId, setNextCompanionId] = useState<string | null>(null);
  const companion: Companion | null = !state ? null : conv ? state.companions.find((c) => c.id === conv.companionId) ?? (!conv.companionId&&conv.status!=='completed'?defaultCompanionFor(state,journal):null) : activeCompanions(state).find((c) => c.id === nextCompanionId) ?? defaultCompanionFor(state, journal);
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [corrections,setCorrections]=useState<Correction[]>([]);
  const celebrate=useCelebrate();
  const [confirmFinish,setConfirmFinish]=useState(false);
  const [entryTab,setEntryTab]=useState<'conversation'|'analysis'>('conversation');
  const [showOriginals,setShowOriginals]=useState(false);
  const tabChosen=useRef(false);
  useEffect(()=>{if(tabChosen.current||!conv||conv.status!=='completed')return;tabChosen.current=true;setEntryTab(params.highlight||(!conv.summary.trim()&&!conv.analysisStatus)?'conversation':'analysis');},[conv?.id,conv?.status]);// eslint-disable-line react-hooks/exhaustive-deps
  const [messageAction,setMessageAction]=useState<{message:Message;view:'menu'|'correct'|'highlight'|'discover'}|null>(null);
  const [discoveryCategory,setDiscoveryCategory]=useState<Category>('values'),[discoveryTitle,setDiscoveryTitle]=useState(''),[discoveryDone,setDiscoveryDone]=useState(false);
  const discoveryDraft=useRef<ReturnType<typeof blankDiscovery>|null>(null);
  const [actionText,setActionText]=useState(''),[actionNote,setActionNote]=useState(''),[actionError,setActionError]=useState(''),[actionBusy,setActionBusy]=useState(false);
  const [versions,setVersions]=useState<Record<string,CompanionVersion>>({});
  const streamKey=useRef(''),streamStarted=useRef('');
  const [loaded, setLoaded] = useState(params.id === 'new');
  useEffect(()=>{scroll.current?.scrollTo({y:0,animated:false});},[entryTab]);
  const [ai, setAi] = useState<(AiStatus&{unavailable?:string}) | null>(null);
  const [stream, setStream] = useState<string | null>(null);
  const [text, setText] = useState(params.text??'');
  const [photos,setPhotos]=useState<JournalPhoto[]>(initialPhotos??[]),[picking,setPicking]=useState(false);
  const sendBusy=useRef(false),pickBusy=useRef(false);
  const sendAttempt=useRef<{signature:string;id:string}|null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ text: string; retry?: Pending } | null>(null);
  const [note, setNote] = useState('');
  const [sheet, setSheet] = useState<null | 'companion' | 'details' | 'date'>(null);
  const [dDate,setDDate]=useState(''),[dTime,setDTime]=useState(''),writer=useRef<React.ComponentRef<typeof TextInput>>(null),[dictation,setDictation]=useState(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const messageViews=useRef<Record<string,React.ComponentRef<typeof View>|null>>({}),scrollOffset=useRef(0),focused=useRef(''),highlightView=useRef<React.ComponentRef<typeof View>|null>(null);
  function focusRequested(){const mark=state?.bookmarks.find(b=>b.id===params.highlight),id=params.message??mark?.messageId;const message=messages.find(m=>m.id===id),anchored=mark&&message?anchorHighlight(message.body,mark):null,target=anchored?highlightView.current:messageViews.current[id??''];if(!id||focused.current===id||!target)return;requestAnimationFrame(()=>{scroll.current?.measureInWindow((_x,top)=>{target.measureInWindow((_mx,y,_w,h)=>{if(h>0&&scroll.current){focused.current=id;scroll.current.scrollTo({y:Math.max(0,scrollOffset.current+y-top-12),animated:false});}});});});}
  useEffect(()=>{if(loaded)focusRequested();},[loaded,messages.length,params.message,params.highlight]);
  const draftTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const creating = useRef<Promise<Conversation | null> | null>(null);
  const greeted = useRef(false);
  const flushOnLeave=useRef<()=>void>(()=>{});
  const aiOn = !!ai?.enabled && !!companion;
  const open = !conv || conv.status !== 'completed';

  useEffect(() => { void aiStatus().then(setAi);return()=>{flushOnLeave.current();clearTimeout(draftTimer.current);clearTimeout(guideTimer.current);}; }, []);
  useEffect(() => {
    if (!convId) return; let alive = true;
    loadMessages(supabase(), profile.id, convId).then((r) => { if (alive) { setCorrections(r.corrections);setMessages(list=>[...r.messages,...list.filter(m=>m.conversationId===convId&&!r.messages.some(x=>x.id===m.id))]); setLoaded(true); } }).catch(() => { if (alive) { setError({ text: 'This entry could not load.' }); setLoaded(true); } });
    return () => { alive = false; };
  }, [convId, profile.id]);
  const versionKey=[...new Set(messages.map(m=>m.companionVersionId).filter((id):id is string=>!!id))].join('|');
  useEffect(()=>{let live=true;const ids=versionKey.split('|').filter(id=>id&&!versions[id]);if(ids.length)void Promise.all(ids.map(id=>companionVersion(supabase(),profile.id,id))).then(rows=>{if(live)setVersions(v=>({...v,...Object.fromEntries(rows.filter((v):v is CompanionVersion=>!!v).map(v=>[v.id,v]))}));}).catch(()=>{});return()=>{live=false;};},[versionKey,profile.id]);
  useEffect(() => { if (conv?.draft && !text) setText(conv.draft); }, [conv?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // A fresh page with "greet me" on: the companion opens it, exactly like the web's New entry.
  useEffect(() => {
    if (params.id !== 'new' || greeted.current || !state || !ai || !journal) return;
    greeted.current = true;
    // Words written on the blank page (Journal tab): save them and ask for a reply, as the web's Send does there.
    if(initialPhotos?.length||pendingReference)return;
    if (params.text) { setText(params.text); void send(params.text); return; }
    if (guide || !state.prefs.greetOnNew || !aiOn) return;
    if (ai.allowance?.exhausted) { setNote('No greeting this time: the AI budget is used up. Start writing whenever you’re ready.'); return; }
    void (async () => { const c = await ensureEntry('active'); if (c) void ask(c.id, { kind: 'opening' }); })();
  }, [state, ai, journal]); // eslint-disable-line react-hooks/exhaustive-deps

  function ensureEntry(status: 'active' | 'draft', aiEnabled=!!ai?.enabled): Promise<Conversation | null> {
    if (conv) return Promise.resolve(conv);
    if (!creating.current) creating.current = (async () => {
      if (!journal) { setError({ text: 'Set up a journal on Muse Web first.' }); return null; }
      const h = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: profile.timeZone }).format(new Date()));
      const mode: Mode = h < 12 ? 'morning' : h >= 18 ? 'evening' : 'open';
      const localDate = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) && params.date <= today ? params.date : today;
      try {
        const c = await createConversation(supabase(), profile.id, { id: crypto.randomUUID(), journalId: journal.id, companion: ai&&!ai.unavailable&&!aiEnabled ? null : companion, mode, localDate, timeZone: profile.timeZone, status,continues:pendingReference&&state?.conversations.some(x=>x.id===pendingReference)?(()=>{const source=state.conversations.find(x=>x.id===pendingReference)!;return {id:source.id,title:entryTitle(source),date:source.localDate};})():null,guide:guideSource?{id:guideSource.id,snapshot:snapshotOf(guideSource),state:guideRef.current}:null });
        putConversation(c); setConvId(c.id); return c;
      } catch (e) { setError({ text: e instanceof Error ? e.message : 'The entry could not start.' }); creating.current = null; return null; }
    })();
    return creating.current;
  }
  async function ask(id: string, pending: Pending) {
    streamKey.current=crypto.randomUUID();streamStarted.current=new Date().toISOString();setError(null); setStream(''); setNote('');
    try {
      const done = await aiStream<{ message: Record<string, string> }>(pending.kind === 'opening' ? { action: 'opening', conversationId: id, localDate: today, hour: new Date().getHours() } : { action: 'reply', conversationId: id, messageId: pending.messageId, localDate: today },
        (d) => setStream((s) => (s ?? '') + d));
      const m = done.message;
      setMessages((list) => [...list, { rowKey:streamKey.current,id: m.id!, conversationId: id, role: 'assistant', body: m.body ?? '', localDate: today, replyTo: m.reply_to ?? null, companionVersionId: m.companion_version_id ?? null, model: null, correctedAt: null, createdAt: m.created_at ?? new Date().toISOString() }]);
      const fresh = await refreshConversation(supabase(), profile.id, id); if (fresh) putConversation(fresh);
    } catch (e) {
      const code = e instanceof AiError ? e.code : 'failed';
      if (pending.kind === 'opening' && code !== 'duplicate') {
        // Never leave an empty entry behind (the web's rule): fall back to a blank page.
        const empty = await loadMessages(supabase(), profile.id, id).then((r) => !r.messages.length).catch(() => false);
        if (empty) { await deleteConversation(supabase(), profile.id, id).catch(() => undefined); dropConversation(id); setConvId(null); creating.current = null; }
        setNote(code === 'limit-daily' || code === 'limit-monthly' ? 'No greeting this time: the AI budget is used up. Start writing whenever you’re ready.' : 'Your companion couldn’t greet you just now. Start writing whenever you’re ready.');
        return;
      }
      setError({ text: e instanceof Error ? e.message : 'The reply couldn’t be finished.', retry: ['duplicate', 'not-entitled', 'limit-daily', 'limit-monthly', 'finished'].includes(code) ? undefined : pending });
      if (code === 'duplicate') setMessages((await loadMessages(supabase(), profile.id, id)).messages);
    } finally { setStream(null); void aiStatus().then(setAi); }
  }
  async function persistDraft(t:string){
    const c=conv??(t.trim()?await ensureEntry('draft'):null);if(!c)return;
    await saveDraft(supabase(),profile.id,c.id,t);const fresh=await refreshConversation(supabase(),profile.id,c.id);if(fresh)putConversation(fresh);
  }
  function typing(t: string) {
    setText(t);clearTimeout(draftTimer.current);
    draftTimer.current=setTimeout(()=>{draftTimer.current=undefined;void persistDraft(t).catch(()=>setError({text:'Your draft could not save. Your words are still here.'}));},700);
  }
  flushOnLeave.current=()=>{
    if(!open)return;
    if(guideTimer.current){clearTimeout(guideTimer.current);guideTimer.current=undefined;const next=guideRef.current;guideWrites.current=guideWrites.current.then(async()=>{const c=conv??(Object.values(next.answers??{}).some(v=>v.trim())?await ensureEntry('draft'):null);if(c){await saveGuideState(supabase(),profile.id,c.id,next);putConversation({...c,guideState:next});}}).catch(()=>{});}
    if(draftTimer.current){clearTimeout(draftTimer.current);draftTimer.current=undefined;void persistDraft(text).catch(()=>{});}
  };
  async function addPhotos(){
    if(pickBusy.current||sendBusy.current||stream!==null)return;pickBusy.current=true;setPicking(true);setError(null);
    try{const picked=await pickJournalPhotos(MAX_MESSAGE_IMAGES-photos.length);setPhotos(list=>[...list,...picked].slice(0,MAX_MESSAGE_IMAGES));}
    catch(e){setError({text:e instanceof Error?e.message:'The photos could not be added. Try again.'});}finally{pickBusy.current=false;setPicking(false);}
  }
  function reattach(image:MessageImage){setPhotos(list=>list.length>=MAX_MESSAGE_IMAGES||list.some(p=>p.stored?.id===image.id)?list:[...list,{key:`again-${image.id}`,uri:image.thumbnailPath,thumbnailUri:image.thumbnailPath,width:image.width,height:image.height,mime:image.mime,name:'Photo',stored:image}]);}
  async function send(given?: string,reply=true):Promise<boolean> {
    const words=(given??text).trim();if((!words&&!photos.length)||sendBusy.current||pickBusy.current||stream!==null)return false;sendBusy.current=true;
    setSending(true);setError(null);tap();
    try{
      const availability=ai&&!ai.unavailable?ai:await aiStatus();setAi(availability);
      const canReply=reply&&availability.enabled&&!!companion;
      let c=await ensureEntry('active',availability.enabled);if(!c)return false;
      if(canReply&&companion&&!c.companionId)c=await switchCompanion(c,companion);
      const body=words||(photos.length===1?'[1 photo]':`[${photos.length} photos]`),signature=JSON.stringify([c.id,body,photos.map(p=>p.key)]);
      if(sendAttempt.current?.signature!==signature)sendAttempt.current={signature,id:crypto.randomUUID()};
      const uploaded=await Promise.all(photos.map((p,i)=>uploadJournalPhoto(p,profile.id,c.id,i)));
      const m=await addMessage(supabase(),profile.id,{id:sendAttempt.current.id,conversationId:c.id,body,localDate:c.localDate});
      let images:MessageImage[]=[],linked=true;
      if(uploaded.length)try{images=await addMessageImages(supabase(),profile.id,c.id,m.id,uploaded);}catch{linked=false;}
      setMessages(list=>[...list.filter(x=>x.id!==m.id),{...m,images}]);setText('');setPhotos([]);sendAttempt.current=null;
      clearTimeout(draftTimer.current);draftTimer.current=undefined;void saveDraft(supabase(),profile.id,c.id,'').catch(()=>undefined);
      const fresh=await refreshConversation(supabase(),profile.id,c.id).catch(()=>null);if(fresh)putConversation(fresh);
      if(!linked){setError({text:'Your words are saved, but the photos couldn’t be attached. Add them again to ask about them.'});return true;}
      if(canReply&&c.companionId)await ask(c.id,{kind:'reply',messageId:m.id});else if(reply)setNote(PREVIEW?'Saved locally. Sample data does not request AI replies.':availability.unavailable?`Your words are saved. ${availability.unavailable}`:(!availability.enabled?'Your words are saved. Companion replies are switched off in Journal settings.':!c.companionId?'Your words are saved. Choose a companion to receive replies.':''));return true;
    }catch(e){setError({text:e instanceof Error?`${e.message} Your words and photos are still here; try again.`:'Not saved. Your words and photos are still here; try again.'});return false;}
    finally{sendBusy.current=false;setSending(false);}
  }
  function updateGuide(next:GuideState) {
    guideRef.current=next;setGuideState(next);clearTimeout(guideTimer.current);
    guideTimer.current=setTimeout(()=>{guideTimer.current=undefined;guideWrites.current=guideWrites.current.then(async()=>{
      const c=conv??(Object.values(next.answers??{}).some(v=>v.trim())?await ensureEntry('draft'):null);
      if(c){await saveGuideState(supabase(),profile.id,c.id,next);putConversation({...c,guideState:next});}
    }).catch(()=>setError({text:'Your answers could not save. They are still here; try again.'}));},700);
  }
  async function postAnswer(c:Conversation,q:GuideQuestion,body:string){
    const m=await addMessage(supabase(),profile.id,{id:crypto.randomUUID(),conversationId:c.id,body,localDate:c.localDate,guideQuestionId:q.id,guideQuestion:q.text});
    setMessages(list=>[...list,m]);return m;
  }
  async function talkAbout(q:GuideQuestion,body:string){
    if(sending||stream!==null)return;clearTimeout(guideTimer.current);guideTimer.current=undefined;setSending(true);setError(null);
    try{await guideWrites.current;const c=await ensureEntry('active');if(!c)return;const m=await postAnswer(c,q,body);
      const next={...guideRef.current,sent:[...new Set([...(guideRef.current.sent??[]),q.id])]};guideRef.current=next;setGuideState(next);
      await saveGuideState(supabase(),profile.id,c.id,next);const fresh=await refreshConversation(supabase(),profile.id,c.id);if(fresh)putConversation(fresh);
      if(aiOn&&guide?.companion&&c.companionId)await ask(c.id,{kind:'reply',messageId:m.id});
    }catch(e){setError({text:e instanceof Error?e.message:'Not saved.'});}finally{setSending(false);}
  }
  async function finish() {
    if(sending||stream!==null)return;
    if(!guide&&(text.trim()||photos.length)&&!await send(undefined,false))return;
    clearTimeout(guideTimer.current);guideTimer.current=undefined;setSending(true);setError(null);
    try {
      await guideWrites.current;
      let c=conv??(guide?await ensureEntry('active'):null);if(!c)return;
      if(guide){
        for(const q of guide.questions){const body=(guideRef.current.answers?.[q.id]??'').trim();if(body&&!(guideRef.current.sent??[]).includes(q.id)&&!messages.some(m=>m.guideQuestionId===q.id)){
          await postAnswer(c,q,body);const next={...guideRef.current,sent:[...new Set([...(guideRef.current.sent??[]),q.id])]};guideRef.current=next;setGuideState(next);await saveGuideState(supabase(),profile.id,c.id,next);
        }}
        const fresh=await refreshConversation(supabase(),profile.id,c.id);if(fresh)c=fresh;
      }
      const analyse=!!ai?.enabled&&!!state?.prefs.analysisAuto&&!c.memoryOff;
      const done=await completeConversation(supabase(),profile.id,c,analyse);putConversation(done);setConfirmFinish(false);celebrate({kind:'constellation',key:`journal-finish:${done.id}`,stars:3,message:'Sealed in your journal.'});if(onFinished)onFinished(done);else router.replace('/journal');
      if(analyse)void aiAction({action:'analysis',conversationId:c.id}).catch(()=>undefined).finally(()=>void loadJournalCache(true));
    }catch(e){setError({text:e instanceof Error?e.message:'The entry could not finish.'});}finally{setSending(false);}
  }
  async function highlightSelection(message:Message,selection:{start:number;end:number;text:string}){
    try{const saved=await addBookmark(supabase(),profile.id,{conversationId:message.conversationId,messageId:message.id,excerpt:selection.text,note:'',start:selection.start,end:selection.end});patchJournal(s=>({...s,bookmarks:[...s.bookmarks,saved]}));setNote('Highlight saved');}
    catch(e){setError({text:e instanceof Error?e.message:'The highlight could not save.'});throw e;}
  }
  function openMessageActions(message:Message){setDiscoveryCategory('values');setDiscoveryTitle('');setDiscoveryDone(false);discoveryDraft.current=null;setActionError('');setActionNote('');setActionText(message.body.slice(0,4000));setMessageAction({message,view:'menu'});}
  async function saveMessageAction(){
    if(!messageAction||actionBusy||(messageAction.view==='discover'?!discoveryTitle.trim():!actionText.trim()))return;setActionBusy(true);setActionError('');
    try{
      const {message,view}=messageAction;
      if(view==='correct'){
        const saved=await correctMessage(supabase(),message.id,actionText.trim());
        setMessages(list=>list.map(m=>m.id===saved.id?{...m,...saved,images:m.images}:m));
        const old={id:crypto.randomUUID(),messageId:message.id,previousBody:message.body,correctedAt:saved.correctedAt??new Date().toISOString()};setCorrections(list=>[...list,old]);
        if(conv){const result=await loadMessages(supabase(),profile.id,conv.id).catch(()=>null);if(result){setMessages(result.messages);setCorrections(result.corrections);}const fresh=await refreshConversation(supabase(),profile.id,conv.id).catch(()=>null);if(fresh)putConversation(fresh);}
      }else if(view==='discover'&&conv){
        discoveryDraft.current??=blankDiscovery(discoveryCategory);
        const saved=await saveDiscovery(supabase(),profile.id,{...discoveryDraft.current,category:discoveryCategory,title:discoveryTitle.trim(),meaning:actionText.trim(),source:{kind:'journal',id:conv.id,label:entryTitle(conv).slice(0,200)}});await receiveSavedDiscovery(saved).catch(()=>undefined);setDiscoveryDone(true);return;
      }else if(view==='highlight'){
        const excerpt=actionText.trim(),at=anchorHighlight(message.body,{excerpt,start:null,end:null});
        const saved=await addBookmark(supabase(),profile.id,{conversationId:message.conversationId,messageId:message.id,excerpt,note:actionNote.trim(),start:at?.start??null,end:at?.end??null});
        patchJournal(s=>({...s,bookmarks:[...s.bookmarks,saved]}));setNote('Highlight saved');
      }
      setMessageAction(null);
    }catch(e){setActionError(e instanceof Error?e.message:'Not saved. Your words are still here.');}finally{setActionBusy(false);}
  }
  async function chooseCompanion(c: Companion) {
    setSheet(null);
    if (conv) { try { await switchCompanion(conv, c); } catch (e) { setError({ text: e instanceof Error ? e.message : 'Not saved.' }); } }
    else setNextCompanionId(c.id);
  }

  const bridgeChoose=useRef(chooseCompanion);bridgeChoose.current=chooseCompanion;
  // "Discard this entry" (the gear menu): gone entirely, not kept as a draft. The same delete as Delete entry.
  const discardEntry=()=>{if(!conv)return;const id=conv.id;Alert.alert('Discard this entry?','Its words, replies, tags and highlights are deleted. It won’t be kept as a draft.',[{text:'Keep writing',style:'cancel'},{text:'Discard',style:'destructive',onPress:()=>void deleteConversation(supabase(),profile.id,id).then(()=>{setText('');dropConversation(id);goBack();}).catch(e=>setError({text:e instanceof Error?e.message:'The entry could not be discarded. Nothing was changed.'}))}]);};
  const bridgeDiscard=useRef(discardEntry);bridgeDiscard.current=discardEntry;
  useEffect(()=>{if(!embedded||!open){setActiveEntry(null);return;}setActiveEntry({companion,choose:c=>void bridgeChoose.current(c),details:conv?()=>setSheet('details'):undefined,redate:conv?()=>{setDDate(conv.localDate);setDTime(clock24(conv.startedAt,conv.timeZone));setSheet('date');}:undefined,discard:conv?()=>bridgeDiscard.current():undefined});},[embedded,open,companion,conv?.id]);// eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>()=>setActiveEntry(null),[]);
  if (!state) return <View style={{ flex: 1 }}><Atmosphere /><Loading /></View>;
  if (params.id !== 'new' && !conv && loaded) return <View style={{ flex: 1, paddingTop: insets.top }}><Atmosphere /><Empty icon="journal" title="This entry is gone" action={{ label: 'Back', onPress: goBack }} /></View>;
  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  const unanswered = aiOn && stream === null && !!lastUser && messages[messages.length - 1]?.id === lastUser.id && open;
  return (
    <View accessibilityLabel="Journal conversation" style={{ flex: 1,paddingBottom:embedded&&open?4:0 }}>
      {!embedded?<Atmosphere />:null}
      {embedded||!open?null:<View style={{ paddingTop: embedded?2:insets.top + 2, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 2, borderBottomWidth: 0.5, borderColor: theme.c.divider }}>
        <View style={{ transform: [{ rotate: '90deg' }] }}><IconButton icon="chevron" label="Back" color={theme.c.navText} onPress={goBack} /></View>
        <View style={{ flex: 1, paddingVertical: 4 }}>
          <Text variant="heading" numberOfLines={1} style={{ fontFamily: fonts.display, fontSize: 18 }}>{conv ? entryTitle(conv) : 'New entry'}</Text>
          <Text variant="meta" tone="muted" numberOfLines={1}>{longDate(conv?.localDate ?? today)}{journal && activeJournals(state).length > 1 ? ` · ${journal.name}` : ''}</Text>
        </View>
        {companion ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Companion: ${!open&&conv?.companionName?conv.companionName:companion.name}${open?'. Change':''}`} accessibilityState={{disabled:!open}} disabled={!open} onPress={() => open && setSheet('companion')} hitSlop={6}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 30, borderRadius: radius.pill, backgroundColor: withAlpha(theme.c.primary, 0.12), maxWidth: 140 }}>
            <Icon name="sparkle" size={11} color={theme.c.navText} />
            <Text variant="meta" color={theme.c.navText} numberOfLines={1}>{!open&&conv?.companionName?short({name:conv.companionName}):short(companion)}</Text>
          </Pressable>
        ) : null}
        {conv ? <IconButton icon="info" label="Entry details" onPress={() => setSheet('details')} /> : null}
      </View>}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><EntryFrame card={open} tone={journal?.tone??5} style={{marginHorizontal:layout.gutter,marginBottom:8,marginTop:embedded?header.content:!open?insets.top+header.top:0}}>
        <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 0, paddingVertical: open ? 12 : 0, paddingBottom: open ? 12 : (embedded ? 112 : insets.bottom + 24), gap: open ? 24 : 14 }}
          onScroll={event=>{scrollOffset.current=event.nativeEvent.contentOffset.y;}} scrollEventThrottle={16} keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled" onContentSizeChange={() => {if(open)scroll.current?.scrollToEnd({ animated: false });}}
          // The keyboard shrinks this page (KeyboardAvoidingView): keep the writing line in view above it.
          onLayout={() => {if(open)scroll.current?.scrollToEnd({ animated: true });}}>
          {!open&&conv?<SavedEntryHead c={conv} today={today} tab={entryTab} onTab={setEntryTab} onBack={goBack} onContinue={continueEntry} onOpen={openEntry} timeUnknown={provenance.timeUnknown} source={provenance.source} onError={t=>setError({text:t})} onRedate={()=>{setDDate(conv.localDate);setDTime(clock24(conv.startedAt,conv.timeZone));setSheet('date');}}/>:null}
          {open?<EntryContext conversation={conv} pendingId={pendingReference} sourceName={provenance.source} error={provenance.error} onOpen={openEntry} onContinue={continueEntry} onDrop={()=>{if(conv)void updateMeta(supabase(),profile.id,{...conv,continuesId:null,continuesTitle:'',continuesDate:null}).then(putConversation).catch(e=>setError({text:e instanceof Error?e.message:'The reference could not be removed.'}));else setPendingReference(null);}}/>:null}
          {!open&&entryTab==='analysis'&&conv?<ThreadFrame panel><EntryAnalysis conversation={conv} ai={!!ai?.enabled} onFilter={onFilter}/></ThreadFrame>:<ThreadFrame panel={!open}>
          {open&&(messages.length||stream!==null)?<Pressable accessibilityRole="button" accessibilityLabel="Change date & time" hitSlop={6} onPress={()=>{if(!conv)return;setDDate(conv.localDate);setDTime(clock24(conv.startedAt,conv.timeZone));setSheet('date');}} style={{alignSelf:'center',flexDirection:'row',alignItems:'center',gap:6,marginTop:6}}>
            <Text variant="eyebrow" tone="muted">{formatDay(conv?.localDate??today)}{conv?` · ${clock12(conv.startedAt,conv.timeZone)}`:''}</Text><View style={{opacity:.55}}><Icon name="edit" size={12} color={theme.c.muted}/></View>
          </Pressable>:null}
          {!loaded ? <Loading /> : null}
          {guide&&open?<GuidedEntry guide={guide} state={guideState} onState={updateGuide} messages={messages} timeZone={profile.timeZone} bookmarks={state.bookmarks} journalTone={journal?.tone??5} who={companion?{name:companion.name,icon:companion.icon,tone:companion.tone}:null} canTalk={!!guide.companion&&aiOn} busy={sending||stream!==null} onTalk={(q,t)=>void talkAbout(q,t)} onFinish={()=>setConfirmFinish(true)}/>:null}
          {(guide&&open?[]:messages).map(m=>{const v=m.companionVersionId?versions[m.companionVersionId]:null,c=state.companions.find(c=>c.id===(v?.companionId??conv?.companionId));return <View key={m.rowKey??m.id} ref={view=>{messageViews.current[m.id]=view;}} onLayout={focusRequested}><JournalMessage message={m} focusHighlightId={params.highlight} onFocusTarget={view=>{highlightView.current=view;if(view)focusRequested();}} hideTime={provenance.timeUnknown} onHighlight={!open?highlightSelection:undefined} onReattach={open&&!guide?reattach:undefined} onActions={!open?openMessageActions:undefined} timeZone={profile.timeZone} bookmarks={state.bookmarks} journalTone={journal?.tone??5} who={m.role==='assistant'?{name:v?.name||conv?.companionName||c?.name||'Companion',icon:c?.icon??'sparkle',tone:c?.tone??5}:null}/></View>;})}
          {!open&&corrections.length?<View style={{gap:10}}><Button compact kind="ghost" label={`Original wording of ${corrections.length} corrected ${corrections.length===1?'message':'messages'}`} onPress={()=>setShowOriginals(!showOriginals)}/>{showOriginals?corrections.map(x=><View key={x.id} style={{gap:6,paddingLeft:14,borderLeftWidth:2,borderColor:theme.c.border}}><Text variant="meta" tone="muted">Before {new Date(x.correctedAt).toLocaleString('en-US',{timeZone:profile.timeZone})}</Text><Text selectable variant="quote">{x.previousBody}</Text></View>):null}</View>:null}
          {stream === '' ? <View accessibilityLiveRegion="polite" style={{flexDirection:'row',alignItems:'center',gap:10}}><Icon name="sparkle" size={14} color={theme.c.primary}/><Text style={{fontFamily:fonts.editorial,fontStyle:'italic',fontSize:13.8,color:theme.c.muted}}>{companion?.name??'Your companion'} is thinking…</Text></View> : stream !== null ? <JournalMessage key={streamKey.current} message={{id:streamKey.current,conversationId:convId??'',role:'assistant',body:stream||'…',createdAt:streamStarted.current,localDate:today,replyTo:null,companionVersionId:conv?.companionVersionId??null,model:null,correctedAt:null}} timeZone={profile.timeZone} bookmarks={state.bookmarks} journalTone={journal?.tone??5} who={{name:companion?.name??'Companion',icon:companion?.icon??'sparkle',tone:companion?.tone??5}} live/> : null}
          {loaded && open && !guide && !messages.length && stream === null && state ? <BlankHead state={state} today={today} journalId={journal?.id ?? ''} forDay={conv && conv.localDate !== today ? conv.localDate : null} onPickDay={() => { if (!conv) return; setDDate(conv.localDate); setDTime(clock24(conv.startedAt, conv.timeZone)); setSheet('date'); }} onHistory={() => router.push({ pathname: '/journal', params: { view: 'history' } })} /> : null}
          {note ? <Text variant="meta" tone="muted" center>{note}</Text> : null}
          {error ? (
            <View style={{ gap: 6, alignItems: 'center' }}>
              <Text variant="meta" tone="urgency" center>{error.text}</Text>
              {error.retry && conv ? <Button compact kind="secondary" label="Try again" onPress={() => void ask(conv.id, error.retry!)} /> : null}
            </View>
          ) : null}
          {!guide&&open&&ai?.unavailable?<MuseButton label="Retry companion connection" disabled={sending||stream!==null} onPress={()=>{void aiStatus().then(status=>{setAi(status);setNote(status.unavailable??(status.enabled?'Companion connection restored.':'Companion replies are switched off in Journal settings.'));});}}/>:null}
          {!guide&&open&&ai?.enabled&&!companion?<MuseButton label="Choose a companion" onPress={()=>setSheet('companion')}/>:null}
          {!guide && unanswered && !error ? <Button compact kind="ghost" label={`Ask ${short(companion)} to reply`} onPress={() => conv && lastUser && void ask(conv.id, { kind: 'reply', messageId: lastUser.id })} /> : null}
          {!open&&conv?<EntryPhotos conversation={conv}/>:null}
          {open&&!guide?<View style={{gap:8}}>
            {photos.length?<ScrollView horizontal accessibilityLabel="Photos to send" contentContainerStyle={{gap:8,paddingVertical:2}}>{photos.map(p=><View key={p.key} style={{width:72,height:72,borderRadius:12,overflow:'hidden',borderWidth:1,borderColor:theme.c.border}}><PrivatePhoto path={p.thumbnailUri} alt="Photo to send" height={72}/><Pressable accessibilityRole="button" accessibilityLabel="Remove this photo" onPress={()=>setPhotos(list=>list.filter(x=>x.key!==p.key))} style={{position:'absolute',right:4,top:4,width:24,height:24,borderRadius:12,backgroundColor:'rgba(0,0,0,.62)',alignItems:'center',justifyContent:'center'}}><Text style={{color:'#fff',fontSize:16,lineHeight:18}}>×</Text></Pressable></View>)}</ScrollView>:null}
            <JournalWriter ref={writer} value={text} onChange={t=>{setDictation(false);typing(t);}} label="Write or dictate" tone={journal?.tone??5} disabled={!loaded}
              placeholder={messages.length?'Keep going… (type or dictate)':(conv?.mode??'open')==='morning'?'How are you starting the day?':(conv?.mode??'open')==='evening'?'How was today?':'What’s on your mind? Type or dictate…'}/>
          </View>:null}
          </ThreadFrame>}
        </ScrollView>
        {open && !guide ? (
          <View style={{ borderTopWidth: 1, borderColor: withAlpha(theme.c.text, 0.12), paddingTop: 10, marginTop: 4, gap: 10 }}>
            {confirmFinish?<RingFinish><Text style={{fontFamily:fonts.editorial,fontStyle:'italic',fontSize:20.8,color:theme.c.text,marginBottom:4}}>Finish this entry?</Text><Text style={{fontSize:16,lineHeight:24,color:theme.c.text}}>It’s saved already. Finishing closes the conversation{ai?.enabled&&state.prefs.analysisAuto?' and writes a short analysis you can edit':''}, then gives you a fresh page.</Text>
              <View style={{flexDirection:'row',gap:8,marginTop:10}}><MuseButton label="Keep talking" height={44} disabled={sending} onPress={()=>setConfirmFinish(false)}/><MuseButton primary label="Finish & save" height={44} disabled={sending||picking||stream!==null} onPress={()=>void finish()}/></View>
              {error?<Text tone="urgency">{error.text}</Text>:null}</RingFinish>:null}
            <JournalDock onSend={()=>void send()} onPhotos={()=>void addPhotos()} onMic={()=>{writer.current?.focus();setDictation(true);}} photoCount={photos.length} busy={sending||stream!==null} photoBusy={picking}
              canSend={!!text.trim()||photos.length>0} sendLabel={messages.some(m=>m.role==='user')?(aiOn?'Go deeper':'Add to entry'):'Send'}
              secondary={conv&&messages.some(m=>m.role==='user')?{label:'Finish',disabled:sending||stream!==null||confirmFinish,onPress:()=>setConfirmFinish(true)}:undefined}
              hint={dictation?'Use the microphone on your keyboard to dictate.':ai?.unavailable??undefined}/>
            {ai?.enabled&&ai.allowance?.warning?<Text variant="meta" tone="muted">{ai.allowance.exhausted?'This month’s AI budget is used up, so replies are paused. Writing still saves.':`You’ve used $${ai.allowance.spentMonth.toFixed(2)} of this month’s $${ai.allowance.monthlyLimit.toFixed(2)} AI budget.`}</Text>:null}
          </View>
        ) : null}
      </EntryFrame></KeyboardAvoidingView>
      {messageAction?<Sheet visible={true} title={messageAction?.view==='correct'?'Correct a dictation slip':messageAction?.view==='highlight'?'Highlight a passage':messageAction?.view==='discover'?'Save as an Inner World discovery':'Message options'} onClose={()=>{if(!actionBusy)setMessageAction(null);}} doneLabel={discoveryDone?'Done':messageAction?.view==='discover'?'Save discovery':messageAction?.view==='correct'?'Save correction':messageAction?.view==='highlight'?'Save highlight':'Done'} onDone={()=>{if(messageAction?.view==='menu'||discoveryDone)setMessageAction(null);else void saveMessageAction();}} doneDisabled={actionBusy||!discoveryDone&&(messageAction?.view==='discover'?!discoveryTitle.trim():messageAction?.view!=='menu'&&(!actionText.trim()||messageAction?.view==='correct'&&actionText.trim()===messageAction.message.body))}>
        {discoveryDone?<><Text>Saved to {categoryInfo[discoveryCategory].title} in Inner Compass, with a link back to this entry.</Text><Button label="Open Inner Compass" onPress={()=>{setMessageAction(null);router.push({pathname:'/envision',params:{view:'inner-compass'}});}}/></>:messageAction?.view==='discover'?<><ChoiceMenu label="Collection" value={discoveryCategory} options={categories.map(id=>({id,label:categoryInfo[id].title}))} onSelect={setDiscoveryCategory}/><Field label={categoryInfo[discoveryCategory].statement} value={discoveryTitle} onChangeText={setDiscoveryTitle} maxLength={300} placeholder={categoryInfo[discoveryCategory].statementPlaceholder}/><Field label={categoryInfo[discoveryCategory].meaning} multiline value={actionText} onChangeText={setActionText} maxLength={4000}/></>:messageAction?.view==='menu'?<><Row title="Highlight…" onPress={()=>setMessageAction(a=>a?{...a,view:'highlight'}:null)}/>{messageAction.message.role==='user'?<Row title="Correct a dictation slip" onPress={()=>{setActionText(messageAction.message.body);setMessageAction(a=>a?{...a,view:'correct'}:null);}}/>:null}{messageAction.message.role==='user'&&!isHidden('inner-compass')?<Row title="Save as an Inner World discovery" onPress={()=>setMessageAction(a=>a?{...a,view:'discover'}:null)}/>:null}</>:messageAction?.view==='correct'?<><Text tone="muted">Fix what dictation got wrong. Muse keeps your original wording with the entry, and the companion’s replies stay as they were.</Text><Field multiline label="Corrected message" value={actionText} maxLength={100000} onChangeText={setActionText} style={{minHeight:200}}/></>:<><Text tone="muted">Trim it to the words you want to keep.</Text><Field multiline label="The passage" value={actionText} maxLength={4000} onChangeText={setActionText}/><Field multiline label="Why it matters (optional)" value={actionNote} maxLength={2000} onChangeText={setActionNote} placeholder="A note for future you"/></>}
        {actionError?<Text accessibilityRole="alert" tone="urgency">{actionError}</Text>:null}
      </Sheet>:null}
      <Sheet visible={sheet==='date'} title="Change date & time" onClose={()=>setSheet(null)} doneLabel="Save" doneDisabled={sending||!dDate||dDate>today} onDone={()=>{if(!conv)return;void redateConversation(supabase(),conv,dDate,dTime?localReadingInstant(dDate,dTime,conv.timeZone):null).then(c=>{putConversation(c);setSheet(null);}).catch(e=>setError({text:e instanceof Error?e.message:'The entry could not be moved.'}));}}>
        <DateField label="Entry date" value={dDate} onChange={d=>d&&setDDate(d)}/><TimeField label="Entry time" value={dTime} onChange={t=>setDTime(t??'')}/>
        <Text tone="muted">The entry, its streak day and its place in History move to this day. Your words keep the time you actually wrote them.</Text>
      </Sheet>
      <Sheet visible={sheet === 'companion'} title="Companion" onClose={() => setSheet(null)}>
        {activeCompanions(state).map((c, i) => (
          <View key={c.id}>{i ? <Divider /> : null}
            <Row title={c.name} detail={c.description || undefined} trailing={c.id === companion?.id ? <Icon name="check" size={18} /> : null} onPress={() => void chooseCompanion(c)} />
          </View>
        ))}
        <Text variant="meta" tone="muted">A different companion answers from now on; earlier replies keep their voice.</Text>
      </Sheet>
      {conv ? <DetailsSheet visible={sheet === 'details'} conv={conv} onClose={() => setSheet(null)} onError={(t) => setError({ text: t })} onDeleted={goBack} /> : null}
    </View>
  );
}

/** Summary, tags (add/remove by kind with the web's tag rules), favorite, delete. */
function DetailsSheet({ visible, conv, onClose, onError,onDeleted }: { visible: boolean; conv: Conversation; onClose: () => void; onError: (t: string) => void;onDeleted:()=>void }) {
  const profile = useProfile();
  const { state } = useJournal();
  const [kind, setKind] = useState<TagKind>('custom');
  const [name, setName] = useState('');
  if (!state) return null;
  const tags = tagsFor(state, conv.id);
  const run = (p: Promise<unknown>) => void p.catch((e) => onError(e instanceof Error ? e.message : 'Not saved.'));
  const add = () => { if (name.trim()) { run(tagEntry(conv.id, kind, name)); setName(''); } };
  return (
    <Sheet visible={visible} title="Entry details" onClose={onClose}>
      {conv.summary ? <Section title="Summary"><Text variant="quote">{conv.summary}</Text></Section> : <Text variant="meta" tone="muted">{conv.analysisStatus === 'pending' ? 'The summary is on its way.' : 'A summary appears after the entry is finished and analysed.'}</Text>}
      <Section title="Tags">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {tags.map((t) => <Chip key={t.id} label={`${tagLabel(t)}${t.source === 'ai' ? ' ✦' : ''}  ×`} onPress={() => run(untagEntry(conv.id, t))} />)}
          {!tags.length ? <Text variant="meta" tone="muted">No tags yet.</Text> : null}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{tagKinds.map((k) => <Chip key={k} label={tagKindSingular[k]} selected={kind === k} onPress={() => setKind(k)} />)}</View>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={{ flex: 1 }}><Field placeholder={kind === 'custom' ? '#tag' : `Add a ${tagKindSingular[kind].toLowerCase()}`} value={name} onChangeText={setName} maxLength={80} returnKeyType="done" onSubmitEditing={add} /></View>
          <IconButton icon="plus" filled label="Add tag" onPress={add} />
        </View>
        <Text variant="meta" tone="muted">✦ found by your companion’s analysis. Removing one keeps it from coming back.</Text>
      </Section>
      <Button kind="secondary" icon="favorite" label={conv.favorite ? 'Remove from favorites' : 'Add to favorites'} onPress={() => run(updateMeta(supabase(), profile.id, { ...conv, favorite: !conv.favorite }).then(putConversation))} />
      <Button kind="danger" icon="trash" label="Delete entry" onPress={() => Alert.alert('Delete this entry?', 'Its words, tags and highlights are deleted.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => run(deleteConversation(supabase(), profile.id, conv.id).then(() => { dropConversation(conv.id); onClose(); onDeleted(); })) }])} />
    </Sheet>
  );
}

const clock12=(iso:string,timeZone:string)=>{try{return new Intl.DateTimeFormat('en-US',{timeZone,hour:'numeric',minute:'2-digit'}).format(new Date(iso));}catch{return '';}};
const clock24=(iso:string,timeZone:string)=>{try{return new Intl.DateTimeFormat('en-GB',{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(iso));}catch{return '';}};
/** `.mj-live-compose .mj-finish`: the journal's gradient ring around a floating card. */
function RingFinish({children}:{children:React.ReactNode}){const {theme}=useTheme();return <View accessibilityLabel="Finish this entry" style={{borderRadius:18,padding:1,backgroundColor:theme.c.primary,shadowColor:theme.c.primary,shadowOpacity:.35,shadowRadius:22,shadowOffset:{width:0,height:12}}}><View style={{borderRadius:17,paddingVertical:18,paddingHorizontal:20,backgroundColor:theme.c.surface}}>{children}</View></View>;}

/** Writing happens in the Journal card; a saved entry (EntryView) is its own hero card above a conversation card. */
function EntryFrame({card,tone,style,children}:{card:boolean;tone:number;style:object;children:React.ReactNode}){return card?<DailyCard fill tone={tone as 1} style={style}>{children}</DailyCard>:<View style={[{flex:1},style]}>{children}</View>;}
function ThreadFrame({panel,children}:{panel:boolean;children:React.ReactNode}){return panel?<JournalPanel pad={14}><View style={{gap:24}}>{children}</View></JournalPanel>:<>{children}</>;}
