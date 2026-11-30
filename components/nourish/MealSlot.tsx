"use client";
import { useState } from "react";
import { mealLabels, type DailyMealAssignment, type MealSlot as Slot } from "@/lib/models";
import { mealsFor } from "@/lib/nourish";
import { dateLabel } from "@/lib/dates";
import { useNourish } from "../NourishStore";
import { MealMacros } from "./MealMacros";
import { useMuseSpark } from "../MuseSpark";
import { useMuseDropTarget } from "../useMuseDropTarget";
import { MuseOverflowMenu } from "../MuseOverflowMenu";
import { MuseIcon } from "../MuseIcon";
import { MuseMark } from "../design/MuseHeading";
import { mealMarks } from "./mealMarks";
export const MEAL_DRAG_TYPE="application/x-muse-meal";
export type MealOpen=(date:string,slot:Slot,anchor:HTMLElement,onSaved:()=>void,assignment?:DailyMealAssignment)=>void;
export type MealPlace=(assignment:DailyMealAssignment,mode:"move"|"copy",anchor:HTMLElement)=>void;

/** One planned meal: its name opens the editor; ⋯ holds Edit, Move, Copy and Remove. Drag it to another day or meal. */
function MealItem({meal,onOpen,onPlace,onSaved}:{meal:DailyMealAssignment;onOpen:MealOpen;onPlace:MealPlace;onSaved:()=>void}) {
  const {dispatch}=useNourish();
  const [dragging,setDragging]=useState(false);
  // The ⋯ trigger is the anchor for drawers it opens, so focus returns to this card.
  const anchor=(id:string)=>document.querySelector<HTMLElement>(`[data-meal-id="${id}"] .muse-overflow-trigger`)??document.body;
  return <li className="muse-mw-meal muse-drag-surface" data-meal-id={meal.id} data-dragging={dragging} draggable onDragStart={(event)=>{if((event.target as Element).closest("button,input,a")){event.preventDefault();return;}setDragging(true);event.dataTransfer.setData(MEAL_DRAG_TYPE,meal.id);event.dataTransfer.effectAllowed="move";}} onDragEnd={()=>setDragging(false)}>
    <button type="button" className="muse-mw-meal-title" title={meal.title} onClick={(event)=>onOpen(meal.date,meal.slot,event.currentTarget,onSaved,meal)}>{meal.title}</button>
    <MuseOverflowMenu label={meal.title} actions={[
      {id:"edit",label:"Edit meal",onSelect:()=>onOpen(meal.date,meal.slot,anchor(meal.id),onSaved,meal)},
      {id:"move",label:"Move to another day",onSelect:()=>onPlace(meal,"move",anchor(meal.id))},
      {id:"copy",label:"Copy to other days",onSelect:()=>onPlace(meal,"copy",anchor(meal.id))},
      {id:"remove",label:"Remove from this day",destructive:true,onSelect:()=>dispatch({type:"assignment/remove",id:meal.id})},
    ]}/>
    <MealMacros nutrition={meal.nutrition}/>
  </li>;
}

/** One meal (Breakfast, Lunch, Dinner or Snacks) inside a day column: its meals stack at their natural height. */
export function MealSlot({date,slot,onOpen,onPlace}:{date:string;slot:Slot;onOpen:MealOpen;onPlace:MealPlace}) {
  const {state,dispatch}=useNourish(), {trigger,spark}=useMuseSpark();
  const meals=mealsFor(state,date,slot);
  const {active,dropProps}=useMuseDropTarget(MEAL_DRAG_TYPE,(id)=>{const meal=state.assignments.find((item)=>item.id===id);if(meal&&(meal.date!==date||meal.slot!==slot)){dispatch({type:"assignment/move",id,date,slot});trigger();}});
  const label=slot==="snacks"?"snack":slot;
  const add=<button className="muse-mw-add" type="button" aria-label={`Add ${meals.length?"another ":""}${label} on ${dateLabel(date)}`} title={`Add ${label}`} onClick={(event)=>onOpen(date,slot,event.currentTarget,trigger)}><MuseIcon name="plus" size={13}/>{!meals.length&&<span>Add</span>}</button>;
  return <section className="muse-mw-slot muse-drop-zone" data-slot={slot} data-drop-active={active} data-empty={!meals.length || undefined} aria-label={`${mealLabels[slot]}, ${dateLabel(date)}`} {...dropProps}>
    <h3 className="muse-mw-slot-title"><MuseMark icon={mealMarks[slot].icon} tone={mealMarks[slot].tone} size="sm" className="muse-mw-slot-mark"/><span className="muse-mw-slot-name">{mealLabels[slot]}</span>{meals.length>0&&add}</h3>
    {meals.length>0?<ul className="muse-mw-meals">{meals.map((meal)=><MealItem key={meal.id} meal={meal} onOpen={onOpen} onPlace={onPlace} onSaved={trigger}/>)}</ul>:add}
    <span className="muse-mw-feedback" aria-hidden="true">{spark}</span>
  </section>;
}
