import React from 'react';
import {Redirect} from 'expo-router';
/** Notes is hidden on Muse Web; preserve saved notes without exposing the retired library tab. */
export default function Mindspace(){return <Redirect href="/mindspace/board"/>;}
