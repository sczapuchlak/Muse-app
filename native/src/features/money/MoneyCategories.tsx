import { fonts } from '@native/theme/tokens';
import React from 'react';
import { ScrollView, View } from 'react-native';
import type { MoneyState, MoneyAction } from '@/lib/money';
import { Text } from '@native/components/Text';
import { IconTile, Icon } from '@native/components/Icon';
import { IconButton } from '@native/components/Controls';
import { MuseButton } from '@native/components/MusePrimitives';
import { DailyCard } from '@native/features/today/DailyCard';
import { useTheme } from '@native/theme/ThemeProvider';
import { accentColor } from '@native/theme/accent';
import { MoneyPanel } from './MoneyOverview';
import type { MoneyEditing } from './MoneyManage';
export function MoneyCategories({state,onOpen,dispatch}:{state:MoneyState;onOpen:(r:MoneyEditing)=>void;dispatch:(a:MoneyAction)=>void}) {
 const {theme}=useTheme();return <View style={{gap:10}}><View style={{flexDirection:'row',alignItems:'center',gap:8}}><IconTile name="pie" size={32} tone={5}/><View style={{flex:1}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:16}}>Categories</Text><Text variant="meta" tone="muted">What money is for: spending and each paycheck’s plan. Tags say why.</Text></View><MuseButton label="+ New" accessibilityLabel="New category" primary onPress={()=>onOpen({kind:'category',r:{id:crypto.randomUUID(),name:'',accent:'primary',archived:false,subcategories:[]}})}/></View>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:10}}>{state.categories.map(c=><View key={c.id} style={{width:250,opacity:c.archived ? 0.6 : 1}}><DailyCard tone={5}><View style={{gap:10}}><View style={{flexDirection:'row',alignItems:'center',gap:8}}><View style={{width:8,height:8,borderRadius:4,backgroundColor:accentColor(theme,c.accent)}}/>{c.icon?<Icon name={c.icon} size={20} color={accentColor(theme,c.accent)}/>:null}<Text variant="heading" style={{flex:1}}>{c.name}</Text><IconButton icon="edit" label={`Edit ${c.name}`} onPress={()=>onOpen({kind:'category',r:c})}/></View><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{c.subcategories.length?c.subcategories.map(s=><Text key={s.id} variant="meta" tone="muted">{s.name}</Text>):<Text variant="meta" tone="muted">No subcategories yet</Text>}</View><MuseButton label={c.archived?'Restore archived category':'Archive category'} onPress={()=>dispatch({type:'archive',collection:'categories',id:c.id,archived:!c.archived})}/></View></DailyCard></View>)}</ScrollView>
  <MoneyPanel title="Tags" icon="key" tone={8} action={<MuseButton label="+ Tag" onPress={()=>onOpen({kind:'tag',r:{id:crypto.randomUUID(),name:'',archived:false}})}/>}>
   {state.tags.map(t=><View key={t.id} style={{flexDirection:'row',gap:8,alignItems:'center'}}><MuseButton label={`#${t.name}${t.archived?' · archived':''}`} style={{flex:1}} onPress={()=>onOpen({kind:'tag',r:t})}/><MuseButton label={t.archived?'Restore':'Archive'} onPress={()=>dispatch({type:'archive',collection:'tags',id:t.id,archived:!t.archived})}/></View>)}
  </MoneyPanel>
 </View>;
}
