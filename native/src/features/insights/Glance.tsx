/**
 * Insights glance pieces, ported from components/insights/glance (GlanceSections.tsx, Glance.css, GlanceGlow.css) at
 * Production's phone widths. Values and calculations come from lib/insights/glance unchanged; this file only draws them.
 * Big numbers use the editorial face with the theme gradient; bars carry the cool gradient (accent-pop at the base,
 * accent-primary at the top); every chart sits in a framed plot area and has a visible key, since touch has no hover.
 */
import { CardSky } from '@native/components/CardSky';
import React from 'react';
import {Pressable,View,type ViewStyle} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import Svg,{Circle,Defs,LinearGradient as SvgGradient,Stop} from 'react-native-svg';
import {router} from 'expo-router';
import type {DayData} from '@/lib/data/daily';
import type {EmotionalCheckIn} from '@/lib/mood';
import {recordedFeelings} from '@/lib/feelings';
import {emotionCatalog} from '@/lib/emotions';
import {moodQuadrants,type EmotionQuadrant} from '@/lib/models';
import {dayNote,type DailyGlance,type GlanceRange,type MonthSummary,type MovementCategory} from '@/lib/insights/glance';
import {Text} from '@native/components/Text';
import {GradientText,mixColor,rem} from '@native/components/MusePrimitives';
import {EntryCarousel} from '@native/components/EntryCarousel';
import {Icon} from '@native/components/Icon';
import {SkyColors, useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';

export const families:EmotionQuadrant[]=['yellow','green','blue','red'];
export const familyWords=(q:EmotionQuadrant)=>`${moodQuadrants[q].energy==='high'?'High':'Low'} energy · ${moodQuadrants[q].pleasantness}`;
export const plural=(n:number,one:string,many=`${one}s`)=>`${n} ${n===1?one:many}`;
const fmt=(d:string,o:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat('en-US',{...o,timeZone:'UTC'}).format(new Date(`${d}T12:00:00Z`));
export const longDay=(d:string)=>fmt(d,{weekday:'long',month:'long',day:'numeric'});
const shortDay=(d:string)=>fmt(d,{month:'short',day:'numeric'});
const monthShort=(m:string)=>fmt(`${m}-15`,{month:'short'});
const monthLong=(m:string)=>fmt(`${m}-15`,{month:'long'});
const familyOf=(records:EmotionalCheckIn[])=>[...new Set(records.flatMap(r=>recordedFeelings(r,emotionCatalog).map(e=>e.quadrant)))] as EmotionQuadrant[];

export function useGlanceColors(){
 const {theme}=useTheme(),c=theme.c;
 return {c,theme,quad:{red:c.moodRed,yellow:c.moodYellow,blue:c.moodBlue,green:c.moodGreen} as Record<EmotionQuadrant,string>,
  /** --glance-grad: accent-primary → accent-pop (135deg) */ grad:[c.primary,c.pop] as [string,string],
  /** --glance-grad-cool: linear-gradient(0deg, pop, primary) — pop at the base */ cool:[c.primary,c.pop] as [string,string],
  track:mixColor(c.border,0.6),plot:{padding:12,borderRadius:16,backgroundColor:c.surfaceSubtle,borderWidth:1,borderColor:mixColor(c.border,0.7)} as ViewStyle};
}

/** A vertical bar: rounded track, gradient fill from the base; a fill is never shorter than its width (round cap). */
export function VBar({value,height,width,colors,missing}:{value:number;height:number;width:number;colors?:[string,string];missing?:boolean}){
 const g=useGlanceColors(),fill=Math.min(height,Math.max(width,value*height));
 if(missing)return <View style={{width,height,borderRadius:width/2,borderWidth:1,borderStyle:'dashed',borderColor:g.c.border}}/>;
 return <View style={{width,height,borderRadius:width/2,backgroundColor:g.track,justifyContent:'flex-end',overflow:'hidden'}}><LinearGradient colors={colors??g.cool} start={{x:0,y:0}} end={{x:0,y:1}} style={{height:fill,borderRadius:width/2}}/></View>;
}

/** .muse-glance-hero: the editorial number in the theme gradient, its unit beside it. */
export function Hero({value,unit,size=rem(2.6)}:{value:string;unit?:string;size?:number}){
 const g=useGlanceColors();
 return <View style={{flexDirection:'row',alignItems:'flex-end',gap:6}}><GradientText colors={g.grad} angle={135} fontFamily={fonts.editorialStat} fontSize={size} letterSpacing={-size*0.03} height={size*1.35}>{value}</GradientText>{unit?<Text style={{fontFamily:fonts.ui,fontSize:rem(0.92),lineHeight:rem(0.92)*1.4,color:g.c.muted,marginBottom:size*0.08}}>{unit}</Text>:null}</View>;
}

/** .muse-glance-ring: a gradient arc on a soft track around the editorial number and "/10". */
export function Ring({value,max=10,size=84,label}:{value:number|null;max?:number;size?:number;label:string}){
 const g=useGlanceColors(),id=React.useId().replace(/:/g,''),r=size/2-3,circ=2*Math.PI*r,part=value===null?0:Math.min(1,Math.max(0,value/max)),num=size*0.34;
 return <View accessibilityRole="image" accessibilityLabel={label} style={{width:size,height:size,alignItems:'center',justifyContent:'center'}}>
  <Svg width={size} height={size} style={{position:'absolute'}}><Defs><SvgGradient id={id} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={g.c.primary}/><Stop offset="1" stopColor={g.c.pop}/></SvgGradient></Defs>
   <Circle cx={size/2} cy={size/2} r={r} stroke={value===null?g.c.border:mixColor(g.c.border,0.7)} strokeWidth={6} fill="none" strokeDasharray={value===null?'3 3':undefined}/>
   {part>0?<Circle cx={size/2} cy={size/2} r={r} stroke={`url(#${id})`} strokeWidth={6} fill="none" strokeDasharray={`${part*circ} ${circ}`} rotation={-90} origin={`${size/2},${size/2}`}/>:null}
   <Circle cx={size/2} cy={size/2} r={size/2-6} fill={g.c.surfaceRaised}/>
  </Svg>
  <View style={{alignItems:'center'}}><Text style={{fontFamily:fonts.editorialStat,fontSize:num,lineHeight:num*1.18,letterSpacing:-num*0.03,color:g.c.text}}>{value===null?'—':Number.isInteger(value)?String(value):value.toFixed(1)}</Text><Text style={{fontFamily:fonts.ui,fontSize:rem(0.66),lineHeight:rem(0.66)*1.3,color:g.c.muted}}>/{max}</Text></View>
 </View>;
}

export function Empty({emoji='✧',children}:{emoji?:string;children:React.ReactNode}){
 const {c}=useGlanceColors();
 return <View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:10,paddingVertical:12,paddingHorizontal:14,borderRadius:16,borderWidth:1,borderStyle:'dashed',borderColor:c.border}}><Text style={{fontSize:rem(1.3),lineHeight:rem(1.3)*1.3}}>{emoji}</Text><Text style={{flex:1,fontFamily:fonts.ui,fontSize:rem(0.9),lineHeight:rem(0.9)*1.4,color:c.muted}}>{children}</Text></View>;
}
export function Note({children}:{children:React.ReactNode}){const {c}=useGlanceColors();return <Text style={{fontFamily:fonts.ui,fontSize:rem(0.76),lineHeight:rem(0.76)*1.45,color:c.muted}}>{children}</Text>;}
/** "How to read this": always visible, so touch works too. */
export function Key({items}:{items:{swatch:React.ReactNode;label:string}[]}){
 const {c}=useGlanceColors();
 return <View accessibilityLabel="How to read this" style={{flexDirection:'row',flexWrap:'wrap',columnGap:14,rowGap:6}}>{items.map(x=><View key={x.label} style={{flexDirection:'row',alignItems:'center',gap:6}}>{typeof x.swatch==='string'?<Text style={{fontSize:rem(0.8),lineHeight:rem(0.8)*1.35}}>{x.swatch}</Text>:x.swatch}<Text style={{fontFamily:fonts.ui,fontSize:rem(0.76),lineHeight:rem(0.76)*1.35,color:c.muted}}>{x.label}</Text></View>)}</View>;
}
export function KeyBar(){const g=useGlanceColors();return <LinearGradient colors={g.cool} start={{x:0,y:0}} end={{x:0,y:1}} style={{width:6,height:16,borderRadius:3}}/>;}
export function KeyNum({children}:{children:string}){const {c}=useGlanceColors();return <Text style={{fontFamily:fonts.uiBold,fontSize:rem(0.74),lineHeight:rem(0.74)*1.3,color:c.text}}>{children}</Text>;}
export function KeyDot({q}:{q:EmotionQuadrant}){const g=useGlanceColors();return <View style={{width:8,height:8,borderRadius:4,backgroundColor:g.quad[q]}}/>;}
const keyDots=<View style={{flexDirection:'row',gap:2}}>{families.map(f=><KeyDot key={f} q={f}/>)}</View>;

