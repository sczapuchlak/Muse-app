import {useJournalPalette} from './palette';
import React,{useEffect,useState} from 'react';
import {View} from 'react-native';
import type {Conversation} from '@/lib/journal/model';
import {formatShort} from '@/components/journal/format';
import {entryTitle} from '@/lib/journal/model';
import {supabase} from '@native/lib/supabase';
import {useProfile} from '@native/data/session';
import {Text} from '@native/components/Text';
import {CssGradient} from '@native/components/CssGradient';
import {MuseButton,mixColor} from '@native/components/MusePrimitives';
import {IconButton} from '@native/components/Controls';
import {Sheet} from '@native/components/Screen';
import {useTheme} from '@native/theme/ThemeProvider';
import {useJournal} from './data';
const sourceNames:Record<string,string>={rosebud:'Rosebud',muse:'a Muse export'};
/** Unknown imported clocks are never replaced by the database ingestion timestamp. */
export function useEntryProvenance(c:Conversation|null){
 const profile=useProfile(),[result,setResult]=useState<{id:string;source:string;timeUnknown:boolean;error:string}|null>(null);
 useEffect(()=>{let live=true;if(c?.origin!=='import')return;void Promise.resolve(supabase().from('journal_import_sources').select('source,original').eq('user_id',profile.id).eq('conversation_id',c.id).maybeSingle()).then(({data,error})=>{if(!live)return;setResult({id:c.id,source:data?.source??'import',timeUnknown:!data||!!(data.original as {time_unknown?:boolean}|null)?.time_unknown,error:error?'Import details could not load. Your entry is safe.':''});}).catch(()=>{if(live)setResult({id:c.id,source:'import',timeUnknown:true,error:'Import details could not load. Your entry is safe.'});});return()=>{live=false;};},[c?.id,c?.origin,profile.id]);
 return c?.origin==='import'?(result?.id===c.id?result:{source:'import',timeUnknown:true,error:''}):{source:'',timeUnknown:false,error:''};
}
/** Original continuation/reference snapshots, reverse links and imported-entry provenance. */
export function EntryContext({conversation:c,pendingId,onOpen,onContinue,onDrop,sourceName,error}:{conversation:Conversation|null;pendingId:string|null;onOpen:(id:string)=>void;onContinue:(c:Conversation)=>void;onDrop:()=>void;sourceName:string;error:string}){
 const {state}=useJournal(),{theme}=useTheme(),chart=useJournalPalette(),[preview,setPreview]=useState(false);
 if(!state)return null;
 const referenceId=c?.continuesId??(!c?pendingId:null),source=state.conversations.find(x=>x.id===referenceId),reference=c?(c.continuesId||c.continuesTitle?{id:c.continuesId,title:c.continuesTitle||'An earlier entry',date:c.continuesDate}:null):source?{id:source.id,title:entryTitle(source),date:source.localDate}:null;
 const tone=state.journals.find(j=>j.id===(c?.journalId??source?.journalId))?.tone??5,a=chart(tone),b=chart(tone%8+1);
 const children=c?state.conversations.filter(x=>x.continuesId===c.id).sort((a,b)=>a.localDate.localeCompare(b.localDate)):[];
 if(!reference&&!children.length&&!error&&c?.status!=='completed'&&!pendingId)return null;
 return <View accessibilityLabel="Entry context" style={{gap:8}}>
 {c?.status==='completed'?<View style={{gap:6}}><MuseButton label="Continue from here" onPress={()=>onContinue(c)} style={{alignSelf:'flex-start'}}/><Text variant="meta" tone="muted">{c.userWords} words · {c.messageCount} messages{c.titleSource==='ai'?' · title by AI':''}{c.titleSource==='import'&&sourceName==='rosebud'?' · title from Rosebud':''}{c.excludeFromMemory?' · kept out of AI context':''}{c.origin==='playground'?' · kept from the Studio':''}{c.origin==='import'?` · imported${sourceNames[sourceName]?` from ${sourceNames[sourceName]}`:''}`:''}</Text></View>:null}
 {reference&&c?.status==='completed'?<View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:4}}><Text variant="meta" tone="muted">Continues </Text>{source?<Text variant="meta" tone="link" accessibilityRole="link" accessibilityLabel="Open referenced entry" onPress={()=>onOpen(source.id)} style={{textDecorationLine:'underline',minHeight:44,textAlignVertical:'center'}}>“{reference.title}”</Text>:<Text variant="meta" tone="muted">“{reference.title}” (no longer in your journal)</Text>}{reference.date?<Text variant="meta" tone="muted"> · {formatShort(reference.date)}</Text>:null}</View>:reference?<CssGradient css={`linear-gradient(135deg,${mixColor(a,.12,'transparent')},${mixColor(b,.06,'transparent')}),${mixColor(theme.c.cardInk,.04,theme.c.surface)}`} style={{gap:6,paddingVertical:5,paddingLeft:12,paddingRight:6,borderWidth:1,borderRadius:999,borderColor:mixColor(a,.4,theme.c.border)}}><View style={{flexDirection:'row',gap:6,alignItems:'center'}}><View style={{flex:1}}>{source?<MuseButton label={`“${reference.title}”${reference.date?` · ${formatShort(reference.date)}`:''}`} accessibilityLabel="Preview referenced entry" onPress={()=>setPreview(true)} style={{borderWidth:0,backgroundColor:'transparent'}}/>:<Text variant="meta" tone="muted">“{reference.title}”{reference.date?` · ${formatShort(reference.date)}`:''} · no longer in your journal</Text>}</View>{(!c||c.status!=='completed')&&reference.id?<IconButton icon="close" label="Stop referencing this entry" onPress={onDrop}/>:null}</View>{c?.status==='completed'?<Text variant="meta" tone="muted">Continues {reference.title}</Text>:null}</CssGradient>:null}
 {!c&&pendingId&&!source?<Text tone="muted">The earlier entry is no longer in your journal. This is a fresh page.</Text>:null}
 {children.length?<View style={{gap:4}}><Text variant="meta" tone="muted">Continued in</Text>{children.map(child=><Text key={child.id} variant="meta" tone="link" accessibilityRole="link" onPress={()=>onOpen(child.id)} style={{minHeight:44,textDecorationLine:'underline'}}>“{entryTitle(child,'an entry in progress')}” · {formatShort(child.localDate)}</Text>)}</View>:null}
 {error?<Text tone="urgency" accessibilityRole="alert">{error}</Text>:null}
 <Sheet visible={preview&&!!source} title={source?entryTitle(source):'Referenced entry'} onClose={()=>setPreview(false)}>{source?<><Text variant="meta" tone="muted">{source.localDate}{source.companionName?` · with ${source.companionName}`:''}</Text>{source.summary?<Text variant="quote">{source.summary}</Text>:<Text tone="muted">No summary for this entry.</Text>}<Text tone="muted">Your companion has this entry as background when you send your first message, then keeps its summary. The original stays exactly as it is.</Text><View style={{flexDirection:'row',gap:8}}><MuseButton label="Open the entry" onPress={()=>{setPreview(false);onOpen(source.id);}}/><MuseButton primary label="Keep writing" onPress={()=>setPreview(false)}/></View></>:null}</Sheet></View>;
}
