import React,{useCallback,useMemo,useState} from 'react';
import {Pressable,TextInput,View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {useFocusEffect} from 'expo-router';
import {dayLabel} from '@/lib/lists/blocks';
import {reflectionHref} from '@/lib/lists/connect';
import {shiftDate} from '@/lib/dates';
import type {Review} from '@/lib/reflections/persistence';
import {emptyNote,moreInReview,noteIsEmpty,openingWeek,weekStart,weeklyNote,weeklyPrompts,weeksOf,type WeeklyKey,type WeeklyNote} from '@/lib/reflections/weekly-notes';
import {Text} from '@native/components/Text';
import {Icon} from '@native/components/Icon';
import {Sheet} from '@native/components/Screen';
import {ChoiceMenu,MuseButton,mixColor} from '@native/components/MusePrimitives';
import {openEnvision} from '@native/features/envision/openEnvision';
import {readWeeks,writeWeek} from '@native/features/planner/weeklyReviews';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {fieldInput} from './SpaceFields';

/**
 * components/lists/SpaceWeekly.tsx: One Win, One Memory, One Gratitude, written here or in Reflections. There is one
 * record, the weekly Reflection itself; this is a quick way in and a year's overview of it.
 */
const range=(start:string)=>{const end=shiftDate(start,6),m={month:'short',day:'numeric'} as const;return `${dayLabel(start,m)} – ${dayLabel(end,start.slice(5,7)===end.slice(5,7)?{day:'numeric'}:m)}`;};
export function WeeklyHighlights({year,today,paint}:{year:number;today:string;paint:[string,string,...string[]]}){
 const {theme:{c}}=useTheme(),weeks=useMemo(()=>weeksOf(year),[year]),[reviews,setReviews]=useState<Review[]|null>(null),[error,setError]=useState(''),[saved,setSaved]=useState(''),[week,setWeek]=useState(()=>openingWeek(year,today)),[drafts,setDrafts]=useState<Record<string,WeeklyNote>>({}),[busy,setBusy]=useState(false),[cell,setCell]=useState<{week:string;key:WeeklyKey;text:string}|null>(null);
 // Read again whenever this page comes back to the front, so what was written in Reflections meanwhile is here.
 const load=useCallback(()=>readWeeks(year).then(r=>{setReviews(r);setError('');}).catch(()=>setError('Your weekly highlights couldn’t load. Try again in a moment.')),[year]);
 useFocusEffect(useCallback(()=>{void load();},[load]));
 const at=weeks.includes(week)?week:openingWeek(year,today),noteOf=(w:string)=>{const r=reviews?.find(x=>x.start===w);return r?weeklyNote(r.modules):emptyNote();},kept=noteOf(at),draft=drafts[at]??kept,changed=weeklyPrompts.some(p=>draft[p.key]!==kept[p.key]),i=weeks.indexOf(at);
 const write=async(w:string,patch:Partial<WeeklyNote>)=>{setBusy(true);try{const r=await writeWeek(w,patch);setReviews(rs=>[r,...(rs??[]).filter(x=>x.start!==w)].sort((a,b)=>b.start.localeCompare(a.start)));setError('');return true;}catch(e){setError(e instanceof Error&&e.message?e.message:'That didn’t save. Please try again.');return false;}finally{setBusy(false);}};
 const submit=async()=>{const patch=Object.fromEntries(weeklyPrompts.filter(p=>draft[p.key]!==kept[p.key]).map(p=>[p.key,draft[p.key].trim()])) as Partial<WeeklyNote>;if(!await write(at,patch))return;setDrafts(d=>{const n={...d};delete n[at];return n;});setSaved(at);};
 const history=(reviews??[]).filter(r=>weeks.includes(r.start)&&!noteIsEmpty(weeklyNote(r.modules)));
 const step=(by:-1|1,label:string)=>{const off=by<0?i<=0:i>=weeks.length-1;return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={off} onPress={()=>setWeek(weeks[i+by])} style={{width:40,height:44,alignItems:'center',justifyContent:'center',opacity:off?.3:1}}><View style={by<0?{transform:[{rotate:'180deg'}]}:undefined}><Icon name="arrow" size={15} color={c.cardInk}/></View></Pressable>;};
 return <View style={{gap:12}}>
  <View style={{gap:10,padding:12,borderRadius:18,borderWidth:1,borderColor:c.border,overflow:'hidden'}}><LinearGradient colors={[mixColor(paint[0],.14,c.surfaceControl),mixColor(paint[1],.1,c.surfaceControl)]} start={{x:0,y:0}} end={{x:1,y:1}} style={{position:'absolute',top:0,right:0,bottom:0,left:0}}/>
   <View style={{flexDirection:'row',alignItems:'center'}}>{step(-1,'Week before')}<ChoiceMenu variant="tool" label="Week" value={at} options={weeks.map(w=>({id:w,label:w===weekStart(today)?`This week · ${range(w)}`:`Week of ${range(w)}`}))} onSelect={setWeek} style={{flex:1}}/>{step(1,'Week after')}</View>
   {weeklyPrompts.map(p=><View key={p.key} style={{gap:2}}><Text style={{fontFamily:fonts.editorialSemibold,fontSize:16.4,lineHeight:20,color:c.cardInk}}>{p.label}</Text><Text style={{fontFamily:fonts.ui,fontSize:12.5,lineHeight:16,color:c.cardMuted}}>{p.hint}</Text>
    <TextInput accessibilityLabel={p.label} multiline editable={!!reviews} maxLength={p.max} value={draft[p.key]} onChangeText={t=>{setSaved('');setDrafts(d=>({...d,[at]:{...(d[at]??kept),[p.key]:t}}));}} style={{minHeight:56,marginTop:4,paddingHorizontal:12,paddingVertical:10,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:mixColor(c.surface,.72),fontFamily:fonts.ui,fontSize:15,lineHeight:21,color:c.text,textAlignVertical:'top'}}/></View>)}
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10}}><MuseButton primary label={busy?'Saving…':noteIsEmpty(kept)?'Save entry':'Update entry'} disabled={busy||!changed||!reviews} onPress={()=>void submit()}/><Pressable accessibilityRole="link" hitSlop={8} onPress={()=>openEnvision(reflectionHref(at))} style={{flexShrink:1,minHeight:40,justifyContent:'center'}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:13,color:c.link}}>Open in Reflections</Text></Pressable></View>
   {saved===at&&!changed?<Text accessibilityLiveRegion="polite" style={{fontFamily:fonts.ui,fontSize:12.5,color:c.cardMuted}}>Saved, in Reflections too.</Text>:null}
  </View>
  {error?<View accessibilityRole="alert" style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8}}><Text style={{flexShrink:1,fontFamily:fonts.ui,fontSize:13,color:c.urgency}}>{error}</Text>{!reviews?<MuseButton height={34} label="Try again" onPress={()=>void load()}/>:null}</View>:null}
  {history.map(r=>{const n=weeklyNote(r.modules),more=moreInReview(r.modules);return <View key={r.start} style={{gap:6,padding:12,borderRadius:14,borderWidth:1,borderColor:r.start===at?c.selectedBorder:c.border,backgroundColor:c.surfaceControl}}>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Pressable accessibilityRole="button" accessibilityLabel={`Show ${range(r.start)} in the form`} hitSlop={8} onPress={()=>setWeek(r.start)}><Text style={{fontFamily:fonts.editorialSemibold,fontSize:16,lineHeight:20,color:c.cardInk}}>{range(r.start)}</Text></Pressable>{more>0?<Text accessibilityRole="link" onPress={()=>openEnvision(reflectionHref(r.start))} style={{fontFamily:fonts.uiMedium,fontSize:11.8,color:c.link}}>+{more} in Reflections</Text>:null}</View>
   {weeklyPrompts.map(p=><Pressable key={p.key} accessibilityRole="button" accessibilityLabel={`${p.label}, ${range(r.start)}: ${n[p.key]||'empty'}. Edit`} onPress={()=>setCell({week:r.start,key:p.key,text:n[p.key]})} style={({pressed})=>({gap:1,borderRadius:8,backgroundColor:pressed?c.washSecondary:'transparent'})}><Text style={{fontFamily:fonts.uiBold,fontSize:10.5,letterSpacing:.63,textTransform:'uppercase',color:c.cardMuted}}>{p.label}</Text><Text style={{fontFamily:fonts.ui,fontSize:14,lineHeight:19.6,color:n[p.key]?c.cardInk:c.cardMuted}}>{n[p.key]||'–'}</Text></Pressable>)}</View>;})}
  {reviews&&!history.length?<Text style={{fontFamily:fonts.ui,fontSize:13,lineHeight:19,color:c.cardMuted}}>Your year collects here, week by week, as you save entries.</Text>:null}
  <Sheet popover visible={!!cell} title={cell?`${weeklyPrompts.find(p=>p.key===cell.key)!.label} · ${range(cell.week)}`:''} onClose={()=>setCell(null)} doneDisabled={busy} onDone={async()=>{if(cell&&await write(cell.week,{[cell.key]:cell.text.trim()})){setDrafts(d=>{const n={...d};delete n[cell.week];return n;});setCell(null);}}}>{cell?<TextInput autoFocus multiline accessibilityLabel="Entry" value={cell.text} maxLength={weeklyPrompts.find(p=>p.key===cell.key)!.max} onChangeText={text=>setCell({...cell,text})} style={[fieldInput(c),{minHeight:96,paddingVertical:10,textAlignVertical:'top'}]}/>:null}</Sheet>
 </View>;
}
