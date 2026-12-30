import React from 'react';
import {Redirect,useLocalSearchParams} from 'expo-router';
/** Older links to one space keep working. */
export default function OldSpace(){const {id,page}=useLocalSearchParams<{id:string;page?:string}>();return <Redirect href={{pathname:'/spaces/[id]',params:page?{id,page}:{id}}}/>;}
