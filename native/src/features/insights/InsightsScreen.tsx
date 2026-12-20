import React,{useEffect,useMemo,useState,useSyncExternalStore} from 'react';
import {Pressable,ScrollView,View} from 'react-native';
import Svg,{Circle} from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useLocalSearchParams} from 'expo-router';
import {dailyGlance,glanceRange,glanceTitle,shiftGlance,waterGlance,movementGlance,movementRate,movementByCategory,readingGlance,readingDuration,currentlyReading,yearByMonth,dayNote,type GlancePeriod} from '@/lib/insights/glance';
import {emotionalRecords} from '@/lib/data/daily-store';
import {emotionCatalog} from '@/lib/emotions';
import {summarizeSteps,formatSteps} from '@/lib/steps';
import {validDate} from '@/lib/dates';
import {Screen,Sheet} from '@native/components/Screen';
import {LinearGradient} from 'expo-linear-gradient';
import {Text} from '@native/components/Text';
import {EntryCarousel} from '@native/components/EntryCarousel';
import {ChoiceMenu,MuseButton,mixColor,GradientText} from '@native/components/MusePrimitives';
import {MuseSegmented} from '@native/components/MuseSegmented';
import {Segmented,Progress} from '@native/components/Controls';
import DateTimePicker from '@react-native-community/datetimepicker';
import {mantraWindow,selectMantra} from '@/lib/mantras';
import {ErrorState,Loading} from '@native/components/Feedback';
import {IconTile} from '@native/components/Icon';
import {DailyCard,CardHeading,cardMark} from '@native/features/today/DailyCard';
import {stores,useModule} from '@native/data/stores';
import {useToday,monthDay} from '@native/data/hooks';
import {useBooks,Cover} from '@native/features/books/shared';
import {skyTheme, useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {ReadingSection} from './ReadingSection';
import {BrightBody,DayStrip,EmotionBody,Empty,Hero,IntentionsBody,MonthBars,MonthCalendar,MonthIntentions,MovementBody,Note,PrioritiesBody,RatingBody,Ring,ThreeBody,WaterBody,YearFeelings,YearGlance,YearStats,plural} from './Glance';
import {useInsightExtras,useReadingPreference} from './useInsightExtras';

const glanceMarks:[RegExp,string,1|2|3|4|5|6|7|8][]=[[/overall day/i,'sun',4],[/how it felt|feeling/i,'heart',2],[/priorit/i,'target',1],[/water/i,'pulse',6],[/step/i,'map',3],[/movement/i,'bolt',3],[/day in three/i,'smile',8],[/bright days/i,'sparkle',4],[/intention/i,'quill',5],[/little moments/i,'keepsake',7],[/meal/i,'utensils',3],[/book/i,'openbook',5],[/month in color|month by month|year/i,'calendar',1]];
function InsightCard({title,icon,children,action,note}:{title:string;icon:string;children:React.ReactNode;action?:React.ReactNode;note?:React.ReactNode}){const {theme}=useTheme(),mark=glanceMarks.find(([r])=>r.test(title)),tone=mark?.[2]??1;return <DailyCard tone={tone}><View accessibilityLabel={title} style={{gap:14}}><View style={{flexDirection:'row',flexWrap:'wrap',gap:10,alignItems:'center',justifyContent:'space-between',paddingBottom:12,borderBottomWidth:1,borderColor:mixColor(theme.c.border,.7)}}><View style={{flexDirection:'row',alignItems:'center',gap:11}}><IconTile name={mark?.[1]??icon} size={32} tone={tone}/><Text style={{fontFamily:fonts.editorial,fontSize:19.52,lineHeight:24.4,letterSpacing:-.0976,color:theme.c.cardInk}}>{title}</Text></View>{action}</View>{children}{note?<Note>{note}</Note>:null}</View></DailyCard>;}

export function InsightsScreen(){
 const [picking,setPicking]=useState(false);
 const today=useToday(),query=useLocalSearchParams<{period?:string;date?:string}>(),[period,setPeriodState]=useState<GlancePeriod>(['week','month','year'].includes(query.period??'')?query.period as GlancePeriod:'week'),[anchor,setAnchor]=useState(validDate(query.date)?query.date:today),[inspect,setInspect]=useState<string|null>(null),{theme}=useTheme();
 const range=useMemo(()=>glanceRange(period,anchor),[period,anchor]),daily=stores.daily(),snapshot=useSyncExternalStore(daily.subscribe,daily.getSnapshot),[wellness]=useModule(stores.wellness),books=useBooks(),extras=useInsightExtras(range.start,range.end),readingPref=useReadingPreference();
 useEffect(()=>{if(query.period)return;let live=true;void AsyncStorage.getItem('muse.insights.period').then(p=>{if(live&&p&&['week','month','year'].includes(p))setPeriodState(p as GlancePeriod);});return()=>{live=false;};},[]);
 const setPeriod=(p:GlancePeriod)=>{setPeriodState(p);void AsyncStorage.setItem('muse.insights.period',p).catch(()=>{});};
 useEffect(()=>{void daily.loadRange(range.start,range.end);},[daily,range.start,range.end]);
 const checkIns=useMemo(()=>emotionalRecords(snapshot.days),[snapshot.days]),g=useMemo(()=>dailyGlance(snapshot.days,checkIns,emotionCatalog,range),[snapshot.days,checkIns,range]),water=waterGlance(wellness.state.water,range,wellness.state.waterSettings?.unit??'oz'),movement=movementGlance(wellness.state.activities,wellness.state.types,range),rate=movementRate(movement.sessions,range,today),byCategory=movementByCategory(wellness.state.activities,wellness.state.types,range),reading=books.records?readingGlance(books.records.books,books.records.sessions,range):null,nightstand=books.records?currentlyReading(books.records.books,books.records.sessions):[],months=period==='year'?yearByMonth(range,snapshot.days,checkIns,emotionCatalog,wellness.state.water,water[0]?.unit,wellness.state.activities):[],steps=extras.steps?summarizeSteps(extras.steps):null;
 const key=`${range.start}/${range.end}`,error=snapshot.rangeErrors[key],loaded=!!snapshot.ranges[key],colors={red:theme.c.moodRed,yellow:theme.c.moodYellow,blue:theme.c.moodBlue,green:theme.c.moodGreen},best=g.rating.best.slice(0,period==='week'?3:period==='month'?4:6);
 const openDay=(d:string)=>setInspect(d);
 const moments=<InsightCard title="Little moments" icon="sparkle" note={extras.memories?.length?`${plural(extras.memories.length,'memory','memories')} this ${period}. One a day, from Day Pulse.`:undefined}>{extras.error?<><Text variant="body" tone="urgency">{extras.error}</Text><MuseButton label="Retry moments" onPress={extras.retry}/></>:!extras.memories?<Empty>Loading…</Empty>:!extras.memories.length?<Empty emoji="✨">No little moments this {period} yet. Add one in Day Pulse on Daily Edit.</Empty>:<EntryCarousel items={extras.memories} label="Little moments" minWidth={220} itemKey={m=>m.id} describe={m=>monthDay(m.date)} render={m=><MomentCard memory={m} onOpen={()=>setInspect(m.date)}/>}/>}</InsightCard>;
 const rating=<InsightCard title="Overall Day" icon="mood" note={g.rating.days?`Average of ${plural(g.rating.days,'rated day')}; unrated days are left out.`:undefined}><RatingBody daily={g}/></InsightCard>;
 const priorities=<InsightCard title="Priorities" icon="favorite" note={g.priorities.unknown?`${plural(g.priorities.unknown,'priority','priorities')} with no recorded outcome aren’t counted as open or done.`:undefined}><PrioritiesBody summary={g.priorities}/></InsightCard>;
 const hydration=<InsightCard title="Water" icon="water" note={water[0]?`Average of ${plural(water[0].days,'logged day')}; days without a log are left out.${water.length>1?' Different units are kept apart.':''}`:undefined}><WaterBody water={water} loaded={wellness.loaded} error={!!wellness.error}/></InsightCard>;
 const stepsCard=extras.stepsError==='unavailable'?null:<InsightCard title="Steps" icon="movement">{extras.stepsError?<Empty>Steps couldn’t load.</Empty>:!steps?<Empty>Loading…</Empty>:steps.days?<><Hero value={formatSteps(steps.average??0)} unit="steps a day"/><Text variant="meta" tone="muted">Goal reached {steps.goalDays} of {steps.days} recorded days. Days without an entry are left out.</Text></>:<Empty emoji="👟">No steps recorded.</Empty>}</InsightCard>;
 const feelings=period==='year'?<InsightCard title="A year of feelings" icon="mood" note={months.some(m=>m.checkIns>0)?'Each column is a month; colors are feeling families from your check-ins.':undefined}><YearFeelings months={months}/></InsightCard>:<InsightCard title="How it felt" icon="mood" note={g.checkIns?`From ${plural(g.checkIns,'check-in')}; a feeling counts once per check-in.`:undefined}><EmotionBody daily={g}/></InsightCard>;
 const three=<InsightCard title={period==='year'?'The year in emoji':'Day in Three'} icon="sparkle" note={g.dayInThreeDays?`Most chosen across ${plural(g.dayInThreeDays,'day')}.`:undefined}><ThreeBody daily={g}/></InsightCard>;
 const bright=<InsightCard title="Bright days" icon="favorite" note={g.rating.best.length?'Your highest-rated days. Notes are your own Mood reflections.':undefined}><BrightBody daily={g} days={snapshot.days} checkIns={checkIns} onOpen={openDay}/></InsightCard>;
 const intentions=period==='month'?<InsightCard title="Intentions" icon="notes" note={`${g.intentions.length} of ${range.days.filter(d=>d<=today).length} days so far had an intention.`}><MonthIntentions days={range.days} intentions={g.intentions} today={today} onOpen={openDay}/></InsightCard>:<InsightCard title="Intentions" icon="notes"><IntentionsBody intentions={g.intentions} onOpen={openDay}/></InsightCard>;
 const moving=<InsightCard title="Movement" icon="movement" note={movement.sessions?`Recorded activity only; plans aren’t counted.${period!=='week'&&rate.perWeek!=null&&rate.weeks?` Per week = workouts ÷ ${rate.weeks} ${rate.weeks===1?'week':'weeks'} so far.`:''}`:undefined}><MovementBody movement={movement} loaded={wellness.loaded} error={!!wellness.error} perWeek={period==='month'?rate.perWeek:undefined} byCategory={period==='month'?byCategory:undefined}/></InsightCard>;
 const readingCard=<InsightCard title="Bookshelf" icon="book" action={<MuseSegmented compact label="Show reading progress as" value={readingPref.mode} options={[{id:'percent',label:'Percent'},{id:'pages',label:'Pages'},{id:'time',label:'Time'}]} onChange={mode=>void readingPref.save(mode)}/>}>{readingPref.error?<Text variant="meta" tone="urgency">{readingPref.error}</Text>:null}{reading?<>
  <ReadingSection period={period} reading={reading} nightstand={nightstand} mode={readingPref.mode}/>
 </>:<Text variant="body" tone="muted">Reading records are not available yet.</Text>}</InsightCard>;
 const monthlyBars=(title:string,icon:string,value:(m:typeof months[number])=>number|null,format:(m:typeof months[number],v:number)=>string,emoji:string,emptyText:string,tone:'warm'|'cool'|'pop',note?:string)=>{const any=months.some(m=>(value(m)??0)>0);return <InsightCard title={title} icon={icon} note={any?note:undefined}><MonthBars months={months} value={value} format={format} emoji={emoji} emptyText={emptyText} tone={tone}/></InsightCard>;};
 const inspection=inspect?dailyGlance(snapshot.days,checkIns,emotionCatalog,glanceRange('day',inspect)):null;
 return <Screen title="Insights" back subtitle={selectMantra('insights',mantraWindow(new Date()))} toolbar={<InsightsToolbar title={glanceTitle(range)} period={period} onPeriod={setPeriod} onPrev={()=>setAnchor(shiftGlance(period,anchor,-1))} onNext={()=>setAnchor(shiftGlance(period,anchor,1))} onToday={()=>setAnchor(today)} onPick={()=>setPicking(true)}/>}>
  <Sheet popover visible={picking} title="Choose a day" onClose={()=>setPicking(false)}><DateTimePicker accessibilityLabel="Day" value={new Date(`${anchor}T12:00:00`)} mode="date" display="inline" accentColor={theme.c.focus} themeVariant={theme.dark?'dark':'light'} onChange={(_,d)=>{if(d){setAnchor(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);setPicking(false);}}}/></Sheet>
  <Text style={{fontFamily:fonts.ui,fontSize:14.7,lineHeight:20,color:skyTheme(theme).c.muted}}>{(()=>{const future=range.start>today,partial=range.end>today&&!future,total=partial?range.days.filter(d=>d<=today).length:range.days.length;if(future)return 'This hasn’t happened yet. Come back when it has.';const recorded=partial?Math.min(total,g.recordedDays):g.recordedDays;if(!recorded)return `Nothing recorded this ${period} yet.`;return `${recorded} of ${total} days recorded${partial?' so far':''} this ${period}.`;})()}</Text>{error?<ErrorState message={error} onRetry={()=>void daily.loadRange(range.start,range.end,true)}/>:!loaded&&!Object.keys(snapshot.days).length?<Loading label="Gathering your days…"/>:null}
  {period==='week'?<><DayStrip range={range} days={snapshot.days} checkIns={checkIns} today={today} onOpen={openDay}/>{moments}{rating}{priorities}{hydration}{stepsCard}{feelings}{three}{bright}{intentions}{moving}{readingCard}</>:period==='month'?<><InsightCard title="The month in color" icon="calendar"><MonthCalendar range={range} days={snapshot.days} today={today} onOpen={openDay}/></InsightCard>{rating}{priorities}{feelings}{moving}{bright}{hydration}{three}{readingCard}{stepsCard}{moments}{intentions}</>:<><YearStats daily={g} booksFinished={reading?reading.completed.length:null} workouts={wellness.loaded?movement.sessions:null}/><InsightCard title="The year at a glance" icon="calendar"><YearGlance months={months} onOpen={m=>{setAnchor(`${m}-01`);setPeriod('month');}}/></InsightCard>{moments}{feelings}{three}{monthlyBars('Priorities done','favorite',m=>m.prioritiesDone||null,(m,v)=>`${v} of ${m.prioritiesPlanned} done`,'⭐','No priorities completed this year.','cool',`${g.priorities.completed} of ${g.priorities.planned} priorities done this year.`)}{monthlyBars('Movement','movement',m=>wellness.loaded?m.movement||null:null,(m,v)=>plural(v,'workout'),'🏃','No movement recorded this year.','pop',`${plural(movement.sessions,'workout')} across ${plural(movement.days,'active day')}.`)}{monthlyBars('Water','water',m=>wellness.loaded?m.water:null,(m,v)=>`${v} ${water[0]?.unit??''} a day · ${plural(m.waterDays,'logged day')}`,'💧','No water logged this year.','cool',water[0]?`Average per logged day, in ${water[0].unit}.${water.length>1?' Other units are kept apart.':''}`:undefined)}{readingCard}{bright}</>}
  {inspect&&inspection?<Sheet visible title={monthDay(inspect)} onClose={()=>setInspect(null)}><Text variant="label">{inspect}</Text><Ring value={inspection.rating.average} size={84} label="Overall Day"/><Text variant="body">Energy {inspection.energy.average??'—'} · Stress {inspection.stress.average??'—'}</Text><Text variant="body">{inspection.priorities.completed} of {inspection.priorities.planned} priorities completed</Text>{inspection.intentions.map(i=><Text key={i.date} variant="quote">{i.emoji??''} {i.text}</Text>)}{inspection.emotions.map(e=><Text key={e.id} variant="body">{e.emoji??''} {e.name}</Text>)}{dayNote(checkIns,inspect)?<Text variant="body">{dayNote(checkIns,inspect)}</Text>:null}{extras.memories?.filter(m=>m.date===inspect).map(m=><Text key={m.id} variant="body">{m.emoji??''} {m.body}</Text>)}</Sheet>:null}
 </Screen>;
}

/**
 * InsightsGlance's toolbar (Glance.css, PeriodTitle.css): the period's range in the italic display face — tap it to
 * choose a day — then the Week / Month / Year segmented control and ‹ Today ›, which wrap under it when they don't fit.
 */
function InsightsToolbar({title,period,onPeriod,onPrev,onNext,onToday,onPick}:{title:string;period:GlancePeriod;onPeriod:(p:GlancePeriod)=>void;onPrev:()=>void;onNext:()=>void;onToday:()=>void;onPick:()=>void}){
 const {theme}=useTheme(),c=theme.c;
 const navButton=(label:string,onPress:()=>void,a11y?:string,grow?:boolean)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={a11y} onPress={onPress} style={({pressed})=>({...(grow?{flex:1}:null),minHeight:38,paddingVertical:8,paddingHorizontal:grow?6:10,borderRadius:10,borderWidth:1,borderColor:c.border,backgroundColor:pressed?c.washSecondary:c.surfaceControl,alignItems:'center',justifyContent:'center'})}><Text style={{fontFamily:fonts.uiMedium,fontSize:12.8,lineHeight:15.36,color:c.cardInk}}>{label}</Text></Pressable>;
 return <View style={{gap:12,marginBottom:4}}>
  <Pressable accessibilityRole="button" accessibilityLabel={`${title}. Choose a day`} onPress={onPick} style={{alignSelf:'flex-start',borderRadius:8}}><Text style={{fontFamily:fonts.editorialItalic,fontSize:22.4,lineHeight:33.6,color:theme.id==='astral'?skyTheme(theme).c.text:c.cardInk}}>{title}</Text></Pressable>
  <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
   <View accessibilityRole="tablist" accessibilityLabel="Period" style={{flexDirection:'row',gap:3,padding:3,borderRadius:999,borderWidth:1,borderColor:c.border,backgroundColor:c.surface}}>
    {([['week','Week'],['month','Month'],['year','Year']] as const).map(([id,label])=>{const on=period===id,text=<Text style={{fontFamily:on?fonts.uiSemibold:fonts.uiMedium,fontSize:13.12,lineHeight:15.74,color:on?c.selectedText:c.cardMuted}}>{label}</Text>;
     return <Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:on}} onPress={()=>onPeriod(id)} style={{minHeight:36}}>
      {on?<LinearGradient colors={[mixColor(c.edge1,.22),mixColor(c.edge2,.24),mixColor(c.edge3,.2)]} locations={[0,.55,1]} start={{x:.05,y:.29}} end={{x:.95,y:.71}} style={{minHeight:36,paddingVertical:6,paddingHorizontal:14,borderRadius:999,borderWidth:1,borderColor:c.selectedBorder,alignItems:'center',justifyContent:'center'}}>{text}</LinearGradient>
       :<View style={{minHeight:36,paddingVertical:6,paddingHorizontal:14,borderRadius:999,borderWidth:1,borderColor:'transparent',alignItems:'center',justifyContent:'center'}}>{text}</View>}
     </Pressable>;})}
   </View>
   {/* Her call (Dec 9): ‹ Today › takes the rest of the row */}
   <View style={{flex:1,minWidth:0,flexDirection:'row',gap:5}}>{navButton('‹',onPrev,`Previous ${period}`)}{navButton('Today',onToday,undefined,true)}{navButton('›',onNext,`Next ${period}`)}</View>
  </View>
 </View>;
}

