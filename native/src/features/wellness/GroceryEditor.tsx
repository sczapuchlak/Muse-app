import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import type { GroceryItem, GrocerySection } from '@/lib/nourish';
import { Sheet } from '@native/components/Screen';
import { Button, Chip, Field } from '@native/components/Controls';
import type { WellnessStore } from './Goals';
export function GroceryEditor({item,sections,store,onClose}:{item:GroceryItem;sections:GrocerySection[];store:WellnessStore;onClose:()=>void}) {
 const [name,setName]=useState(item.name),[quantity,setQuantity]=useState(item.quantity??''),[note,setNote]=useState(item.note??''),[sectionId,setSection]=useState(item.sectionId);
 return <Sheet visible title="Edit grocery item" onClose={onClose} onDone={()=>{if(!name.trim()||store.getSnapshot().error)return;store.dispatch({kind:'meal',action:{type:'grocery/save',item:{...item,name:name.trim(),quantity:quantity.trim()||undefined,note:note.trim()||undefined,sectionId}}});onClose();}} doneDisabled={!name.trim()}><Field label="Item" accessibilityLabel="Grocery item name" value={name} onChangeText={setName} maxLength={160}/><Field label="Quantity" accessibilityLabel="Grocery quantity" value={quantity} onChangeText={setQuantity}/><Field label="Note" value={note} onChangeText={setNote} maxLength={500} multiline/><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{sections.map(s=><Chip key={s.id} label={s.name} selected={s.id===sectionId} onPress={()=>setSection(s.id)}/>)}</View><Button kind="danger" label="Delete grocery item" onPress={()=>Alert.alert('Delete grocery item?',item.name,[{text:'Keep',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>{if(store.getSnapshot().error)return;store.dispatch({kind:'meal',action:{type:'grocery/remove',id:item.id}});onClose();}}])}/></Sheet>;
}
