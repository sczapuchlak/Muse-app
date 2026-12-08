import React from 'react';
import {View} from 'react-native';
import {DailyCard,CardHeading} from '@native/features/today/DailyCard';
import type {MuseTone} from '@native/theme/mark';
import {Text} from '@native/components/Text';
/** Reuse Muse's existing aura, luminous border, sky and prismatic card headings. */
export function WellnessCard({children,tone=2,pad:_pad}:{children:React.ReactNode;tone?:MuseTone;pad?:number}){return <DailyCard tone={tone}>{children}</DailyCard>;}
export function WellnessSection({title,detail,action,children,gap=8}:{title:string;detail?:string;action?:React.ReactNode;children?:React.ReactNode;gap?:number}){
 const mark=title==='Your goals'?{icon:'target',tone:1 as const}:title==='Your week'?{icon:'calendar',tone:2 as const}:title==='By month'?{icon:'bars',tone:5 as const}:title==='Workout streak'?{icon:'streak',tone:3 as const}:title==='Balance'?{icon:'pie',tone:6 as const}:{icon:'utensils',tone:4 as const};
 return <View style={{gap}}><CardHeading title={title} icon={mark.icon} tone={mark.tone} actions={action}/>{detail?<Text variant="meta" tone="muted">{detail}</Text>:null}{children}</View>;
}
