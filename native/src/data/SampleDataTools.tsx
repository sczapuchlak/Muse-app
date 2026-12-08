import React,{useState} from 'react';
import {DevSettings,Platform,Pressable,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Sheet} from '@native/components/Screen';
import {Text} from '@native/components/Text';
import {Button} from '@native/components/Controls';
import {useTheme} from '@native/theme/ThemeProvider';
import {SAMPLE_MODE_KEY,sampleMode,type SampleMode} from './previewMode';
/** Expo development only. Reload is deliberate: no live store or in-flight sample command can cross datasets. */
export function SampleDataTools(){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),{theme}=useTheme();
 async function select(mode:SampleMode){setBusy(true);setError('');try{await AsyncStorage.setItem(SAMPLE_MODE_KEY,mode);if(Platform.OS==='web')window.location.reload();else DevSettings.reload();}catch{setError('Couldn’t switch data. Try again.');setBusy(false);}}
 return <><Pressable accessibilityRole="button" accessibilityLabel="Expo sample data controls" onPress={()=>setOpen(true)} style={{backgroundColor:theme.c.surface,paddingVertical:5,paddingHorizontal:14,borderBottomWidth:1,borderColor:theme.c.divider}}><Text variant="meta" center>{sampleMode==='account'?'Account data':'Sample data · '+(sampleMode==='empty'?'Empty':'Populated')} · Switch</Text></Pressable><Sheet visible={open} title="Expo sample data" onClose={()=>setOpen(false)}><Text>Try Muse with populated examples or empty pages. Sample changes stay in this Expo session and reset when you reload. Your account records stay separate.</Text><Button label="Use populated samples" disabled={busy} onPress={()=>void select('populated')}/><Button label="Use empty samples" disabled={busy} onPress={()=>void select('empty')}/><Button label="Return to my account" disabled={busy} onPress={()=>void select('account')}/><Text variant="meta" tone="muted">Examples use the real screens and local stores. Sign-in, AI, email, imports and cloud uploads require your account.</Text>{error?<Text tone="urgency">{error}</Text>:null}</Sheet></>;
}
