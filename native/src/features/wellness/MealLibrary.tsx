import React, { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { mealLabels, mealSlots, type MealNutrition, type MealSlot } from '@/lib/models';
import { nutritionFields, nutritionLabels, safeMealLink, savedMealsFor, sortSavedMeals, validNutrition, type SavedMeal, type SavedMealSort } from '@/lib/nourish';
import type { WellnessState } from '@/lib/wellness';
import { Card } from '@native/components/Surfaces';
import { Section, Sheet } from '@native/components/Screen';
import { Button, Chip, Field, IconButton, Row } from '@native/components/Controls';
import { ChoiceMenu } from '@native/components/MusePrimitives';
import { Text } from '@native/components/Text';
import type { WellnessStore } from './Goals';
/** Meal definitions stay separate from dated occurrences; edits never rewrite meals already planned. */
export function MealLibrary({state,store}:{state:WellnessState;store:WellnessStore}) {
 const [open,setOpen]=useState(false),[editor,setEditor]=useState<SavedMeal|'new'|null>(null),[filter,setFilter]=useState<MealSlot|'all'>('all'),[query,setQuery]=useState(''),[sort,setSort]=useState<SavedMealSort>('az');
 const list=sortSavedMeals(savedMealsFor(state,filter,query),sort);
 return <Section title="Saved meals" detail={`${state.savedMeals.length} saved · reuse them when adding a meal`} action={<Button compact kind="ghost" label={open?'Hide library':'Open library'} onPress={()=>setOpen(!open)}/>}>
  {open?<><View style={{flexDirection:'row',gap:8,alignItems:'center'}}><View style={{flex:1}}><Field accessibilityLabel="Find a saved meal" placeholder="Find a meal…" value={query} onChangeText={setQuery}/></View><IconButton icon="plus" label="Add saved meal" onPress={()=>setEditor('new')}/></View><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}><Chip label="All" selected={filter==='all'} onPress={()=>setFilter('all')}/>{mealSlots.map(m=><Chip key={m} label={mealLabels[m]} selected={filter===m} onPress={()=>setFilter(m)}/>)}</View><ChoiceMenu label="Sort saved meals" value={sort} onSelect={v=>setSort(v as SavedMealSort)} options={[{id:'az',label:'Name: A–Z'},{id:'za',label:'Name: Z–A'},{id:'newest',label:'Recently added'},{id:'oldest',label:'Oldest added'}]}/>
   {list.map(meal=><Card key={meal.id} pad={12}><Section title={meal.name} detail={meal.mealTypes.map(m=>mealLabels[m]).join(' · ')||'Any meal'} action={<IconButton icon="edit" label={`Edit ${meal.name}`} onPress={()=>setEditor(meal)}/>}>
    {meal.note?<Text variant="body" tone="muted">{meal.note}</Text>:null}<View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>{nutritionFields.map(n=>meal.nutrition?.[n]!==undefined?<Text key={n} variant="meta" tone="muted">{meal.nutrition[n]} {n==='calories'?'kcal':`g ${n}`}</Text>:null)}</View>
    <View style={{flexDirection:'row',gap:8}}>{meal.link&&safeMealLink(meal.link)?<Button compact kind="ghost" label="Open link" onPress={()=>void Linking.openURL(safeMealLink(meal.link)!)}/>:null}<Button compact kind="ghost" label="Remove saved meal" onPress={()=>Alert.alert('Remove this saved meal?','Meals already on your calendar keep their name and nutrition.',[{text:'Keep',style:'cancel'},{text:'Remove',style:'destructive',onPress:()=>store.dispatch({kind:'meal',action:{type:'saved/remove',id:meal.id}})}])}/></View>
   </Section></Card>)}{!list.length?<Text variant="body" tone="muted">{query||filter!=='all'?'No saved meals match. Try All or another search.':'A good meal is worth remembering. Save your first one.'}</Text>:null}
  </>:null}
  {editor?<SavedMealEditor key={editor==='new'?'new':editor.id} initial={editor==='new'?null:editor} state={state} store={store} onClose={()=>setEditor(null)}/>:null}
 </Section>;
}
export function NutritionFields({value,onChange}:{value:Record<keyof MealNutrition,string>;onChange:(v:Record<keyof MealNutrition,string>)=>void}) {
 return <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{nutritionFields.map(n=><View key={n} style={{width:'47%',flexGrow:1}}><Field label={nutritionLabels[n]} accessibilityLabel={`Meal ${n}`} value={value[n]} keyboardType="decimal-pad" onChangeText={v=>onChange({...value,[n]:v})}/></View>)}</View>;
}
export const nutritionDraft=(n?:MealNutrition)=>Object.fromEntries(nutritionFields.map(k=>[k,n?.[k]?.toString()??''])) as Record<keyof MealNutrition,string>;
export const nutritionValue=(v:Record<keyof MealNutrition,string>)=>Object.fromEntries(nutritionFields.filter(k=>v[k].trim()).map(k=>[k,Number(v[k])])) as MealNutrition;
function SavedMealEditor({initial,state,store,onClose}:{initial:SavedMeal|null;state:WellnessState;store:WellnessStore;onClose:()=>void}) {
 const [name,setName]=useState(initial?.name??''),[note,setNote]=useState(initial?.note??''),[link,setLink]=useState(initial?.link??''),[types,setTypes]=useState<MealSlot[]>(initial?.mealTypes??[]),[nutrition,setNutrition]=useState(()=>nutritionDraft(initial?.nutrition)),[error,setError]=useState(''),[id]=useState(initial?.id??crypto.randomUUID());
 const save=()=>{if(!name.trim()||store.getSnapshot().error)return;const macros=nutritionValue(nutrition);if(link.trim()&&!safeMealLink(link)){setError('Use a full http or https link.');return;}if(!validNutrition(macros)){setError('Nutrition values must be finite numbers, zero or greater.');return;}if(state.savedMeals.some(m=>m.id!==id&&m.name.toLowerCase()===name.trim().toLowerCase())){setError('A saved meal already uses that name.');return;}store.dispatch({kind:'meal',action:{type:'saved/save',meal:{id,name:name.trim(),note:note.trim()||undefined,link:link.trim()||undefined,mealTypes:types,nutrition:macros,createdAt:initial?.createdAt??new Date().toISOString()}}});onClose();};
 return <Sheet visible title={initial?'Edit saved meal':'Add saved meal'} onClose={onClose} onDone={save} doneLabel="Save meal" doneDisabled={!name.trim()}><Field accessibilityLabel="Saved meal name" label="Name" value={name} onChangeText={setName} maxLength={160}/><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{mealSlots.map(m=><Chip key={m} label={mealLabels[m]} selected={types.includes(m)} onPress={()=>setTypes(types.includes(m)?types.filter(t=>t!==m):[...types,m])}/>)}</View><Field label="Note (optional)" value={note} onChangeText={setNote} multiline maxLength={500}/><Field label="Link (optional)" value={link} onChangeText={setLink} autoCapitalize="none"/><NutritionFields value={nutrition} onChange={setNutrition}/>{error?<Text variant="meta" tone="urgency">{error}</Text>:null}</Sheet>;
}
