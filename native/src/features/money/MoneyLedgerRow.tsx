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
 return <View style={{borderBottomWidth:1,borderStyle:dashed?'dashed':'solid',borderColor:c.divider,paddingVertical:8,paddingHorizontal:6,gap:2}}>
  <Text tone="muted" style={{fontSize:9.6}}>{date}</Text>
  <View style={{flexDirection:'row',gap:4,alignItems:'center'}}>
   <View style={{flex:1,minWidth:0,alignItems:'flex-start'}}>
    {/* Dec 10, her call: the category chip sits right beside the name (Production stacks it under). */}
    <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',columnGap:6,maxWidth:'100%'}}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${t.merchant}`} onPress={onEdit} style={{minHeight:44,justifyContent:'center',padding:4,flexShrink:1}}><Text numberOfLines={2} style={{fontFamily:fonts.uiSemibold,fontSize:15.2,lineHeight:20}}>{t.merchant}</Text></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={`Change category for ${t.merchant}`} disabled={!act} onPress={()=>setPicking(true)} style={{flexDirection:'row',alignItems:'center',gap:6,minHeight:32,paddingVertical:4,paddingHorizontal:9,borderRadius:999,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceSubtle,maxWidth:'100%',flexShrink:1}}>
     {dot?<View style={{width:7,height:7,borderRadius:4,borderWidth:1,borderColor:mixColor(c.text,.35),backgroundColor:dot}}/>:null}
     <Text numberOfLines={1} style={{fontSize:10.72,flexShrink:1}}>{t.splits.length?`${t.splits.length} splits`:category?.name??'Unassigned'}{sub&&!t.splits.length?` / ${sub.name}`:''}</Text>
     {act?<Icon name="chevron" size={13} color={c.text}/>:null}
    </Pressable>
    </View>
    {t.tagIds.length?<Text tone="muted" style={{fontSize:10.4,marginTop:2}}>{t.tagIds.map(id=>`#${state.tags.find(tag=>tag.id===id)?.name??'Archived tag'}`).join(' ')}</Text>:null}
    {kind==='transfer'||kind==='part-card-payment'?<Text tone="muted" style={{fontSize:10.4,marginTop:2}}>{kind==='transfer'?'Transfer · not counted as spending':'Part card payment · that part isn’t counted as spending'}</Text>:null}
   </View>
   <View style={{alignItems:'flex-end',gap:2}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:14.4}}>{formatMoney(t.amountCents)}</Text>{method?<View style={{maxWidth:110,flexDirection:'row',gap:4,alignItems:'center',borderRadius:999,borderWidth:1,borderColor:cardA?mixColor(accentColor(theme,cardA),.45,c.divider):c.border,paddingHorizontal:7}}>{cardA?<View style={{width:6,height:6,borderRadius:3,backgroundColor:accentColor(theme,cardA)}}/>:null}<Text numberOfLines={1} tone="muted" style={{fontSize:10.56,flexShrink:1}}>{method}</Text></View>:null}</View>
   <OverflowMenu label={t.merchant} trigger={open=><IconButton icon="more" label={`More options for ${t.merchant}`} onPress={open}/>} actions={[{id:'edit',label:'Edit transaction',onSelect:onEdit},...(act?[{id:'remove',label:'Remove transaction',destructive:true,onSelect:()=>act({type:'remove',collection:'transactions',id:t.id})}]:[])]}/>
  </View>
  {picking?<Sheet visible popover title={`Categories for ${t.merchant}`} onClose={()=>setPicking(false)}><View style={{gap:12}}>{t.splits.length?<>{t.splits.map(split=><View key={split.id} style={{gap:6}}><Text variant="label">{formatMoney(split.amountCents)}</Text>{controls(split,patch=>save({...t,splits:t.splits.map(s=>s.id===split.id?{...s,...patch}:s)}))}</View>)}<Text variant="meta" tone="muted">Only classification changes here. Split amounts and any unassigned remainder stay intact.</Text></>:controls(t,patch=>save({...t,...patch}))}<MuseButton label="Done" onPress={()=>setPicking(false)}/></View></Sheet>:null}
 </View>;
}
