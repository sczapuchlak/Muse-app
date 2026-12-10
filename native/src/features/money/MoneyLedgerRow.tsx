import React, {useState} from 'react';
import {Pressable, View} from 'react-native';
import {cardAccent, formatMoney, movementKind, type MoneyAction, type MoneySplit, type MoneyState, type MoneyTransaction} from '@/lib/money';
import {Text} from '@native/components/Text';
import {Icon} from '@native/components/Icon';
import {IconButton} from '@native/components/Controls';
import {Sheet} from '@native/components/Screen';
import {OverflowMenu} from '@native/components/OverflowMenu';
import {ChoiceMenu, MuseButton, mixColor} from '@native/components/MusePrimitives';
import {accentColor} from '@native/theme/accent';
import {fonts} from '@native/theme/tokens';
import {useMoneyCardTheme} from './useMoneyCardTheme';

/** MoneyTransactions' row (components/money/MoneyViews.tsx): date, name + TransactionCategory chip, amount + method chip, MuseOverflowMenu Edit/Remove. */
export function MoneyLedgerRow({state,item:t,onEdit,act,dashed}:{state:MoneyState;item:MoneyTransaction;onEdit:()=>void;act?:(a:MoneyAction)=>void;dashed?:boolean}) {
 const {theme}=useMoneyCardTheme(),c=theme.c,[picking,setPicking]=useState(false),category=state.categories.find(x=>x.id===t.categoryId),sub=category?.subcategories.find(s=>s.id===t.subcategoryId),method=state.cards.find(x=>x.id===t.cardId)?.name??state.paymentMethods.find(m=>m.id===t.paymentMethodId)?.name??t.paymentMethod,cardA=cardAccent(state,t.cardId),kind=movementKind(state,t);
 const date=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(`${t.date}T12:00:00Z`));
 const save=(record:MoneyTransaction)=>act?.({type:'save',collection:'transactions',record});
 const controls=(value:Pick<MoneySplit,'categoryId'|'subcategoryId'>,onChange:(patch:Pick<MoneySplit,'categoryId'|'subcategoryId'>)=>void)=>{const current=state.categories.find(x=>x.id===value.categoryId);return <View style={{gap:8}}><ChoiceMenu chip label="Category" value={value.categoryId??''} options={[{id:'',label:'Unassigned'},...state.categories.filter(x=>!x.archived||x.id===value.categoryId).map(x=>({id:x.id,label:x.name}))]} onSelect={next=>onChange({categoryId:next||undefined,subcategoryId:next===value.categoryId?value.subcategoryId:undefined})}/>{current?.subcategories.length?<ChoiceMenu chip label="Subcategory" value={value.subcategoryId??''} options={[{id:'',label:'No subcategory'},...current.subcategories.map(s=>({id:s.id,label:s.name}))]} onSelect={next=>onChange({...value,subcategoryId:next||undefined})}/>:null}</View>;};
 const dot=!t.splits.length&&category?accentColor(theme,category.accent):undefined;
 // Dec 10, her call: the Paychecks row everywhere in Money. A 3px category stripe; row 1 name · amount; row 2 the date
 // and the small category chip, the payment method under the amount; tags / transfer notes only when they exist.
 return <View style={{flexDirection:'row',alignItems:'center',gap:6,borderBottomWidth:1,borderStyle:dashed?'dashed':'solid',borderColor:c.divider,paddingVertical:8,paddingLeft:14}}>
  <View pointerEvents="none" style={{position:'absolute',left:0,top:10,bottom:10,width:3,borderRadius:4,backgroundColor:dot??c.border}}/>
  <View style={{flex:1,minWidth:0,gap:4}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${t.merchant}, ${date}`} onPress={onEdit} style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={{fontFamily:fonts.uiSemibold,fontSize:15,lineHeight:19.5}}>{t.merchant}</Text></Pressable>
    <Text style={{fontFamily:fonts.editorialSemibold,fontSize:16,lineHeight:21,fontVariant:['tabular-nums']}}>{formatMoney(t.amountCents)}</Text>
   </View>
   <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
    <View style={{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:6}}>
     <Text numberOfLines={1} style={{fontFamily:fonts.ui,fontSize:11.84,lineHeight:16.6,color:c.muted,flexShrink:0}}>{date}</Text>
     <Pressable accessibilityRole="button" accessibilityLabel={`Change category for ${t.merchant}`} disabled={!act} onPress={()=>setPicking(true)} hitSlop={{top:10,bottom:10}} style={{flexDirection:'row',alignItems:'center',gap:4,minHeight:24,paddingVertical:1,paddingHorizontal:8,borderRadius:999,borderWidth:1,borderColor:dot?mixColor(dot,.6,c.border):c.border,backgroundColor:dot?mixColor(dot,.12,c.surfaceControl):c.surfaceControl,flexShrink:1,minWidth:0}}>
      {dot?<View style={{width:7,height:7,borderRadius:4,backgroundColor:dot}}/>:null}
      <Text numberOfLines={1} style={{fontFamily:fonts.uiMedium,fontSize:11.2,lineHeight:14.5,flexShrink:1}}>{t.splits.length?`${t.splits.length} splits`:category?.name??'Unassigned'}{sub&&!t.splits.length?` / ${sub.name}`:''}</Text>
      {act?<View style={{opacity:.55}}><Icon name="chevron" size={10} color={c.text}/></View>:null}
     </Pressable>
    </View>
    {method?<View style={{maxWidth:110,flexDirection:'row',gap:4,alignItems:'center',borderRadius:999,borderWidth:1,borderColor:cardA?mixColor(accentColor(theme,cardA),.45,c.divider):c.border,paddingHorizontal:7}}>{cardA?<View style={{width:6,height:6,borderRadius:3,backgroundColor:accentColor(theme,cardA)}}/>:null}<Text numberOfLines={1} tone="muted" style={{fontSize:10.56,lineHeight:15,flexShrink:1}}>{method}</Text></View>:null}
   </View>
   {t.tagIds.length?<Text tone="muted" style={{fontSize:10.4}}>{t.tagIds.map(id=>`#${state.tags.find(tag=>tag.id===id)?.name??'Archived tag'}`).join(' ')}</Text>:null}
   {kind==='transfer'||kind==='part-card-payment'?<Text tone="muted" style={{fontSize:10.4}}>{kind==='transfer'?'Transfer · not counted as spending':'Part card payment · that part isn’t counted as spending'}</Text>:null}
  </View>
  <OverflowMenu label={t.merchant} trigger={open=><Pressable accessibilityRole="button" accessibilityLabel={`More options for ${t.merchant}`} hitSlop={8} onPress={open} style={{width:28,height:44,alignItems:'center',justifyContent:'center'}}><Icon name="more" size={18} color={c.text}/></Pressable>} actions={[{id:'edit',label:'Edit transaction',onSelect:onEdit},...(act?[{id:'remove',label:'Remove transaction',destructive:true,onSelect:()=>act({type:'remove',collection:'transactions',id:t.id})}]:[])]}/>
  {picking?<Sheet visible popover title={`Categories for ${t.merchant}`} onClose={()=>setPicking(false)}><View style={{gap:12}}>{t.splits.length?<>{t.splits.map(split=><View key={split.id} style={{gap:6}}><Text variant="label">{formatMoney(split.amountCents)}</Text>{controls(split,patch=>save({...t,splits:t.splits.map(s=>s.id===split.id?{...s,...patch}:s)}))}</View>)}<Text variant="meta" tone="muted">Only classification changes here. Split amounts and any unassigned remainder stay intact.</Text></>:controls(t,patch=>save({...t,...patch}))}<MuseButton label="Done" onPress={()=>setPicking(false)}/></View></Sheet>:null}
 </View>;
}