/** .muse-glance-meter: a gradient fill on an 8px track. */
export function Meter({value,max,label}:{value:number;max:number;label:string}){
 const g=useGlanceColors();
 return <View accessibilityRole="image" accessibilityLabel={label} style={{height:8,borderRadius:4,backgroundColor:mixColor(g.c.border,0.7),overflow:'hidden'}}><LinearGradient colors={g.grad} start={{x:0,y:0}} end={{x:1,y:0}} style={{width:`${max?Math.min(100,value/max*100):0}%`,height:8,borderRadius:4}}/></View>;
}
export function Chips({items}:{items:{key:string;text:string;count?:string}[]}){
 const {c}=useGlanceColors();
 return <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{items.map(x=><View key={x.key} style={{flexDirection:'row',alignItems:'center',gap:5,paddingVertical:4,paddingHorizontal:11,borderRadius:999,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceSubtle}}><Text style={{fontFamily:fonts.ui,fontSize:rem(0.8),lineHeight:rem(0.8)*1.4,color:c.text}}>{x.text}</Text>{x.count?<Text style={{fontFamily:fonts.uiSemibold,fontSize:rem(0.74),color:c.muted}}>{x.count}</Text>:null}</View>)}</View>;
}
/** .muse-glance-pair / .muse-glance-statrow tile: small uppercase label, editorial value. */
export function Stat({label,value,detail,style}:{label:string;value:string;detail?:string;style?:ViewStyle}){
 const {c}=useGlanceColors();
 return <View style={[{paddingVertical:7,paddingHorizontal:10,borderRadius:14,backgroundColor:c.surfaceSubtle,borderWidth:1,borderColor:mixColor(c.border,0.8)},style]}><Text style={{fontFamily:fonts.uiSemibold,fontSize:rem(0.66),lineHeight:rem(0.66)*1.4,letterSpacing:rem(0.66)*0.06,textTransform:'uppercase',color:c.muted}}>{label}</Text><Text style={{marginTop:2,fontFamily:fonts.editorialStat,fontSize:rem(1.3),lineHeight:rem(1.3)*1.2,letterSpacing:-rem(1.3)*0.02,color:c.text}}>{value}{detail?<Text style={{fontFamily:fonts.ui,fontSize:rem(0.74),color:c.muted,letterSpacing:0}}>{detail}</Text>:null}</Text></View>;
}

