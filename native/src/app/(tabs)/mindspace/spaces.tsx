import React from 'react';
import {Redirect,useLocalSearchParams} from 'expo-router';
/** Spaces is its own destination now, as on Muse Web; older links still land there. */
export default function OldSpaces(){const {folder}=useLocalSearchParams<{folder?:string}>();return <Redirect href={{pathname:'/spaces',params:folder?{folder}:{}}}/>;}
