import React from 'react';
import {Pressable,View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import type {Book,ReadingSession} from '@/lib/whimsy/models';
import {readingTrends,movement,movementLine,movementBadge,type TrendKey,type Trend} from '@/lib/whimsy/reading-trends';
import {Card} from '@native/components/Surfaces';
import {Text} from '@native/components/Text';
import {Icon,IconTile} from '@native/components/Icon';
import {GradientText} from '@native/components/MusePrimitives';
import {useTheme} from '@native/theme/ThemeProvider';
import {withAlpha} from '@native/theme/ink';
import {fonts} from '@native/theme/tokens';
const dayShort=(d:string)=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(`${d}T12:00:00Z`));
/** HomeV3 Last30 + DashV3.css: the same saved-session windows, comparison copy, serif numbers and page bars. */
export function Last30Panel({books,sessions,today,onExplore}:{books:Book[];sessions:ReadingSession[];today:string;onExplore:()=>void}){
 const {theme}=useTheme(),c=theme.c,t=readingTrends(books,sessions,today),max=Math.max(1,...t.pages.daily),gradient=[c.pop,c.primary,c.secondary] as [string,string,string];
 return <Card><View style={{gap:12}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'}}><Pressable accessibilityRole="button" onPress={onExplore} style={{flexDirection:'row',alignItems:'center',gap:8}}><IconTile name="trend" size={30} tone={6}/><Text style={{fontFamily:fonts.editorial,fontSize:20,color:c.cardInk}}>Your last 30 days</Text></Pressable><Text style={{marginLeft:'auto',paddingHorizontal:11,paddingVertical:3,borderRadius:999,backgroundColor:c.surfaceControl,fontSize:12.16,fontFamily:fonts.uiSemibold}}>{dayShort(t.current.start)} – {dayShort(t.current.end)}</Text></View>
  <View style={{flexDirection:'row',gap:8}}>{([['pages','Pages read',t.pages],['finished','Books finished',t.finished],['time','Time reading',t.time]] as [TrendKey,string,Trend][]).map(([key,label,tr])=>{const m=movement(tr),value=key==='time'?(tr.current>=3600?`${(tr.current/3600).toFixed(1)}h`:`${Math.round(tr.current/60)}m`):Math.round(tr.current).toLocaleString('en-US');return <View key={key} style={{flex:1,minWidth:0,gap:3,padding:8,borderWidth:1,borderColor:c.border,borderRadius:14,backgroundColor:c.surfaceSubtle}}><Text style={{fontSize:10.24,fontFamily:fonts.uiBold,letterSpacing:1.024,textTransform:'uppercase',color:c.cardMuted}}>{label}</Text><GradientText fontSize={21.6} fontFamily={fonts.editorialSemibold} colors={gradient} fullWidth>{value}</GradientText>{m.tone!=='none'?<Text style={{fontSize:11.52,fontFamily:fonts.uiBold,color:m.tone==='down'?'#ff9a6b':m.tone==='same'?'#f2c230':'#2fbf86'}}>{movementBadge(m)}</Text>:null}<Text style={{fontSize:11.2,lineHeight:14.56,color:c.cardMuted}}>{movementLine(key,m)}</Text></View>;})}</View>
  <View style={{gap:6,paddingVertical:10,paddingHorizontal:12,borderWidth:1,borderColor:c.border,borderRadius:14,backgroundColor:c.surfaceSubtle}}><Text style={{fontSize:12.48,fontFamily:fonts.uiSemibold}}>Pages per day</Text><View accessibilityRole="image" accessibilityLabel={`Pages per day for the last 30 days, ${Math.round(t.pages.current)} in all`} style={{height:72,flexDirection:'row',alignItems:'flex-end',gap:2}}>{t.pages.daily.map((v,i)=><View key={i} style={{flex:1,height:`${v>0?Math.max(10,Math.round(100*v/max)):4}%`,borderTopLeftRadius:3,borderTopRightRadius:3,overflow:'hidden',backgroundColor:withAlpha(c.cardInk,.1)}}>{v>0?<LinearGradient colors={gradient} locations={[0,.6,1]} style={{flex:1}}/>:null}</View>)}</View><View style={{flexDirection:'row',justifyContent:'space-between'}}>{[t.current.start,t.current.end].map(d=><Text key={d} style={{fontSize:10.56,color:c.cardMuted}}>{dayShort(d)}</Text>)}</View></View>
  <Pressable accessibilityRole="button" hitSlop={10} onPress={onExplore} style={{marginTop:-6,minHeight:24,alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:6}}><Text style={{fontSize:12.8,color:c.cardMuted}}>Explore in Reading Atlas</Text><Icon name="arrow" size={12}/></Pressable>
 </View></Card>;
}
