/**
 * Apple Health types Muse can read (read-only). Shared by Muse for iPhone, which reads Health and stores one total per
 * local date in health_daily_metrics, and by Rituals, which connect to a key here (connection metric 'health',
 * typeId = key). Keys are stable: they are saved in rituals and in health_daily_metrics.metric.
 */
export type HealthGroup='Activity'|'Workouts'|'Mind & sleep'|'Nutrition';
export type HealthUnit='steps'|'mi'|'kcal'|'min'|'hr'|'floors'|'g'|'mg'|'mL'|'sessions';
export type HealthType={key:string;label:string;unit:HealthUnit;group:HealthGroup;/** Counts fit weekly targets; minutes fit duration rituals. */kind:'count'|'quantity'|'duration'};

/** Workout families, read from Apple Health workouts (any device or app that saves workouts to Health). */
export const healthWorkouts=[
 {id:'any',label:'Any workout'},{id:'walking',label:'Walk'},{id:'running',label:'Run'},{id:'hiking',label:'Hike'},
 {id:'cycling',label:'Cycle'},{id:'strength',label:'Strength training'},{id:'flexibility',label:'Stretching'},
 {id:'yoga',label:'Yoga'},{id:'pilates',label:'Pilates'},{id:'hiit',label:'HIIT'},{id:'dance',label:'Dance'},
 {id:'swimming',label:'Swim'},{id:'core',label:'Core training'},{id:'elliptical',label:'Elliptical'},
 {id:'rowing',label:'Rowing'},{id:'barre',label:'Barre'},{id:'mindAndBody',label:'Mind & body'},{id:'other',label:'Other workout'},
] as const;
export type HealthWorkoutId=typeof healthWorkouts[number]['id'];

const base:HealthType[]=[
 {key:'steps',label:'Steps',unit:'steps',group:'Activity',kind:'quantity'},
 {key:'distance',label:'Walking + running distance',unit:'mi',group:'Activity',kind:'quantity'},
 {key:'activeEnergy',label:'Active energy',unit:'kcal',group:'Activity',kind:'quantity'},
 {key:'exerciseMinutes',label:'Exercise minutes',unit:'min',group:'Activity',kind:'duration'},
 {key:'standHours',label:'Stand hours',unit:'hr',group:'Activity',kind:'quantity'},
 {key:'flights',label:'Flights climbed',unit:'floors',group:'Activity',kind:'quantity'},
 {key:'daylight',label:'Time in daylight',unit:'min',group:'Activity',kind:'duration'},
 {key:'mindful',label:'Mindful minutes',unit:'min',group:'Mind & sleep',kind:'duration'},
 {key:'sleep',label:'Sleep',unit:'hr',group:'Mind & sleep',kind:'quantity'},
 {key:'water',label:'Water',unit:'mL',group:'Nutrition',kind:'quantity'},
 {key:'protein',label:'Protein',unit:'g',group:'Nutrition',kind:'quantity'},
 {key:'calories',label:'Calories eaten',unit:'kcal',group:'Nutrition',kind:'quantity'},
 {key:'carbs',label:'Carbs',unit:'g',group:'Nutrition',kind:'quantity'},
 {key:'fat',label:'Fat',unit:'g',group:'Nutrition',kind:'quantity'},
 {key:'fiber',label:'Fiber',unit:'g',group:'Nutrition',kind:'quantity'},
 {key:'sugar',label:'Sugar',unit:'g',group:'Nutrition',kind:'quantity'},
 {key:'caffeine',label:'Caffeine',unit:'mg',group:'Nutrition',kind:'quantity'},
];
/** Every workout family twice: minutes ("a 20-minute walk") and sessions ("walk 3 times a week"). */
const workouts:HealthType[]=healthWorkouts.flatMap(w=>[
 {key:`workout:${w.id}`,label:`${w.label} minutes`,unit:'min' as const,group:'Workouts' as const,kind:'duration' as const},
 {key:`workouts:${w.id}`,label:`${w.label} sessions`,unit:'sessions' as const,group:'Workouts' as const,kind:'count' as const},
]);
export const healthTypes:readonly HealthType[]=[...base,...workouts];
const byKey=new Map(healthTypes.map(t=>[t.key,t]));
export const healthType=(key:string|undefined)=>key?byKey.get(key):undefined;
export const isHealthKey=(key:unknown):key is string=>typeof key==='string'&&byKey.has(key);
/** Which Health types fit a ritual type: minutes for durations, sessions for weekly targets, anything for check-offs and amounts. */
export function healthTypesFor(ritualType:string){
 if(ritualType==='duration')return healthTypes.filter(t=>t.kind==='duration');
 if(ritualType==='weekly-target')return healthTypes.filter(t=>t.kind==='count');
 if(ritualType==='checkbox'||ritualType==='numeric')return [...healthTypes];
 return [];
}
/** Sensible first goal when a type is picked for a check-off ritual. */
export const defaultHealthGoal:Record<string,number>={steps:10000,distance:2,activeEnergy:400,exerciseMinutes:30,standHours:12,flights:10,daylight:30,mindful:10,sleep:7,water:2000,protein:100,calories:2000,carbs:200,fat:60,fiber:25,sugar:25,caffeine:200};
export const healthGoalFor=(key:string)=>defaultHealthGoal[key]??(key.startsWith('workout:')?20:1);
