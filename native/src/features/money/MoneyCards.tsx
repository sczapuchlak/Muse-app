import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { cardAccent, formatMoney, utilization, type MoneyState, type CreditCard, type MoneyTransaction } from '@/lib/money';
import { nextCardDue } from '@/lib/debt-lab';
import { Sheet } from '@native/components/Screen';
import { IconTile } from '@native/components/Icon';
import { Text } from '@native/components/Text';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { accentColor } from '@native/theme/accent';
import { fonts } from '@native/theme/tokens';
import { CardDetails } from './CardDetails';
import { useDebtLab } from './useDebtLab';
import { DebtLab } from './DebtLab';
import { MoneyPages } from './MoneyOverview';
import type { MoneyEditing } from './MoneyManage';

/** Dec 4 Web wallet rows: dark banknote surface, tiny coloured card, white numbers and quiet metadata. */
export function MoneyCards({state,today,ready,onOpen,onPaychecks,onTransaction,onRemovePayment}:{state:MoneyState;today:string;ready:boolean;onOpen:(r:MoneyEditing)=>void;onPaychecks:()=>void;onTransaction:(t:MoneyTransaction)=>void;onRemovePayment:(id:string)=>void}) {
 const [picked,setPicked]=useState<string|null>(null),card=state.cards.find(c=>c.id===picked),{theme}=useTheme(),owed=state.cards.reduce((n,c)=>n+Math.max(0,c.balanceCents),0),lab=useDebtLab(),was=(id:string)=>lab.active?.cards.find(x=>x.cardId===id)?.balanceCents;
 const add=()=>onOpen({kind:'card',r:{id:crypto.randomUUID(),name:'',balanceCents:0}}),pay=(c:CreditCard)=>onOpen({kind:'payment',r:{id:crypto.randomUUID(),date:today,cardId:c.id,amountCents:0}});
 return <View style={{gap:10}}>
  <View style={{flexDirection:'row',gap:8,alignItems:'center'}}><IconTile name="creditcard" size={44} tone={1}/><View style={{flex:1}}><Text style={{fontFamily:fonts.editorialItalic,fontSize:24}}>Your cards</Text><Text variant="meta" tone="muted">{state.cards.length?`${formatMoney(owed)} owed across ${state.cards.length} cards`:'Balances, rates, due dates and payoff progress.'}</Text></View><MuseButton label="+ Add card" accessibilityLabel="New card" primary onPress={add}/></View>
  <MoneyPages items={state.cards} size={6} label="cards" render={c=>{const a=accentColor(theme,cardAccent(state,c.id)),ratio=utilization(c),due=nextCardDue(c,today),clear=c.balanceCents<=0,w0=was(c.id),paid=w0?Math.max(0,Math.min(1,(w0-Math.max(0,c.balanceCents))/w0)):null,bar=paid!==null?{value:paid,text:`${Math.round(paid*100)}% paid off`}:ratio!==null?{value:ratio,text:`${Math.round(ratio*100)}% of limit`}:null,lite=!theme.dark,sf=theme.c.surface,ink=lite?theme.c.text:'#ffffff',soft=lite?theme.c.muted:'rgba(255,255,255,.7)';return <View key={c.id} style={{borderRadius:16,borderWidth:1,borderColor:mixColor(a,lite?.45:.3,lite?sf:'transparent'),overflow:'hidden',backgroundColor:lite?sf:'rgba(11,9,32,.9)'}}><LinearGradient colors={lite?[mixColor(a,.22,sf),mixColor(a,.06,sf)]:[mixColor(a,.15),'transparent']} start={{x:0,y:0}} end={lite?{x:1,y:1}:{x:.58,y:0}} style={{paddingVertical:11,paddingHorizontal:14,flexDirection:'row',alignItems:'center',gap:12}}>
   <LinearGradient colors={[a,mixColor(a,.5,'#0b0920')]} start={{x:0,y:0}} end={{x:1,y:1}} style={{width:46,height:31,borderRadius:6,borderWidth:1,borderColor:'rgba(255,255,255,.2)',shadowColor:a,shadowOpacity:.4,shadowRadius:8}}><View style={{position:'absolute',left:7,top:10,width:10,height:8,borderRadius:2,backgroundColor:'rgba(255,255,255,.55)'}}/></LinearGradient>
   <View style={{flex:1,gap:4}}><Pressable accessibilityRole="button" accessibilityLabel={`Details for ${c.name}`} onPress={()=>setPicked(c.id)} style={{minHeight:28,justifyContent:'center'}}><View style={{flexDirection:'row',gap:6,alignItems:'center',flexWrap:'wrap'}}><Text color={ink} style={{fontFamily:fonts.uiSemibold,fontSize:15}}>{c.name}</Text>{clear?<Text color={lite?mixColor('#1f8a5b',.8,theme.c.text):'#d9ffec'} style={{fontSize:10.24,paddingHorizontal:7,borderRadius:999,backgroundColor:lite?mixColor('#2fbf7f',.18,sf):mixColor('#2fbf7f',.34,'#0d1c18')}}>{c.balanceCents<0?'Credit':'✓ Clear'}</Text>:null}</View></Pressable><Text color={soft} style={{fontSize:11.84}}>{c.apr===undefined?'APR not entered':`${c.apr}% APR`}</Text>{bar?<><View style={{height:4,borderRadius:9,backgroundColor:lite?mixColor(theme.c.text,.1,sf):'rgba(255,255,255,.15)'}}><LinearGradient colors={lite?[mixColor(a,.55,sf),a]:[mixColor(a,.45,'#ffffff'),'#ffffff']} start={{x:0,y:0}} end={{x:1,y:0}} style={{width:`${Math.min(100,bar.value*100)}%`,height:4,borderRadius:9}}/></View><Text color={soft} style={{fontSize:11.84}}>{bar.text}</Text></>:<Pressable accessibilityRole="button" onPress={()=>onOpen({kind:'card',r:c})}><Text color={ink} variant="meta">Add limit</Text></Pressable>}</View>
   <View style={{alignItems:'flex-end',gap:4}}><Text color={ink} style={{fontFamily:fonts.editorialSemibold,fontSize:16.8}}>{formatMoney(c.balanceCents).split('.')[0]}<Text color={ink} style={{fontFamily:fonts.editorialSemibold,fontSize:10.5}}>.{formatMoney(c.balanceCents).split('.')[1]}</Text></Text><Pressable accessibilityRole="button" accessibilityLabel={`Record a payment on ${c.name}`} onPress={()=>pay(c)} style={{minHeight:32,paddingHorizontal:12,justifyContent:'center',borderRadius:999,borderWidth:1,borderColor:lite?mixColor(a,.55,sf):'rgba(255,255,255,.5)',backgroundColor:lite?mixColor(sf,.7,'transparent'):'rgba(255,255,255,.14)'}}><Text color={ink} style={{fontSize:12.16,fontFamily:fonts.uiSemibold}}>Pay</Text></Pressable><Text color={soft} style={{fontSize:11.84}}>{c.minimumCents?`Min ${formatMoney(c.minimumCents)}`:clear?'Nothing due':'Add minimum'}</Text>{due&&!clear?<Text color={soft} style={{fontSize:11.84}}>Due {new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(`${due}T12:00:00Z`))}</Text>:null}</View>
  </LinearGradient></View>;}}/>
  {state.cards.length<6?<Pressable accessibilityRole="button" accessibilityLabel="Add a card" onPress={add} style={{minHeight:52,borderWidth:1.5,borderStyle:'dashed',borderColor:mixColor(theme.c.primary,.45),borderRadius:16,alignItems:'center',justifyContent:'center'}}><Text variant="label">+ Add a card</Text></Pressable>:null}
  {state.cards.length?<DebtLab lab={lab} state={state} today={today} ledgerReady={ready} onOpen={onOpen} onPaychecks={onPaychecks}/>:null}
  {card?<CardDetails card={card} state={state} today={today} onClose={()=>setPicked(null)} onOpen={onOpen} onTransaction={onTransaction} onRemovePayment={onRemovePayment}/>:null}
 </View>;
}