// ---------- Headline tiles ----------
export function RatingBody({daily}:{daily:DailyGlance}){
 const {rating,energy,stress}=daily;
 if(rating.average===null)return <Empty emoji="🌙">No days rated yet.</Empty>;
 return <View style={{flexDirection:'row',alignItems:'center',gap:12}}><Ring value={rating.average} size={84} label={`Average Overall Day ${rating.average.toFixed(1)} of 10`}/><View style={{flex:1,gap:8}}>
  <Stat label="⚡ Energy" value={energy.average===null?'—':energy.average.toFixed(1)} detail={energy.days?` · ${plural(energy.days,'day')}`:''}/>
  <Stat label="🌀 Stress" value={stress.average===null?'—':stress.average.toFixed(1)} detail={stress.days?` · ${plural(stress.days,'day')}`:''}/>
 </View></View>;
}
export function PrioritiesBody({summary}:{summary:DailyGlance['priorities']}){
 if(!summary.planned)return <Empty emoji="⭐">No priorities set.</Empty>;
 return <View style={{gap:12}}><Hero value={String(summary.completed)} unit={`of ${summary.planned} done`}/><Meter value={summary.completed} max={summary.planned} label={`${summary.completed} of ${summary.planned} priorities completed`}/>
  <Chips items={[summary.open>0?{key:'open',text:`• ${summary.open} still open`}:null,summary.linked>0?{key:'linked',text:`🔗 ${summary.linked} linked to tasks`}:null,summary.standalone>0?{key:'alone',text:`✦ ${summary.standalone} standalone`}:null].filter(Boolean) as {key:string;text:string}[]}/></View>;
}
export function WaterBody({water,loaded,error}:{water:{unit:string;average:number;days:number;goalMet:number;goalDays:number}[];loaded:boolean;error?:boolean}){
 const g=useGlanceColors();
 if(error)return <Empty emoji="💧">Water history couldn’t load.</Empty>;
 if(!loaded)return <Empty>Loading…</Empty>;
 if(!water.length)return <Empty emoji="💧">No water logged.</Empty>;
 return <View style={{gap:12}}>{water.map(w=><View key={w.unit} style={{gap:8}}><Hero value={String(w.average)} unit={`${w.unit} a day`}/>{w.goalDays>0?<><View accessibilityRole="image" accessibilityLabel={`Goal met on ${w.goalMet} of ${w.goalDays} days with a goal`} style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>{Array.from({length:Math.min(w.goalDays,31)},(_,i)=>i<w.goalMet?<LinearGradient key={i} colors={g.cool} start={{x:0,y:0}} end={{x:0,y:1}} style={{width:12,height:16,borderTopLeftRadius:6,borderTopRightRadius:6,borderBottomLeftRadius:6,borderBottomRightRadius:6}}/>:<View key={i} style={{width:12,height:16,borderRadius:6,backgroundColor:mixColor(g.c.border,0.7)}}/>)}</View><Note>💧 Goal met {w.goalMet} of {plural(w.goalDays,'day')} with a goal</Note></>:null}</View>)}</View>;
}

