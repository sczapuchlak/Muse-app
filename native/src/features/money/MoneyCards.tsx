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
import { EntryCarousel } from '@native/components/EntryCarousel';
import type { MoneyEditing } from './MoneyManage';

/** Dec 4 Web wallet rows: dark banknote surface, tiny coloured card, white numbers and quiet metadata. */
export function MoneyCards({state,today,ready,onOpen,onPaychecks,onTransaction,onRemovePayment}:{state:MoneyState;today:string;ready:boolean;onOpen:(r:MoneyEditing)=>void;onPaychecks:()=>void;onTransaction:(t:MoneyTransaction)=>void;onRemovePayment:(id:string)=>void}) {
 const [picked,setPicked]=useState<string|null>(null),card=state.cards.find(c=>c.id===picked),{theme}=useTheme(),owed=state.cards.reduce((n,c)=>n+Math.max(0,c.balanceCents),0),lab=useDebtLab(),was=(id:string)=>lab.active?.cards.find(x=>x.cardId===id)?.balanceCents;
 const add=()=>onOpen({kind:'card',r:{id:crypto.randomUUID(),name:'',balanceCents:0}}),pay=(c:CreditCard)=>onOpen({kind:'payment',r:{id:crypto.randomUUID(),date:today,cardId:c.id,amountCents:0}});
 return <View style={{gap:10}}>
  <View style={{flexDirection:'row',gap:8,alignItems:'center'}}><IconTile name="creditcard" size={44} tone={1}/><View style={{flex:1}}><Text style={{fontFamily:fonts.editorialItalic,fontSize:24,lineHeight:31}}>Your cards</Text><Text variant="meta" tone="muted">{state.cards.length?`${formatMoney(owed)} owed across ${state.cards.length} cards`:'Balances, rates, due dates and payoff progress.'}</Text></View><MuseButton label="+ Add card" accessibilityLabel="New card" primary onPress={add}/></View>
  {/* Dec 10, her call: cards as taller tiles, two per row and four visible; more than four page in the carousel. */}
  {(()=>{const tile=(c:CreditCard)=>{const a=accentColor(theme,cardAccent(state,c.id)),ratio=utilization(c),due=nextCardDue(c,today),clear=c.balanceCents<=0,w0=was(c.id),paid=w0?Math.max(0,Math.min(1,(w0-Math.max(0,c.balanceCents))/w0)):null,bar=paid!==null?{value:paid,text:`${Math.round(paid*100)}% paid off`}:ratio!==null?{value:ratio,text:`${Math.round(ratio*100)}% of limit`}:null,lite=!theme.dark,sf=theme.c.surface,ink=lite?theme.c.text:'#ffffff',soft=lite?theme.c.muted:'rgba(255,255,255,.7)';const money=formatMoney(c.balanceCents).split('.');return <View key={c.id} style={{flex:1,minWidth:0,borderRadius:16,borderWidth:1,borderColor:mixColor(a,lite?.45:.3,lite?sf:'transparent'),overflow:'hidden',backgroundColor:lite?sf:'rgba(11,9,32,.9)'}}><LinearGradient colors={lite?[mixColor(a,.22,sf),mixColor(a,.06,sf)]:[mixColor(a,.15),'transparent']} start={{x:0,y:0}} end={lite?{x:1,y:1}:{x:.58,y:0}} style={{flex:1,padding:12,gap:8}}>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6}}><LinearGradient colors={[a,mixColor(a,.5,'#0b0920')]} start={{x:0,y:0}} end={{x:1,y:1}} style={{width:46,height:31,borderRadius:6,borderWidth:1,borderColor:'rgba(255,255,255,.2)',shadowColor:a,shadowOpacity:.4,shadowRadius:8}}><View style={{position:'absolute',left:7,top:10,width:10,height:8,borderRadius:2,backgroundColor:'rgba(255,255,255,.55)'}}/></LinearGradient>{clear?<Text color={lite?mixColor('#1f8a5b',.8,theme.c.text):'#d9ffec'} style={{fontSize:10.24,lineHeight:16,paddingHorizontal:7,borderRadius:999,overflow:'hidden',backgroundColor:lite?mixColor('#2fbf7f',.18,sf):mixColor('#2fbf7f',.34,'#0d1c18')}}>{c.balanceCents<0?'Credit':'✓ Clear'}</Text>:null}</View>
   <Pressable accessibilityRole="button" accessibilityLabel={`Details for ${c.name}`} onPress={()=>setPicked(c.id)} style={{minHeight:40,justifyContent:'center'}}><Text color={ink} numberOfLines={2} style={{fontFamily:fonts.uiSemibold,fontSize:15,lineHeight:19}}>{c.name}</Text><Text color={soft} style={{fontSize:11.84,lineHeight:16}}>{c.apr===undefined?'APR not entered':`${c.apr}% APR`}</Text></Pressable>
   <Text color={ink} style={{fontFamily:fonts.editorialSemibold,fontSize:22,lineHeight:29}}>{money[0]}<Text color={ink} style={{fontFamily:fonts.editorialSemibold,fontSize:13,lineHeight:29}}>.{money[1]}</Text></Text>
   {bar?<View style={{gap:4}}><View style={{height:4,borderRadius:9,backgroundColor:lite?mixColor(theme.c.text,.1,sf):'rgba(255,255,255,.15)'}}><LinearGradient colors={lite?[mixColor(a,.55,sf),a]:[mixColor(a,.45,'#ffffff'),'#ffffff']} start={{x:0,y:0}} end={{x:1,y:0}} style={{width:`${Math.min(100,bar.value*100)}%`,height:4,borderRadius:9}}/></View><Text color={soft} style={{fontSize:11.84,lineHeight:16}}>{bar.text}</Text></View>:<Pressable accessibilityRole="button" onPress={()=>onOpen({kind:'card',r:c})} style={{minHeight:28,justifyContent:'center'}}><Text color={ink} variant="meta">Add limit</Text></Pressable>}
   <View style={{flex:1}}/>
   <Text color={soft} numberOfLines={2} style={{fontSize:11.84,lineHeight:16}}>{c.minimumCents?`Min ${formatMoney(c.minimumCents)}`:clear?'Nothing due':'Add minimum'}{due&&!clear?` · Due ${new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(`${due}T12:00:00Z`))}`:''}</Text>
   <Pressable accessibilityRole="button" accessibilityLabel={`Record a payment on ${c.name}`} onPress={()=>pay(c)} style={{minHeight:36,justifyContent:'center',alignItems:'center',borderRadius:999,borderWidth:1,borderColor:lite?mixColor(a,.55,sf):'rgba(255,255,255,.5)',backgroundColor:lite?mixColor(sf,.7,'transparent'):'rgba(255,255,255,.14)'}}><Text color={ink} style={{fontSize:12.16,fontFamily:fonts.uiSemibold}}>Pay</Text></Pressable>
  </LinearGradient></View>;};
   const pages:CreditCard[][]=[];for(let k=0;k<state.cards.length;k+=4)pages.push(state.cards.slice(k,k+4));
   const grid=(page:CreditCard[])=><View style={{gap:10}}>{[0,2].filter(r=>page[r]).map(r=><View key={r} style={{flexDirection:'row',gap:10,minHeight:236}}>{tile(page[r])}{page[r+1]?tile(page[r+1]):<View style={{flex:1}}/>}</View>)}</View>;
   return pages.length>1?<EntryCarousel items={pages} label="cards" minWidth={2000} itemKey={pg=>pg[0].id} describe={pg=>{const n=state.cards.indexOf(pg[0])+1;return `Cards ${n}–${n+pg.length-1} of ${state.cards.length}`;}} render={grid}/>:pages.length?grid(pages[0]):null;})()}
  {state.cards.length<6?<Pressable accessibilityRole="button" accessibilityLabel="Add a card" onPress={add} style={{minHeight:52,borderWidth:1.5,borderStyle:'dashed',borderColor:mixColor(theme.c.primary,.45),borderRadius:16,alignItems:'center',justifyContent:'center'}}><Text variant="label">+ Add a card</Text></Pressable>:null}
  {state.cards.length?<DebtLab lab={lab} state={state} today={today} ledgerReady={ready} onOpen={onOpen} onPaychecks={onPaychecks} onRemovePayment={onRemovePayment}/>:null}
  {card?<CardDetails card={card} state={state} today={today} onClose={()=>setPicked(null)} onOpen={onOpen} onTransaction={onTransaction} onRemovePayment={onRemovePayment}/>:null}
 </View>;
}
