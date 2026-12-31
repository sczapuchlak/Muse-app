"use client";
import {WellnessCapture,WellnessSaveStatus} from "../WellnessStore";
import {useDailyData} from "../daily/DailyData";
import { MuseSectionNav } from "../MuseSectionNav";
import { useEffect,useState } from "react";
import { useRouter,useSearchParams } from "next/navigation";
import { validDate } from "@/lib/dates";
import { dailyEditSample } from "@/lib/daily-edit-data";
import { type DailyMealAssignment,type MealSlot as Slot } from "@/lib/models";
import { useMuseDate } from "../MuseSession";
import { useMuseToday } from "../useMuseToday";
import { MusePageHeader } from "../MusePageHeader";
import { DateNavigator } from "../DateNavigator";
import { useNourish } from "../NourishStore";
import { GroceryList } from "./GroceryList";
import { useMuseSpark } from "../MuseSpark";
import { type MealOpen,type MealPlace } from "./MealSlot";
import { MealWeek } from "./MealWeek";
import { MealEditor } from "./MealEditor";
import { MealPlacementEditor } from "./MealPlacementEditor";
import { SavedMealLibrary } from "./SavedMealLibrary";
import { MealIdeas } from "./MealIdeas";
import { Mood } from "../mood/Mood";
import { WellnessGoals } from "./WellnessGoals";
import { MuseCanvas } from "../design/MuseCanvas";
import "./Nourish.css";

type Editor={kind:"meal";date:string;slot:Slot;initial?:DailyMealAssignment;anchor:HTMLElement;onSaved:()=>void}|{kind:"place";meal:DailyMealAssignment;mode:"move"|"copy";anchor:HTMLElement};
export function Nourish() {const {profile}=useDailyData();
  const [date,setDate]=useMuseDate(dailyEditSample.date.iso),[editor,setEditor]=useState<Editor|null>(null);
  const query=useSearchParams(),router=useRouter(),today=useMuseToday(profile.timeZone),{trigger,spark}=useMuseSpark();
  const requested=query.get("date");
  const {state}=useNourish();
  // Wellness opens on Mood; meal links name view=plan explicitly.
  const savedRequested=query.get("view")==="saved-meals";
  // #98: Saved Meals lives inside Plan as a collapsed section; its old link opens Plan with it expanded.
  const view=savedRequested?"plan":query.get("view")==="grocery"?"grocery":query.get("view")==="goals"?"goals":query.get("view")==="plan"?"plan":"mood";
  useEffect(()=>{if(validDate(requested))setDate(requested);},[requested,setDate]);
  function changeDate(next:string){setDate(next);router.replace(`/nourish?date=${next}&view=${view}`,{scroll:false});}
  const onOpen:MealOpen=(entryDate,slot,anchor,onSaved,initial)=>setEditor({kind:"meal",date:entryDate,slot,anchor,onSaved,initial});
  const onPlace:MealPlace=(meal,mode,anchor)=>setEditor({kind:"place",meal,mode,anchor});
  return <main className="muse-page muse-nourish-page">
    <MusePageHeader title="Wellness"><DateNavigator date={date} onChange={changeDate}/></MusePageHeader>
    <MuseCanvas nav={<MuseSectionNav label="Wellness sections" current={view} items={[{id:"mood",label:"Mood"},{id:"goals",label:"Goals"},{id:"plan",label:"Meals"},{id:"grocery",label:"Grocery List"}].map((item)=>({...item,href:`/nourish?date=${date}&view=${item.id}`}))}/>}>
    {view==="mood"?<Mood embedded onDateChange={changeDate}/>:<><WellnessCapture>
    {view==="plan"&&<>
    <MealWeek date={date} today={today} onDate={changeDate} onOpen={onOpen} onPlace={onPlace} spark={spark}/>
    <MealIdeas date={date}/>
    <details className="muse-saved-meals-drawer" open={savedRequested||undefined}><summary><span>Saved meals</span><small>{state.savedMeals.length} saved · reuse them when adding a meal</small></summary><SavedMealLibrary/></details>
    </>}
    {view==="goals"&&<WellnessGoals today={today} timeZone={profile.timeZone} date={date} onDate={changeDate}/>}
    {view==="grocery"&&<GroceryList/>}
    {editor?.kind==="meal"&&<MealEditor date={editor.date} slot={editor.slot} initial={editor.initial} anchor={editor.anchor} onSaved={editor.onSaved} onClose={()=>setEditor(null)}/>}
    {editor?.kind==="place"&&<MealPlacementEditor meal={editor.meal} mode={editor.mode} anchor={editor.anchor} onSaved={trigger} onClose={()=>setEditor(null)}/>}
    </WellnessCapture><footer className="muse-footer"><WellnessSaveStatus/>{view==="goals"?"Goals and their history save to your account.":"Meals and groceries save to your account."}</footer></>}
    </MuseCanvas>
  </main>;
}
