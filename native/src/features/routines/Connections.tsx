import React,{useEffect,useState} from 'react';
import {View} from 'react-native';
import {loadAspirations} from '@/lib/aspirations/persistence';
import {linkable} from '@/lib/routines/stats';
import {goalMetricInfo} from '@/lib/wellness-goals';
import type {RoutineLink} from '@/lib/routines/model';
import {stores,useModule} from '@native/data/stores';
import {useProfile} from '@native/data/session';
import {PREVIEW} from '@native/data/preview';
import {supabase} from '@native/lib/supabase';
import {Section} from '@native/components/Screen';
import {Text} from '@native/components/Text';
import {MuseButton} from '@native/components/MusePrimitives';
export function RoutineConnections({links,onChange}:{links:RoutineLink[];onChange:(links:RoutineLink[])=>void}){const profile=useProfile(),[rituals]=useModule(stores.rituals),[wellness]=useModule(stores.wellness),[aspirations,setAspirations]=useState<{id:string;title:string}[]>([]),[error,setError]=useState('');useEffect(()=>{let live=true;setAspirations([]);if(!PREVIEW)void loadAspirations(supabase(),profile.id).then(a=>{if(live)setAspirations(a.aspirations.map(x=>({id:x.id,title:x.title})));}).catch(()=>{if(live)setError('Aspirations couldn’t load. Existing connections are kept.');});return()=>{live=false;};},[profile.id]);const targets:RoutineLink[]=[...rituals.state.rituals.filter(linkable).map(r=>({kind:'ritual' as const,id:r.id,name:r.name})),...(wellness.state.goals??[]).map(g=>({kind:'goal' as const,id:g.id,name:`${goalMetricInfo[g.metric].label} (${g.period==='day'?'daily':'weekly'})`})),...aspirations.map(a=>({kind:'aspiration' as const,id:a.id,name:a.title}))],all=[...targets,...links.filter(l=>!targets.some(t=>t.id===l.id&&t.kind===l.kind))];return <Section title="Connections" detail="Optional · saved sessions keep their names"><View style={{flexDirection:'row',gap:7,flexWrap:'wrap'}}>{all.map(t=>{const on=links.some(l=>l.id===t.id&&l.kind===t.kind);return <MuseButton key={`${t.kind}/${t.id}`} label={`${t.kind==='ritual'?'Ritual':t.kind==='goal'?'Wellness goal':'Aspiration'} · ${t.name}`} selected={on} onPress={()=>onChange(on?links.filter(l=>!(l.id===t.id&&l.kind===t.kind)):[...links,t])}/>;})}</View>{!all.length?<Text variant="meta" tone="muted">No connections to choose yet.</Text>:null}{error?<Text variant="meta" tone="urgency">{error}</Text>:null}</Section>;}