// ---------- Week ----------
/** Week: seven tiny Dayprints (phone rows: day, Day in Three, a 64px bar, the rating, feeling dots). */
export function DayStrip({range,days,checkIns,today,onOpen}:{range:GlanceRange;days:Record<string,DayData|undefined>;checkIns:EmotionalCheckIn[];today:string;onOpen:(d:string)=>void}){
 const g=useGlanceColors(),c=g.c,{lift}=useTheme().theme;
 return <View accessibilityLabel="Your week, day by day" style={{gap:10}}>
  <View style={{flexDirection:'row',gap:4}}>{range.days.map(d=>{const r=days[d]?.record,rating=r?.overall_day??null,three=r?.day_in_three??[],fams=familyOf(checkIns.filter(x=>x.date===d)),future=!!today&&d>today,empty=!r&&!checkIns.some(x=>x.date===d),isToday=d===today;
   return <Pressable key={d} accessibilityRole="button" accessibilityLabel={future?`${longDay(d)}, not yet`:`${longDay(d)}: ${rating===null?'not rated':`Overall Day ${rating} of 10`}${three.length?`, Day in Three ${three.join(' ')}`:''}${fams.length?`, feelings ${fams.map(familyWords).join('; ')}`:''}. Open the day`} onPress={()=>onOpen(d)}
    style={{flex:1,minWidth:0,alignItems:'center',gap:5,paddingTop:8,paddingBottom:8,...lift,borderRadius:14,borderWidth:isToday?1.5:1,borderStyle:empty&&!future&&!isToday?'dashed':'solid',borderColor:isToday?c.selectedBorder:c.border,backgroundColor:c.surface,opacity:future?0.45:1,overflow:'hidden'}}>
    {!empty||future?<LinearGradient pointerEvents="none" colors={[mixColor(c.chart1,0.08),mixColor(c.chart1,0)]} locations={[0,0.55]} style={{position:'absolute',left:0,right:0,top:0,bottom:0}}/>:null}
    <View style={{alignItems:'center'}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:rem(0.7),lineHeight:rem(0.7)*1.3,letterSpacing:rem(0.7)*0.1,textTransform:'uppercase',color:c.muted}}>{fmt(d,{weekday:'short'})}</Text><Text style={{fontFamily:fonts.editorialStat,fontSize:rem(1.45),lineHeight:rem(1.45)*1.15,color:c.text}}>{Number(d.slice(8))}</Text></View>
    <View style={{height:rem(1.2),flexDirection:'row',alignItems:'center',justifyContent:'center',maxWidth:'100%',overflow:'hidden'}}>{three.length?three.map((e,i)=><Text key={i} style={{fontSize:rem(0.68),lineHeight:rem(1.2)}}>{e}</Text>):<Text style={{color:c.muted,lineHeight:rem(1.2)}}>·</Text>}</View>
    <VBar value={rating===null?0:rating/10} height={64} width={12} missing={rating===null}/>
    <Text style={{fontFamily:fonts.editorialStat,fontSize:rem(1.05),lineHeight:rem(1.05)*1.25,color:rating===null?c.muted:c.text}}>{rating===null?'—':String(rating)}</Text>
    <View style={{height:8,flexDirection:'row',gap:3,justifyContent:'center'}}>{fams.map(f=><KeyDot key={f} q={f}/>)}</View>
   </Pressable>;})}</View>
  <SkyColors><Key items={[{swatch:'😊',label:'Day in Three'},{swatch:<KeyBar/>,label:'Overall Day (1–10)'},{swatch:<KeyNum>8/10</KeyNum>,label:'the rating itself'},{swatch:keyDots,label:'feelings from check-ins'}]}/></SkyColors>
 </View>;
}

