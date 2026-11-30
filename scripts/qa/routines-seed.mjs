// Realistic Rituals → Routines data for QA. Local disposable accounts only; shapes follow lib/routines/*.
import {load} from '../../tests/helpers.mjs';
const {shiftDate}=load('lib/dates'),M=load('lib/routines/model'),E=load('lib/routines/engine');
export const must=async p=>{const r=await p;if(r.error)throw Error(JSON.stringify(r.error));return r.data;};
const g=(...colors)=>({kind:'gradient',gradient:{colors,angle:135}}),st=(t,n,c={})=>M.newStep(t,n,c);
export const library=()=>[
 ['sequence','Morning reset','🌅','Wake up slowly, on purpose.',g('#ff9f6b','#ff5f9e'),[st('check','Open the curtains'),st('check','Make coffee'),st('countdown','Stretch on the mat',{seconds:300}),st('note','Read today’s intention',{instructions:'One line is enough.'}),st('check','Write three priorities')]],
 ['sequence','Hip mobility','🧘‍♀️','For front splits, gently.',g('#7b61ff','#2fd8e8'),[st('note','Roll out the mat'),st('countdown','Pigeon stretch',{seconds:60,bothSides:true,restSeconds:15,instructions:'Square the hips. Fold forward only if it feels good.'}),st('countdown','Low lunge',{seconds:45,bothSides:true}),st('rest','Breathe',{seconds:30}),st('countdown','Front split',{seconds:60,bothSides:true,restSeconds:20}),st('stopwatch','Free stretching')]],
 ['activity','Knitting','🧶',null,g('#ff7eb6','#b06bff'),[],{mode:'countdown',seconds:1800}],
 ['sequence','Nighttime wind-down','🌙','Skincare, then a soft landing.',g('#5b6cff','#c77dff'),[st('check','Brush teeth'),st('check','Nighttime skincare'),st('countdown','Gua sha',{seconds:300}),st('countdown','Read',{seconds:1200}),st('check','Phone on the dresser',{optional:true})]],
 ['activity','Studying','📚','Deep work, in rounds.',null,[],{mode:'pomodoro',pomodoro:{focus:25,short:5,long:15,rounds:4}}],
 ['activity','Meditation','🪷',null,g('#2fe0b5','#5bc8ff'),[],{mode:'stopwatch'}],
].map(([kind,name,emoji,description,paint,steps,timer],position)=>({id:crypto.randomUUID(),kind,name,emoji,description,paint,steps,timer:M.cleanTimer(timer??{mode:'stopwatch'}),links:[],autoAdvance:name==='Hip mobility',position,archivedAt:null}));
export async function seedRoutines(client,today,{weeks=8}={}){
 const rs=library();for(const r of rs)await must(client.rpc('save_routine',{p_routine:r,p_steps:r.steps}));
 const rows=[];let seed=7;const rnd=n=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed%n;};
 for(let d=weeks*7;d>=0;d--){const date=shiftDate(today,-d);for(const [i,r] of rs.entries()){if(rnd(10)>=[7,4,4,6,3,2][i])continue;
  const start=Date.parse(`${date}T${String([14,16,3,4,18,15][i]).padStart(2,'0')}:${String(rnd(50)).padStart(2,'0')}:00Z`)+(i===2||i===3?864e5:0);
  const steps=r.kind==='activity'?E.startTimer({name:r.name,mode:r.timer.mode,seconds:r.timer.seconds,pomodoro:r.timer.pomodoro},{id:'x',now:0,date,timeZone:'UTC'}).steps:E.expandSteps(r.steps);
  const partial=rnd(9)===0,cut=partial?Math.max(1,Math.floor(steps.length*.6)):steps.length;
  const results=steps.map((s,k)=>({key:s.key,stepId:s.stepId,name:s.name,type:s.type,required:s.required,...(s.emoji?{emoji:s.emoji}:{}),...(s.side?{side:s.side}:{}),...(s.set?{set:s.set,sets:s.sets}:{}),...(s.target?{target:s.target}:{}),...(s.phase?{phase:s.phase}:{}),
   seconds:k>=cut?0:s.type==='countdown'?s.phase||s.target>600?Math.round(s.target*(.6+rnd(45)/100)):Math.min(s.target,Math.round(s.target*(.62+.38*(1-d/(weeks*7))*(1)-rnd(10)/100))):s.type==='stopwatch'?420+rnd(1500):s.type==='rest'?s.target:0,status:k>=cut?(k===cut?'skipped':'todo'):'done'}));
  const secs=results.reduce((n,x)=>n+x.seconds,0);rows.push({id:crypto.randomUUID(),routine_id:r.id,name:r.name,emoji:r.emoji,paint:r.paint,mode:r.kind==='activity'?r.timer.mode:'sequence',local_date:date,captured_time_zone:'America/Los_Angeles',started_at:new Date(start).toISOString(),ended_at:new Date(start+(secs+140)*1000).toISOString(),paused_seconds:rnd(4)?0:60,status:partial?'partial':'complete',results,links:[],notes:rnd(12)?null:'Softer today. Keep the breath slow.'});}}
 await must(client.from('routine_sessions').insert(rows));
 await must(client.from('routine_step_templates').insert([st('countdown','Pigeon stretch',{seconds:60,bothSides:true}),st('check','Fill the water bottle')]));
 return {routines:rs,sessions:rows};
}