/** GlanceSections.tsx MomentCard + GlanceGlow.css .muse-moment-card: a 6px gradient stripe, the day in small caps,
 * the emoji, the memory in italic serif clamped to four lines with Read all. */
function MomentCard({memory:m,onOpen}:{memory:{id:string;date:string;body:string;emoji?:string|null};onOpen:()=>void}){
  const {theme}=useTheme(),c=theme.c,[open,setOpen]=useState(false),long=m.body.length>140;
  const day=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(`${m.date}T12:00:00Z`)),wd=new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:'UTC'}).format(new Date(`${m.date}T12:00:00Z`));
  return <View style={{flex:1,flexDirection:'row',gap:12,padding:12,borderRadius:16,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceSubtle}}>
    <LinearGradient colors={[c.primary,c.pop??c.secondary]} style={{width:6,borderRadius:999}}/>
    <View style={{flex:1,minWidth:0,gap:4}}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${day}`} onPress={onOpen}><Text style={{fontFamily:fonts.uiBold,fontSize:11.5,letterSpacing:0.92,textTransform:'uppercase',color:c.muted}}>{day} · {wd}</Text></Pressable>
      {m.emoji?<Text style={{fontSize:19.2,lineHeight:22}}>{m.emoji}</Text>:null}
      <Text numberOfLines={open?undefined:4} style={{fontFamily:fonts.editorialItalic,fontSize:15.7,lineHeight:22,color:c.text}}>{m.body}</Text>
      {long?<Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>setOpen(!open)}><Text style={{fontFamily:fonts.uiSemibold,fontSize:12.2,color:c.primary,textDecorationLine:'underline'}}>{open?'Show less':'Read all'}</Text></Pressable>:null}
    </View>
  </View>;
}
