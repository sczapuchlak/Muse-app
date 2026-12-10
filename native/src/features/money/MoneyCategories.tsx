import { fonts } from '@native/theme/tokens';
import React from 'react';
import { View } from 'react-native';
import type { MoneyState, MoneyAction } from '@/lib/money';
import { EntryCarousel } from '@native/components/EntryCarousel';
import { Text } from '@native/components/Text';
import { IconTile, Icon } from '@native/components/Icon';
import { IconButton } from '@native/components/Controls';
import { CssGradient } from '@native/components/CssGradient';
import { useMoneyCardTheme } from './useMoneyCardTheme';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { DailyCard } from '@native/features/today/DailyCard';
import { useTheme } from '@native/theme/ThemeProvider';
import { accentColor } from '@native/theme/accent';
import { MoneyPanel } from './MoneyOverview';
import type { MoneyEditing } from './MoneyManage';
export function MoneyCategories({state,onOpen,dispatch}:{state:MoneyState;onOpen:(r:MoneyEditing)=>void;dispatch:(a:MoneyAction)=>void}) {
 const {theme}=useTheme();return <View style={{gap:10}}><View style={{flexDirection:'row',alignItems:'center',gap:8}}><IconTile name="pie" size={32} tone={5}/><View style={{flex:1}}><Text style={{fontFamily:fonts.editorialItalic,fontSize:24,lineHeight:31}}>Categories</Text><Text variant="meta" tone="muted">What money is for: your spending, and how each paycheck is planned. Tags say why.</Text></View><MuseButton label="+ New category" accessibilityLabel="New category" primary onPress={()=>onOpen({kind:'category',r:{id:crypto.randomUUID(),name:'',accent:'primary',archived:false,subcategories:[]}})}/></View>
  <EntryCarousel items={Array.from({length:Math.ceil(state.categories.length/4)},(_,i)=>state.categories.slice(i*4,i*4+4))} label="Categories" minWidth={2000} itemKey={g=>g[0].id} describe={g=>g.length>1?`${g[0].name} – ${g[g.length-1].name}`:g[0].name} render={g=><View style={{gap:10}}>{[0,2].map(r=>g[r]?<View key={r} style={{flexDirection:'row',gap:10,alignItems:'stretch'}}>{[g[r],g[r+1]].map((c,i)=>c?<View key={c.id} style={{flex:1,minWidth:0}}><CategoryCard category={c} onEdit={()=>onOpen({kind:'category',r:c})} onArchive={()=>dispatch({type:'archive',collection:'categories',id:c.id,archived:!c.archived})}/></View>:<View key={i} style={{flex:1}}/>)}</View>:null)}</View>}/>

  <MoneyPanel title="Tags" icon="key" tone={8} action={<MuseButton label="+ Tag" onPress={()=>onOpen({kind:'tag',r:{id:crypto.randomUUID(),name:'',archived:false}})}/>}>
   {state.tags.map(t=><View key={t.id} style={{flexDirection:'row',gap:8,alignItems:'center'}}><MuseButton label={`#${t.name}${t.archived?' · archived':''}`} style={{flex:1}} onPress={()=>onOpen({kind:'tag',r:t})}/><MuseButton label={t.archived?'Restore':'Archive'} onPress={()=>dispatch({type:'archive',collection:'tags',id:t.id,archived:!t.archived})}/></View>)}
  </MoneyPanel>
 </View>;
}

function CategoryCard({category:c,onEdit,onArchive}:{category:MoneyState['categories'][number];onEdit:()=>void;onArchive:()=>void}) {
 const {theme}=useMoneyCardTheme(),a=accentColor(theme,c.accent);
 return <View style={{flex:1,opacity:c.archived?.62:1}}><DailyCard sky={false} fill><CssGradient css={`radial-gradient(90% 80% at 0% 0%,${mixColor(a,.16)},transparent 70%)`} style={{position:'absolute',left:0,right:0,top:0,bottom:0}}/><View style={{height:4,position:'absolute',left:0,right:0,top:0,backgroundColor:a}}/><View style={{gap:8,flex:1}}><View style={{flexDirection:'row',alignItems:'center',gap:8}}><CssGradient css={`linear-gradient(135deg,${mixColor(a,.85,'#000000')},${a})`} style={{width:30,height:30,borderRadius:10,alignItems:'center',justifyContent:'center'}}><View style={{zIndex:1}}>{c.icon?<Icon name={c.icon} size={17} color="white"/>:<Text color="white" style={{fontFamily:fonts.editorialBold,fontSize:19.2,lineHeight:25}}>{c.name.slice(0,1).toUpperCase()}</Text>}</View></CssGradient><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{flex:1,minWidth:0,fontFamily:fonts.editorialSemibold,fontSize:15.2,lineHeight:19,color:theme.c.text}}>{c.name}</Text></View><View style={{flex:1,flexDirection:'row',flexWrap:'wrap',alignContent:'flex-start',gap:5}}>{c.subcategories.length?c.subcategories.map(s=><Text key={s.id} color={theme.c.text} style={{fontSize:11.2,paddingVertical:2,paddingHorizontal:8,borderRadius:999,borderWidth:1,borderColor:mixColor(a,.3),backgroundColor:mixColor(a,.14)}}>{s.name}</Text>):<Text variant="meta" tone="muted">No subcategories yet</Text>}</View><View style={{flexDirection:'row',alignItems:'center',gap:4}}><View style={{flex:1}}><MuseButton label={c.archived?'Restore':'Archive'} accessibilityLabel={c.archived?`Restore archived category ${c.name}`:`Archive category ${c.name}`} onPress={onArchive}/></View><IconButton icon="edit" label={`Edit ${c.name}`} onPress={onEdit}/></View></View></DailyCard></View>;
}
