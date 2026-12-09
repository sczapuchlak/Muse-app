import generated from './sampleRecords.generated.json';
import {intentionRange} from '@/lib/intentions/periods';
import {weekDates} from '@/lib/dates';
import {shiftDate,todayInTimeZone} from '@/lib/dates';
import type {MoneyState} from '@/lib/money';
import type {WellnessState} from '@/lib/wellness';
import type {RitualState} from '@/lib/rituals';
import type {WhimsyRecords} from '@/lib/whimsy/persistence';
/** Frozen sample dates move with today; references and historic name snapshots remain intact. */
export function sampleRecords(){
 const today=todayInTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone),delta=Math.round((Date.parse(today+'T12:00Z')-Date.parse(generated.anchor+'T12:00Z'))/86400000);
 const move=(v:unknown):unknown=>typeof v==='string'&&/^2026-\d\d-\d\d(?:T.*)?$/.test(v)?shiftDate(v.slice(0,10),delta)+v.slice(10):Array.isArray(v)?v.map(move):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,move(x)])):v;
 const result=move(generated) as {money:MoneyState;wellness:WellnessState;rituals:RitualState;tables:Record<string,Record<string,unknown>[]>;whimsy:WhimsyRecords};
 for(const table of ['intention_pages','reflection_reviews'])for(const row of result.tables[table]??[]){const range=intentionRange(row.period as 'week'|'month'|'quarter'|'year',today);row.period_start=range.start;row.period_end=range.end;}
 for(const row of result.tables.meal_ideas??[])row.week_start=weekDates(today)[0];
 for(const row of result.whimsy.questWeeks)row.weekStart=weekDates(today)[0];
 for(const report of result.tables.journal_reports??[]){report.week_start=shiftDate(weekDates(today)[0],-7);const data=report.data as {covered?:{start:string;end:string}};if(data.covered){data.covered.start=String(report.week_start);data.covered.end=shiftDate(String(report.week_start),6);}}
 const first=result.tables.journal_conversations?.[0];
 if(first){const memory={...first,id:'sample-anniversary',title:'Sample · A year ago today',local_date:`${Number(today.slice(0,4))-1}${today.slice(4)}`};result.tables.journal_conversations.push(memory);result.tables.journal_messages.push({...result.tables.journal_messages[0],id:'sample-anniversary-message',conversation_id:memory.id,local_date:memory.local_date});}
 return result;
}
