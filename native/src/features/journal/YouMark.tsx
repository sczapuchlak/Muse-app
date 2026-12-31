import React,{useEffect,useState} from 'react';
import {View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import Svg,{Path} from 'react-native-svg';
import {readMyIdentity,type MyIdentity} from '@/lib/social/identity';
import {MUSE_STAR_PATH} from '@native/components/MusePrimitives';
import {MuseAvatar} from '@native/components/MuseAvatar';
import {useProfile} from '@native/data/session';
import {supabase} from '@native/lib/supabase';
// Every message shows it, so it is read once per person.
const reads=new Map<string,Promise<MyIdentity|null>>();
/** Thread.tsx YouMark: your Muse picture beside your words, or the Muse star when you haven't chosen one. */
export function YouMark({colors}:{colors:[string,string]}){
 const {id}=useProfile(),[me,setMe]=useState<MyIdentity|null>(null);
 useEffect(()=>{let live=true;if(!reads.has(id))reads.set(id,Promise.resolve(readMyIdentity(supabase() as never,id)).catch(()=>{reads.delete(id);return null;}));void reads.get(id)!.then(x=>{if(live)setMe(x);});return()=>{live=false;};},[id]);
 if(me?.avatarId)return <MuseAvatar id={me.avatarId} size={26} decorative creator={!!me.creator}/>;
 return <View accessible={false} style={{width:26,height:26,borderRadius:13,overflow:'hidden',alignItems:'center',justifyContent:'center'}}><LinearGradient colors={colors} start={{x:0,y:0}} end={{x:1,y:1}} style={{position:'absolute',inset:0}}/><Svg width={10} height={16} viewBox="0 0 24 40"><Path d={MUSE_STAR_PATH} fill="#fff"/></Svg></View>;
}
