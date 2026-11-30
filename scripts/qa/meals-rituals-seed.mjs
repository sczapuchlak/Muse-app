// Realistic Wellness → Meals and Rituals data for QA of Meals V2 (seven day columns) and the Rituals week glow-up.
// Local disposable accounts only. Shapes follow lib/models.ts, lib/nourish.ts and lib/rituals.ts.
import {load} from '../../tests/helpers.mjs';
const {shiftDate,weekDates}=load('lib/dates'),{readWellness,writeWellness}=load('lib/data/wellness'),{readRituals,writeRituals}=load('lib/data/rituals');
const id=()=>crypto.randomUUID();

export async function seedMeals(client,today,{heavy=false}={}){
 const snap=await readWellness(client),week=weekDates(today),now=new Date().toISOString();
 const saved=[['Lemon herb salmon bowl',['dinner','lunch'],{calories:620,protein:42}],['Berry overnight oats',['breakfast'],{calories:380,protein:18,carbs:52,fat:9}],['Pesto pasta with peas',['dinner']],['Sheet-pan chicken',['dinner','lunch'],{protein:38}],['Lentil soup',['lunch','dinner']]].map(([name,mealTypes,nutrition])=>({id:id(),name,mealTypes,...(nutrition?{nutrition}:{}),createdAt:now}));
 const by=Object.fromEntries(saved.map(m=>[m.name,m]));
 let order=0;const meal=(day,slot,title,extra={})=>{const s=by[title];return {id:id(),date:week[day],slot,title,recipeId:null,...(s?{savedMealId:s.id,...(s.nutrition?{nutrition:s.nutrition}:{})}:{}),order:order++,createdAt:now,...extra};};
 const assignments=[meal(0,'dinner','Lemon herb salmon bowl'),meal(1,'breakfast','Berry overnight oats'),meal(1,'breakfast','Coffee with oat milk'),meal(1,'dinner','Pesto pasta with peas'),meal(1,'snacks','Apple and peanut butter',{nutrition:{calories:0}}),meal(2,'dinner','Sheet-pan chicken'),meal(2,'lunch','Chicken salad',{note:'Use the leftover chicken'}),meal(3,'lunch','Lentil soup'),meal(3,'dinner','Leftovers'),
  meal(4,'breakfast','Eggs'),meal(4,'breakfast','Toast'),meal(4,'breakfast','Fruit'),meal(4,'lunch','Sheet-pan chicken'),meal(4,'dinner','Lentil soup'),meal(5,'breakfast','Berry overnight oats'),meal(5,'dinner','Dinner out'),meal(6,'lunch','Picnic in the park'),meal(6,'dinner','Pesto pasta with peas'),meal(6,'snacks','Dark chocolate'),
  ...(heavy?[meal(2,'breakfast','Greek yogurt parfait with granola, honey and a very long description of berries'),meal(2,'breakfast','Matcha latte'),meal(2,'lunch','Big salad'),meal(2,'snacks','Hummus and carrots'),meal(2,'snacks','Almonds'),meal(2,'dinner','Roasted vegetables')]:[]),
  {...meal(0,'dinner','Last week’s tacos'),date:shiftDate(week[0],-3)}];
 await writeWellness(client,snap.revision,id(),{...snap.state,savedMeals:saved,assignments});
 return {assignments,saved};
}

export async function seedRituals(client,today,{weekOf=today}={}){
 const snap=await readRituals(client),week=weekDates(weekOf),start=shiftDate(week[0],-21),now=new Date().toISOString();
 const groups=[['glow','sparkle','pop',{colors:['#ff4fa3','#ff8ac2'],angle:180}],['move','movement','warm',{colors:['#d7f24a','#9be15d'],angle:180}],['focus','favorite','info',{colors:['#28d7e8','#36b5ff'],angle:180}],['unwind','moon','secondary','secondary-pop']].map(([name,icon,accent,gradient])=>({id:id(),name,icon,accent,collapsed:false,gradient}));
 const r=(g,name,emoji,extra={})=>({id:id(),name,emoji,groupId:groups[g].id,type:'checkbox',goal:1,unit:'check-in',recurrence:{kind:'daily'},startDate:start,createdAt:now,status:'active',...extra});
 const rituals=[r(0,'water','💧',{type:'numeric',goal:64,unit:'oz',connection:{metric:'water',since:start,unit:'oz',followGoal:true}}),r(0,'vitamins','💊'),r(0,'gua sha','🩷'),r(0,'no alcohol','🚱'),r(1,'steps','👣',{type:'numeric',goal:8000,unit:'steps'}),r(1,'sunshine walk','☀️'),r(1,'lift!','🏋️',{timesPerWeek:4}),r(2,'read a book','📖',{type:'duration',goal:20,unit:'min'}),r(2,'journal','✏️'),r(2,'meditate','🪷',{type:'duration',goal:20,unit:'min'}),r(3,'in bed by 11:30','🛏️',{recurrence:{kind:'weekdays',weekdays:[1,2,3,4]}}),r(3,'nighttime skincare','🌙')];
 const e=(ri,day,value=1)=>({id:id(),ritualId:rituals[ri].id,date:week[day],value,updatedAt:now});
 const marks=[[0,[0,1,2,3,4]],[2,[2,3]],[3,[1,2,3]],[5,[1]],[6,[3]],[8,[0,1,2,3]],[11,[0,1,2,3]],[10,[0,1]]];
 const entries=[...marks.flatMap(([ri,days])=>days.filter(d=>week[d]<=today).map(d=>e(ri,d))),...[0,2,3].filter(d=>week[d]<=today).map(d=>e(7,d,25)),...[0,1,2,3].filter(d=>week[d]<=today).map(d=>e(9,d,20)),...(week[1]<=today?[e(4,1,5200)]:[])];
 await writeRituals(client,snap.revision,id(),{...snap.state,groups,rituals,entries});
 return {groups,rituals,entries};
}