// ---------- Month ----------
/** Month: a compact calendar that glows by Overall Day; unrated days are outlined, never shaded as zero. */
export function MonthCalendar({range,days,today,onOpen}:{range:GlanceRange;days:Record<string,DayData|undefined>;today:string;onOpen:(d:string)=>void}){
 const g=useGlanceColors(),c=g.c,lead=(new Date(`${range.start}T12:00:00Z`).getUTCDay()+6)%7,cells:(string|null)[]=[...Array(lead).fill(null),...range.days];while(cells.length%7)cells.push(null);
 const shade=(v:number)=>mixColor(c.primary,v*0.75,c.surfaceSubtle);
 return <View style={{gap:12}}><View style={[g.plot,{gap:5}]}>
  <View style={{flexDirection:'row',gap:5}}>{['M','T','W','T','F','S','S'].map((w,i)=><Text key={i} style={{flex:1,textAlign:'center',fontFamily:fonts.uiBold,fontSize:rem(0.68),letterSpacing:rem(0.68)*0.08,color:c.muted}}>{w}</Text>)}</View>
  {Array.from({length:cells.length/7},(_,row)=><View key={row} style={{flexDirection:'row',gap:5}}>{cells.slice(row*7,row*7+7).map((d,i)=>{if(!d)return <View key={i} style={{flex:1}}/>;const r=days[d]?.record,rating=r?.overall_day??null,emoji=r?.day_in_three?.[0],future=!!today&&d>today,isToday=d===today;
   return <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${longDay(d)}: ${rating===null?'not rated':`Overall Day ${rating} of 10`}${r?.day_in_three?.length?`, ${r.day_in_three.join(' ')}`:''}. Open the day`} onPress={()=>onOpen(d)}
    style={{flex:1,minWidth:0,height:40,paddingVertical:4,paddingHorizontal:5,borderRadius:12,borderWidth:isToday?1.5:1,borderStyle:rating===null&&!isToday?'dashed':'solid',borderColor:isToday?c.selectedBorder:rating===null?c.border:'transparent',backgroundColor:rating===null?'transparent':shade(rating/10),opacity:future?0.4:1}}>
    <Text style={{fontFamily:fonts.uiSemibold,fontSize:rem(0.76),lineHeight:rem(0.76)*1.2,color:rating!==null&&rating>=7?c.onAccent:c.text}}>{Number(d.slice(8))}</Text>{emoji?<Text style={{position:'absolute',right:3,bottom:1,fontSize:rem(0.8),lineHeight:rem(0.8)*1.3}}>{emoji}</Text>:null}
   </Pressable>;})}</View>)}
 </View><Key items={[{swatch:<View style={{flexDirection:'row',gap:2}}>{[3,6,10].map(v=><View key={v} style={{width:14,height:10,borderRadius:3,backgroundColor:shade(v/10)}}/>)}</View>,label:'brighter = higher Overall Day'},{swatch:<View style={{width:14,height:10,borderRadius:3,borderWidth:1,borderStyle:'dashed',borderColor:c.border}}/>,label:'not rated'},{swatch:'☕',label:'first Day in Three emoji'}]}/></View>;
}

/** #104 §12 Month intentions: chronological thin rows; empty days stay quiet, future days fade. */
export function MonthIntentions({days,intentions,today,onOpen}:{days:string[];intentions:DailyGlance['intentions'];today:string;onOpen:(d:string)=>void}){
 const {c}=useGlanceColors(),byDate=new Map(intentions.map(x=>[x.date,x]));
 return <View>{days.map(d=>{const x=byDate.get(d),future=d>today;return <View key={d} style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:30,paddingHorizontal:4,opacity:future?0.45:1}}>
  <Pressable accessibilityRole="button" accessibilityLabel={`Open ${longDay(d)}`} disabled={future} onPress={()=>onOpen(d)} style={{width:52,flexDirection:'row',alignItems:'baseline',gap:4,paddingVertical:2,paddingHorizontal:4,borderRadius:8,borderWidth:d===today?1.5:0,borderColor:c.primary}}><Text style={{fontFamily:fonts.uiBold,fontSize:rem(0.95),color:c.text}}>{Number(d.slice(8))}</Text><Text style={{fontFamily:fonts.uiSemibold,fontSize:rem(0.66),letterSpacing:rem(0.66)*0.04,textTransform:'uppercase',color:mixColor(c.secondary,0.7,c.text)}}>{fmt(d,{weekday:'short'})}</Text></Pressable>
  <Text numberOfLines={1} style={{flex:1,fontFamily:fonts.ui,fontSize:rem(0.86),color:x?c.text:c.muted,opacity:x?1:0.6}}>{x?`${x.emoji??'✦'} ${x.text||'—'}`:future?'':'—'}</Text>
 </View>;})}</View>;
}

// ---------- Year ----------
/** Year stat strip: the year in five honest numbers, as jewel tiles (two across on a phone; the fifth spans the row). */
export function YearStats({daily,booksFinished,workouts}:{daily:DailyGlance;booksFinished:number|null;workouts:number|null}){
 const {theme}=useTheme();
 const g=useGlanceColors(),c=g.c,tones=[c.chart1,c.chart2,c.chart4,c.chart3,c.chart5];
 const stats=[{emoji:'📔',value:String(daily.recordedDays),label:'days recorded'},{emoji:'✨',value:daily.rating.average===null?'—':daily.rating.average.toFixed(1),label:daily.rating.days?`avg Overall Day · ${plural(daily.rating.days,'day')}`:'avg Overall Day'},{emoji:'💭',value:String(daily.checkIns),label:'mood check-ins'},{emoji:'🏃',value:workouts===null?'—':String(workouts),label:'workouts'},{emoji:'📚',value:booksFinished===null?'—':String(booksFinished),label:'books finished'}];
 return <View accessibilityLabel="The year in numbers" style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>{stats.map((s,i)=><View key={s.label} style={{flexBasis:i===4?'100%':'45%',flexGrow:1,flexDirection:'row',alignItems:'center',gap:12,paddingVertical:14,paddingHorizontal:14,...theme.lift, borderRadius:20,borderWidth:1,borderColor:c.border,backgroundColor:c.surface,overflow:'hidden'}}><CardSky />
  <LinearGradient pointerEvents="none" colors={[mixColor(tones[i]!,0.12),mixColor(tones[i]!,0)]} start={{x:0,y:0}} end={{x:0.6,y:0.6}} style={{position:'absolute',left:0,right:0,top:0,bottom:0}}/>
  <View style={{width:42,height:42,borderRadius:21,alignItems:'center',justifyContent:'center',backgroundColor:mixColor(c.chart1,0.18,c.surfaceSubtle),borderWidth:1,borderColor:mixColor(c.chart1,0.35)}}><Text style={{fontSize:rem(1.3),lineHeight:rem(1.3)*1.25}}>{s.emoji}</Text></View>
  <View style={{flex:1,minWidth:0}}><GradientText colors={g.grad} angle={135} fontFamily={fonts.editorialStat} fontSize={rem(2)} letterSpacing={-rem(2)*0.03} height={rem(2)*1.35} fullWidth>{s.value}</GradientText><Text style={{fontFamily:fonts.ui,fontSize:rem(0.76),lineHeight:rem(0.76)*1.35,color:c.muted}}>{s.label}</Text></View>
 </View>)}</View>;
}

/**
 * The year at a glance (Stephanie's native layout, Dec 8): one row of twelve months. Each month shows its most chosen
 * Day in Three emoji, a gradient bar of its average Overall Day, the average itself, its initial and how many days were
 * rated — the same three facts and key as Production's "Your year, month by month".
 */
export function YearGlance({months,onOpen}:{months:MonthSummary[];onOpen:(month:string)=>void}){
 const g=useGlanceColors(),c=g.c;
 if(months.every(m=>m.rating===null))return <Empty emoji="🗓️">No days rated this year yet. Each month fills in here as you rate your days.</Empty>;
 return <View style={{gap:12}}><View style={[g.plot,{flexDirection:'row',gap:3,paddingHorizontal:6}]}>{months.map(m=>{const v=m.rating,text=v===null?'No days rated':`Average Overall Day ${v.toFixed(1)}/10 · ${plural(m.ratedDays,'rated day')}`;
  return <Pressable key={m.month} accessibilityRole="button" accessibilityLabel={`${monthLong(m.month)}: ${text}${m.topEmoji?`, most chosen Day in Three ${m.topEmoji}`:''}. Open the month`} onPress={()=>onOpen(m.month)} style={{flex:1,minWidth:0,alignItems:'center',gap:4}}>
   <Text style={{height:rem(1.15),fontSize:rem(0.82),lineHeight:rem(1.15)}}>{m.topEmoji??''}</Text>
   <VBar value={v===null?0:v/10} height={80} width={10} missing={v===null}/>
   <Text style={{fontFamily:fonts.editorialStat,fontSize:rem(0.72),lineHeight:rem(0.72)*1.3,color:v===null?c.muted:c.text}}>{v===null?'·':v.toFixed(1)}</Text>
   <Text style={{fontFamily:fonts.uiBold,fontSize:rem(0.62),lineHeight:rem(0.62)*1.3,color:c.muted}}>{monthShort(m.month).slice(0,1)}</Text>
   <Text style={{fontFamily:fonts.uiMedium,fontSize:rem(0.56),lineHeight:rem(0.56)*1.4,color:c.muted}}>{m.ratedDays?`${m.ratedDays}d`:' '}</Text>
  </Pressable>;})}</View>
  <Key items={[{swatch:<KeyBar/>,label:'average Overall Day of rated days'},{swatch:<KeyNum>12d</KeyNum>,label:'days rated that month'},{swatch:'☕',label:'most-chosen Day in Three'}]}/></View>;
}

/** A 12-column bar chart for one yearly measure; months with nothing are a dot, never a zero bar. */
export function MonthBars({months,value,format,emptyText,emoji,tone='cool',height=84}:{months:MonthSummary[];value:(m:MonthSummary)=>number|null;format:(m:MonthSummary,v:number)=>string;emptyText:string;emoji:string;tone?:'warm'|'cool'|'pop';height?:number}){
 const g=useGlanceColors(),c=g.c,values=months.map(value),max=Math.max(0,...values.map(v=>v??0)),base=tone==='pop'?c.secondary:tone==='warm'?c.pop:c.primary;
 if(max<=0)return <Empty emoji={emoji}>{emptyText}</Empty>;
 return <View style={[g.plot,{flexDirection:'row',gap:5}]}>{months.map((m,i)=>{const v=values[i],has=v!==null&&v!==undefined&&v>0;
  return <View key={m.month} accessible accessibilityLabel={`${monthLong(m.month)}: ${has?format(m,v!):'nothing recorded'}`} style={{flex:1,minWidth:0,alignItems:'center',gap:4}}>
   <View style={{height,justifyContent:'flex-end'}}>{has?<VBar value={v!/max} height={height} width={12} colors={[c.pop,base]}/>:<View style={{width:6,height:6,borderRadius:3,marginBottom:2,backgroundColor:c.border}}/>}</View>
   <Text style={{fontFamily:fonts.uiBold,fontSize:rem(0.66),lineHeight:rem(0.66)*1.3,color:c.muted}}>{monthShort(m.month).slice(0,1)}</Text>
  </View>;})}</View>;
}

/** Production GlanceSections.YearFeelings (.muse-glance-feelcols): each month's feeling families as a 16px stacked column, 84px tall. */
export function YearFeelings({months}:{months:MonthSummary[]}){
 const g=useGlanceColors(),c=g.c;
 if(!months.some(m=>m.checkIns>0))return <Empty emoji="💭">No feelings recorded this year.</Empty>;
 return <View style={{gap:12}}><View style={[g.plot,{flexDirection:'row',gap:5}]}>{months.map(m=>{const present=families.filter(f=>m.families[f]),total=present.reduce((n,f)=>n+m.families[f],0);
  return <View key={m.month} accessible accessibilityLabel={`${monthLong(m.month)}: ${total?present.map(f=>`${familyWords(f)} ${m.families[f]}`).join(', '):'no check-ins'}`} style={{flex:1,minWidth:0,alignItems:'center',gap:4}}>
   <View style={{height:84,justifyContent:'flex-end'}}>{total?<View style={{width:16,height:84,borderRadius:999,overflow:'hidden',flexDirection:'column-reverse',gap:2}}>{present.map(f=><View key={f} style={{flexGrow:m.families[f],minHeight:4,backgroundColor:g.quad[f]}}/>)}</View>:<View style={{width:6,height:6,borderRadius:3,marginBottom:2,backgroundColor:c.border}}/>}</View>
   <Text style={{fontFamily:fonts.uiBold,fontSize:rem(0.66),lineHeight:rem(0.66)*1.3,color:c.muted}}>{monthShort(m.month).slice(0,1)}</Text>
  </View>;})}</View>
  <Key items={families.map(f=>({swatch:<KeyDot q={f}/>,label:familyWords(f)}))}/></View>;
}

// ---------- Feelings and expression ----------
export function EmotionBody({daily,limit=6}:{daily:DailyGlance;limit?:number}){
 const g=useGlanceColors(),c=g.c,total=families.reduce((n,f)=>n+daily.families[f],0),present=families.filter(f=>daily.families[f]);
 if(!daily.emotions.length)return <Empty emoji="💭">No feelings recorded.</Empty>;
 return <View style={{gap:12}}><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{daily.emotions.slice(0,limit).map(({id,count,name,emoji,quadrant})=>{const e=name&&quadrant?{name,emoji,quadrant}:emotionCatalog.find(x=>x.id===id);if(!e)return null;const q=g.quad[e.quadrant as EmotionQuadrant]??c.primary;
  return <View key={id} style={{flexDirection:'row',alignItems:'center',paddingVertical:5,paddingHorizontal:10,borderRadius:999,borderWidth:1,borderColor:mixColor(q,0.4),backgroundColor:mixColor(q,0.12)}}><Text style={{fontFamily:fonts.uiMedium,fontSize:rem(0.84),lineHeight:rem(0.84)*1.4,color:c.text}}>{e.emoji} {e.name}</Text><Text style={{marginLeft:6,fontFamily:fonts.uiSemibold,fontSize:rem(0.72),color:c.text,opacity:0.75}}>×{count}</Text></View>;})}</View>
  {total>0?<><View accessibilityRole="image" accessibilityLabel={`Feeling families: ${present.map(f=>`${familyWords(f)} ${daily.families[f]}`).join(', ')}`} style={{flexDirection:'row',gap:3,height:12,borderRadius:6,overflow:'hidden'}}>{present.map(f=><View key={f} style={{flex:daily.families[f],minWidth:6,backgroundColor:g.quad[f]}}/>)}</View>
   <Key items={present.map(f=>({swatch:<KeyDot q={f}/>,label:`${familyWords(f)} · ${daily.families[f]}`}))}/></>:null}
 </View>;
}
export function ThreeBody({daily}:{daily:DailyGlance}){
 const {c}=useGlanceColors();
 if(!daily.dayInThree.length)return <Empty emoji="😊">No Day in Three recorded.</Empty>;
 return <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'flex-end',columnGap:16,rowGap:12}}>{daily.dayInThree.slice(0,8).map(({emoji,count},i)=>{const rank=i<3?i+1:0,box=rank===1?rem(3.8):rem(3.1),size=rank===1?rem(2.3):rank===2?rem(1.9):rank===3?rem(1.75):rem(1.5);
  return <View key={emoji} style={{alignItems:'center',gap:2}}>{rank?<View style={{width:box,height:box,borderRadius:box/2,alignItems:'center',justifyContent:'center',backgroundColor:mixColor(c.pop,0.16,c.surfaceSubtle),borderWidth:1,borderColor:c.border}}><Text style={{fontSize:size,lineHeight:size*1.25,textAlign:'center'}}>{emoji}</Text></View>:<Text style={{fontSize:size,lineHeight:size*1.3}}>{emoji}</Text>}<Text accessibilityLabel={`${emoji} chosen ${plural(count,'time')}`} style={{fontFamily:fonts.uiSemibold,fontSize:rem(0.72),lineHeight:rem(0.72)*1.4,color:c.muted}}>×{count}</Text></View>;})}</View>;
}
/** Bright days: highlight cards in a carousel — gradient score, date, the day's emojis and its own words. */
export function BrightBody({daily,days,checkIns,onOpen}:{daily:DailyGlance;days:Record<string,DayData|undefined>;checkIns:EmotionalCheckIn[];onOpen:(d:string)=>void}){
 const g=useGlanceColors(),c=g.c,best=daily.rating.best;
 if(!best.length)return <Empty emoji="🌤️">{daily.rating.days?'No standout days yet.':'No days rated yet.'}</Empty>;
 return <EntryCarousel items={best} label="Bright days" minWidth={190} itemKey={b=>b.date} describe={b=>shortDay(b.date)} render={b=>{const note=dayNote(checkIns,b.date),three=days[b.date]?.record?.day_in_three??[];
  return <View style={{gap:8,padding:12,borderRadius:18,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceSubtle,overflow:'hidden'}}>
   <LinearGradient pointerEvents="none" colors={[mixColor(c.pop,0.16),mixColor(c.pop,0)]} start={{x:0,y:0}} end={{x:0.7,y:0.8}} style={{position:'absolute',left:0,right:0,top:0,bottom:0}}/>
   <Pressable accessibilityRole="button" accessibilityLabel={`${longDay(b.date)}, Overall Day ${b.value} of 10. Open the day`} onPress={()=>onOpen(b.date)} style={{flexDirection:'row',alignItems:'center',gap:10}}>
    <LinearGradient colors={g.grad} start={{x:0,y:0}} end={{x:1,y:1}} style={{width:46,height:46,borderRadius:23,alignItems:'center',justifyContent:'center',flexDirection:'row'}}><Text style={{fontFamily:fonts.editorialStat,fontSize:rem(1.1),lineHeight:rem(1.1)*1.2,color:'#fff'}}>{b.value}</Text><Text style={{fontFamily:fonts.uiSemibold,fontSize:rem(0.58),color:'#fff',opacity:0.85,marginTop:4}}>/10</Text></LinearGradient>
    <View style={{flex:1,minWidth:0}}><Text style={{fontFamily:fonts.uiBold,fontSize:rem(0.95),lineHeight:rem(0.95)*1.3,color:c.text}}>{shortDay(b.date)}</Text><Text style={{fontFamily:fonts.uiMedium,fontSize:rem(0.74),lineHeight:rem(0.74)*1.3,color:c.muted}}>{fmt(b.date,{weekday:'long'})}</Text>{three.length?<Text style={{fontSize:rem(1.05),lineHeight:rem(1.05)*1.35,letterSpacing:rem(1.05)*0.06}}>{three.join('')}</Text>:null}</View>
   </Pressable>
   {note?<Text style={{fontFamily:fonts.editorialItalic,fontSize:rem(0.88),lineHeight:rem(0.88)*1.4,color:c.text}}>“{note.length>120?`${note.slice(0,120)}…`:note}”</Text>
    :<Pressable accessibilityRole="link" onPress={()=>router.push(`/mood?date=${b.date}` as never)} style={{alignSelf:'flex-start',minHeight:28,justifyContent:'center',paddingVertical:3,paddingHorizontal:11,borderRadius:999,borderWidth:1,borderColor:mixColor(c.primary,0.35,c.border),backgroundColor:mixColor(c.primary,0.1,c.surfaceSubtle)}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:rem(0.78),color:c.text}}>✎ Add why it was bright</Text></Pressable>}
  </View>;}}/>;
}
/** Week intentions: a carousel of date chips (gradient ring), the emoji and the words. */
export function IntentionsBody({intentions,onOpen}:{intentions:DailyGlance['intentions'];onOpen:(d:string)=>void}){
 const g=useGlanceColors(),c=g.c,shown=[...intentions].reverse();
 if(!intentions.length)return <Empty emoji="🌱">No intentions set.</Empty>;
 return <EntryCarousel items={shown} label="Intentions" minWidth={240} itemKey={x=>x.date} describe={x=>shortDay(x.date)} render={x=><View style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:8,paddingHorizontal:10,borderRadius:16,backgroundColor:c.surfaceSubtle,borderWidth:1,borderColor:c.border}}>
  <Pressable accessibilityRole="button" accessibilityLabel={`Open ${longDay(x.date)}`} onPress={()=>onOpen(x.date)}><LinearGradient colors={g.grad} start={{x:0,y:0}} end={{x:1,y:1}} style={{borderRadius:12,padding:1}}><View style={{width:44,paddingVertical:4,borderRadius:11,alignItems:'center',backgroundColor:c.surfaceSubtle}}><Text style={{fontFamily:fonts.uiBold,fontSize:rem(0.62),letterSpacing:rem(0.62)*0.06,textTransform:'uppercase',color:c.muted}}>{fmt(x.date,{month:'short'})}</Text><Text style={{fontFamily:fonts.uiExtraBold,fontSize:rem(1.05),lineHeight:rem(1.05)*1.15,color:c.text}}>{Number(x.date.slice(8))}</Text></View></LinearGradient></Pressable>
  <Text style={{fontSize:rem(1.3),lineHeight:rem(1.3)*1.25}}>{x.emoji??'✦'}</Text><Text numberOfLines={3} style={{flex:1,fontFamily:fonts.ui,fontSize:rem(0.92),lineHeight:rem(0.92)*1.35,color:c.text}}>{x.text||'—'}</Text>
 </View>}/>;
}

// ---------- Wellness ----------
const categoryIcon:Record<MovementCategory,string>={strength:'dumbbell',cardio:'run',mobility:'yoga',other:'movement'};
const categoryLabel:Record<MovementCategory,string>={strength:'Strength',cardio:'Cardio',mobility:'Mobility',other:'Other'};
export function MovementBody({movement,loaded,error,perWeek,byCategory}:{movement:{sessions:number;days:number;minutes:number;timedSessions:number;top:{id:string;name:string;count:number}[]};loaded:boolean;error?:boolean;perWeek?:number|null;byCategory?:Record<MovementCategory,number>}){
 const g=useGlanceColors(),c=g.c,cats=byCategory?(Object.keys(byCategory) as MovementCategory[]).filter(k=>byCategory[k]>0):[],maxCat=Math.max(1,...cats.map(k=>byCategory![k]));
 if(error)return <Empty emoji="🏃">Movement history couldn’t load.</Empty>;
 if(!loaded)return <Empty>Loading…</Empty>;
 if(!movement.sessions)return <Empty emoji="🏃">No movement recorded.</Empty>;
 const stats=[{label:'Workouts',value:movement.sessions},{label:'Active days',value:movement.days},...(perWeek!=null?[{label:'Per week',value:perWeek}]:[]),...(movement.timedSessions>0?[{label:'Minutes',value:movement.minutes}]:[])];
 return <View style={{gap:12}}><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{stats.map(s=><Stat key={s.label} label={s.label} value={String(s.value)} style={{flexBasis:88,flexGrow:1}}/>)}</View>
  {cats.length?<View accessibilityLabel="Workouts by category" style={{gap:8}}>{cats.map(k=><View key={k} style={{flexDirection:'row',alignItems:'center',gap:8}}>
   <LinearGradient colors={[mixColor(c.primary,0.8,'#000000'),mixColor(c.secondary,0.75,'#000000')]} start={{x:0,y:0}} end={{x:1,y:1}} style={{width:24,height:24,borderRadius:12,alignItems:'center',justifyContent:'center'}}><Icon name={categoryIcon[k] as never} size={14} color="#fff"/></LinearGradient>
   <Text style={{width:rem(5.5),fontFamily:fonts.ui,fontSize:rem(0.84),color:c.text}}>{categoryLabel[k]}</Text>
   <View style={{flex:1,height:8,borderRadius:4,backgroundColor:g.track,overflow:'hidden'}}><LinearGradient colors={g.grad} start={{x:0,y:0}} end={{x:1,y:0}} style={{width:`${byCategory![k]/maxCat*100}%`,height:8,borderRadius:4}}/></View>
   <Text style={{minWidth:18,textAlign:'right',fontFamily:fonts.uiBold,fontSize:rem(0.9),color:c.text}}>{byCategory![k]}</Text></View>)}</View>:null}
  <Chips items={movement.top.map(t=>({key:t.id,text:t.name,count:`×${t.count}`}))}/>
 </View>;
}
