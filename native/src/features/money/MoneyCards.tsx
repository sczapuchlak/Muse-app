import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { cardAccent, formatMoney, utilization, type MoneyState, type CreditCard } from '@/lib/money';
import { nextCardDue } from '@/lib/debt-lab';
import { Sheet } from '@native/components/Screen';
import { IconTile } from '@native/components/Icon';
import { Text } from '@native/components/Text';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { accentColor } from '@native/theme/accent';
import { fonts } from '@native/theme/tokens';
import { MoneyPages } from './MoneyOverview';
import type { MoneyEditing } from './MoneyManage';

/** Dec 4 Web wallet rows: dark banknote surface, tiny coloured card, white numbers and quiet metadata. */
export function MoneyCards({state,today,onOpen}:{state:MoneyState;today:string;onOpen:(r:MoneyEditing)=>void}) {
 const [picked,setPicked]=useState<string|null>(null),card=state.cards.find(c=>c.id===picked),{theme}=useTheme(),owed=state.cards.reduce((n,c)=>n+Math.max(0,c.balanceCents),0);
 const add=()=>onOpen({kind:'card',r:{id:crypto.randomUUID(),name:'',balanceCents:0}}),pay=(c:CreditCard)=>onOpen({kind:'payment',r:{id:crypto.randomUUID(),date:today,cardId:c.id,amountCents:0}});
 return <View style={{gap:10}}>
  <View style={{flexDirection:'row',gap:8,alignItems:'center'}}><IconTile name="creditcard" size={32} tone={1}/><View style={{flex:1}}><Text variant="section">Your cards</Text><Text variant="meta" tone="muted">{state.cards.length?`${formatMoney(owed)} owed across ${state.cards.length} cards`:'Balances, rates, due dates and payoff progress.'}</Text></View><MuseButton label="+ Add card" accessibilityLabel="New card" primary onPress={add}/></View>
  <MoneyPages items={state.cards} size={6} label="cards" render={c=>{const a=accentColor(theme,cardAccent(state,c.id)),ratio=utilization(c),due=nextCardDue(c,today),clear=c.balanceCents<=0;return <View key={c.id} style={{borderRadius:16,borderWidth:1,borderColor:mixColor(a,.3),overflow:'hidden',backgroundColor:'rgba(11,9,32,.9)'}}><LinearGradient colors={[mixColor(a,.15),'transparent']} start={{x:0,y:0}} end={{x:.58,y:0}} style={{paddingVertical:11,paddingHorizontal:14,flexDirection:'row',alignItems:'center',gap:12}}>
   <LinearGradient colors={[a,mixColor(a,.5,'#0b0920')]} start={{x:0,y:0}} end={{x:1,y:1}} style={{width:46,height:31,borderRadius:6,borderWidth:1,borderColor:'rgba(255,255,255,.2)',shadowColor:a,shadowOpacity:.4,shadowRadius:8}}><View style={{position:'absolute',left:7,top:10,width:10,height:8,borderRadius:2,backgroundColor:'rgba(255,255,255,.55)'}}/></LinearGradient>
   <View style={{flex:1,gap:4}}><Pressable accessibilityRole="button" accessibilityLabel={`Details for ${c.name}`} onPress={()=>setPicked(c.id)} style={{minHeight:28,justifyContent:'center'}}><Text color="#ffffff" style={{fontFamily:fonts.uiSemibold,fontSize:15}}>{c.name}{clear?c.balanceCents<0?' · Credit':' · Clear':''}</Text></Pressable><Text color="rgba(255,255,255,.7)" variant="meta">{c.apr===undefined?'APR not entered':`${c.apr}% APR`}</Text>{ratio!==null?<><View style={{height:4,borderRadius:9,backgroundColor:'rgba(255,255,255,.15)'}}><View style={{width:`${Math.min(100,ratio*100)}%`,height:4,borderRadius:9,backgroundColor:a}}/></View><Text color="rgba(255,255,255,.7)" variant="meta">{Math.round(ratio*100)}% of limit</Text></>:<Pressable accessibilityRole="button" onPress={()=>onOpen({kind:'card',r:c})}><Text color="#ffffff" variant="meta">Add limit</Text></Pressable>}</View>
   <View style={{alignItems:'flex-end',gap:4}}><Text color="#ffffff" style={{fontFamily:fonts.editorialNumeric,fontSize:18}}>{formatMoney(c.balanceCents)}</Text><Pressable accessibilityRole="button" accessibilityLabel={`Record a payment on ${c.name}`} onPress={()=>pay(c)} style={{minHeight:32,paddingHorizontal:12,justifyContent:'center',borderRadius:999,borderWidth:1,borderColor:'rgba(255,255,255,.5)'}}><Text color="#ffffff" variant="label">Pay</Text></Pressable><Text color="rgba(255,255,255,.7)" variant="meta">{c.minimumCents?`Min ${formatMoney(c.minimumCents)}`:clear?'Nothing due':'Add minimum'}</Text>{due&&!clear?<Text color="rgba(255,255,255,.7)" variant="meta">Due {due.slice(5)}</Text>:null}</View>
  </LinearGradient></View>;}}/>
  {state.cards.length<6?<Pressable accessibilityRole="button" accessibilityLabel="Add a card" onPress={add} style={{minHeight:52,borderWidth:1.5,borderStyle:'dashed',borderColor:mixColor(theme.c.primary,.45),borderRadius:16,alignItems:'center',justifyContent:'center'}}><Text variant="label">+ Add a card</Text></Pressable>:null}
  {card?<Sheet visible title={card.name} onClose={()=>setPicked(null)}><Text variant="numeric">{formatMoney(card.balanceCents)}</Text><View style={{flexDirection:'row',gap:10}}><View style={{flex:1}}><Text variant="meta" tone="muted">APR</Text><Text variant="heading">{card.apr===undefined?'Not entered':`${card.apr}%`}</Text></View><View style={{flex:1}}><Text variant="meta" tone="muted">Limit</Text><Text variant="heading">{formatMoney(card.limitCents)}</Text></View></View>{card.note?<Text variant="body">{card.note}</Text>:null}<View style={{flexDirection:'row',gap:8}}><MuseButton label="Edit card" style={{flex:1}} onPress={()=>{setPicked(null);onOpen({kind:'card',r:card});}}/><MuseButton label="Record payment" primary style={{flex:1}} onPress={()=>{setPicked(null);pay(card);}}/></View><Text variant="section">Recorded payments</Text>{state.payments.filter(p=>p.cardId===card.id).map(p=><Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Edit payment on ${p.date}`} onPress={()=>{setPicked(null);onOpen({kind:'payment',r:p});}} style={{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text variant="body">{p.date}</Text><Text variant="heading">{formatMoney(p.amountCents)}</Text></Pressable>)}</Sheet>:null}
 </View>;
}
