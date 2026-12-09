import React from 'react';
import {Pressable, View} from 'react-native';
import {cardAccent, formatMoney, movementKind, type MoneyState, type MoneyTransaction} from '@/lib/money';
import {Text} from '@native/components/Text';
import {IconButton} from '@native/components/Controls';
import {ChoiceMenu, mixColor} from '@native/components/MusePrimitives';
import {accentColor} from '@native/theme/accent';
import {fonts} from '@native/theme/tokens';
import {useMoneyCardTheme} from './useMoneyCardTheme';

/** MoneyViews' original shared ledger: date, identity/category, amount/method, overflow. */
export function MoneyLedgerRow({state,item:t,onEdit,onRemove}:{state:MoneyState;item:MoneyTransaction;onEdit:()=>void;onRemove?:()=>void}) {
 const {theme}=useMoneyCardTheme(),category=state.categories.find(c=>c.id===t.categoryId),sub=category?.subcategories.find(s=>s.id===t.subcategoryId),a=accentColor(theme,category?.accent),method=state.cards.find(c=>c.id===t.cardId)?.name??state.paymentMethods.find(m=>m.id===t.paymentMethodId)?.name??t.paymentMethod,cardColor=accentColor(theme,cardAccent(state,t.cardId)),kind=movementKind(state,t);
 const date=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(`${t.date}T12:00:00Z`));
 return <View style={{borderTopWidth:1,borderColor:theme.c.divider,paddingVertical:8,flexDirection:'row',gap:6,alignItems:'center',minHeight:56}}>
  <Text tone="muted" style={{fontSize:11.52,width:35}}>{date}</Text>
  <View style={{flex:1,minWidth:0,gap:4}}>
   <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${t.merchant}`} onPress={onEdit} hitSlop={{top:6,bottom:6,left:0,right:0}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:14.08}}>{t.merchant}</Text></Pressable>
   <Text color={a} style={{alignSelf:'flex-start',fontSize:10.88,paddingHorizontal:7,paddingVertical:2,borderRadius:999,borderWidth:1,borderColor:mixColor(a,.25),backgroundColor:mixColor(a,.1)}}>{category?`${category.name}${sub?` › ${sub.name}`:''}`:t.splits.length?'Split':'Unassigned'}</Text>
   {t.tagIds.length?<Text tone="muted" style={{fontSize:11.52}}>{t.tagIds.map(id=>`#${state.tags.find(tag=>tag.id===id)?.name??'Archived tag'}`).join(' ')}</Text>:null}
   {kind==='transfer'||kind==='part-card-payment'?<Text tone="muted" style={{fontSize:11.52}}>{kind==='transfer'?'Transfer · not counted as spending':'Part card payment · that part isn’t counted as spending'}</Text>:null}
  </View>
  <View style={{maxWidth:110,alignItems:'flex-end',gap:4}}><Text style={{fontFamily:fonts.editorialSemibold,fontSize:16}}>{formatMoney(t.amountCents)}</Text><View style={{maxWidth:110,flexDirection:'row',gap:4,alignItems:'center',borderRadius:999,borderWidth:1,borderColor:theme.c.border,paddingHorizontal:7,paddingVertical:1}}>{t.cardId?<View style={{width:6,height:6,borderRadius:2,backgroundColor:cardColor}}/>:null}<Text numberOfLines={1} tone="muted" style={{fontSize:10.56,flexShrink:1}}>{method}</Text></View></View>
  {onRemove?<ChoiceMenu label={`Options for ${t.merchant}`} value="" options={[{id:'',label:'···'},{id:'edit',label:'Edit transaction'},{id:'remove',label:'Remove transaction'}]} onSelect={value=>value==='edit'?onEdit():value==='remove'?onRemove():undefined} style={{width:44}}/>:<IconButton icon="more" label={`Options for ${t.merchant}`} onPress={onEdit}/>}
 </View>;
}
