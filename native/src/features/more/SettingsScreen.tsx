import React,{useState} from 'react';
import {Alert,Linking,View} from 'react-native';
import Constants from 'expo-constants';
import {timeZoneOptions,displayNameError,DISPLAY_NAME_MAX} from '@/lib/onboarding';
import {zodiacSigns,zodiacLabel,type ZodiacSign} from '@/lib/cosmic-forecast';
import {contentCredits,softwareCredits} from '@/lib/credits';
import {openModule} from '@native/navigation/openModule';
import {Screen} from '@native/components/Screen';
import {Text} from '@native/components/Text';
import {Field,Row} from '@native/components/Controls';
import {ChoiceMenu,MuseButton} from '@native/components/MusePrimitives';
import {ErrorState,Loading,SaveStatus} from '@native/components/Feedback';
import {useProfile,signOut} from '@native/data/session';
import {museEnv,webOrigin} from '@native/lib/supabase';
import {healthStatusLabel} from '@native/health';
import {DailyCard} from '@native/features/today/DailyCard';
import {IconTile} from '@native/components/Icon';
import {fonts} from '@native/theme/tokens';
import {useAccount} from './useAccount';
import {ObservationSettings} from './ObservationSettings';
export function SettingsPanel({title,icon,children}:{title:string;icon:string;children:React.ReactNode}){return <DailyCard tone={2}><View style={{gap:10}}><View style={{flexDirection:'row',gap:9,alignItems:'center'}}><IconTile name={icon} size={30} tone={2}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:17}}>{title}</Text></View>{children}</View></DailyCard>;}
export function SettingsScreen(){const profile=useProfile(),[view,account]=useAccount(),[name,setName]=useState<string|null>(null),[zone,setZone]=useState<string|null>(null),[licenses,setLicenses]=useState(false),p=view.saved?.profile,ready=view.loaded&&!view.error&&!view.pending,chosen=zone??view.draft.time_zone??p?.time_zone??profile.timeZone,first=name??view.draft.first_name??p?.first_name??profile.firstName;
 const browserSettings=()=>void Linking.openURL(`${webOrigin}/settings`);
 return <Screen title="Settings" subtitle="A few things, just the way you like them." back actions={<SaveStatus view={view}/>}>
 {view.error?<ErrorState message={view.error} onRetry={()=>account.retry()} onDiscard={view.conflict?()=>void account.discard():undefined}/>:null}{!view.loaded&&!view.error?<Loading label="Opening your preferences…"/>:null}
 <SettingsPanel title="Account & preferences" icon="settings"><Field label="Email" value={profile.email} editable={false}/><Field accessibilityLabel="What Muse calls you" label="What Muse calls you" value={first} onChangeText={setName} maxLength={DISPLAY_NAME_MAX}/>{name!==null&&displayNameError(first)?<Text variant="meta" tone="urgency">{displayNameError(first)}</Text>:null}<MuseButton label="Save name" disabled={!ready||name===null||!!displayNameError(first)||first.trim()===p?.first_name} onPress={()=>{account.edit({first_name:first.trim()});setName(null);}}/>
 <Text variant="label">Your timezone</Text><TimezoneChoice value={chosen} onChange={setZone}/><Text variant="meta" tone="muted">Used for Today and new entries. Daylight saving adjusts automatically. Travel won’t change it, and your past dates stay as recorded.</Text><MuseButton label={p?.time_zone==='UTC'&&!p.time_zone_confirmed_at?'Confirm timezone':'Save timezone'} disabled={!ready} onPress={()=>{account.edit({time_zone:chosen},p?.revision);setZone(null);}}/></SettingsPanel>
 <SettingsPanel title="Cosmic Forecast" icon="moon"><MuseButton label="Show Cosmic Forecast" selected={view.draft.cosmic_enabled??p?.cosmic_enabled??false} disabled={!ready} onPress={()=>account.edit({cosmic_enabled:!(p?.cosmic_enabled??false)})}/><ChoiceMenu label="Forecast sign" value={view.draft.zodiac_sign??p?.zodiac_sign??''} options={[{id:'',label:'Choose your sign'},...zodiacSigns.map(id=>({id,label:zodiacLabel(id)}))]} onSelect={sign=>ready&&account.edit({zodiac_sign:(sign||null) as ZodiacSign|null})}/><MuseButton label="Cosmic Observatory →" onPress={()=>openModule('/astrology')}/></SettingsPanel>
 <SettingsPanel title="Muse’s observations" icon="sparkle"><ObservationSettings/></SettingsPanel>
 <SettingsPanel title="About Muse" icon="sparkle"><Text variant="quote">You are the muse. You are the artist. Your life is the masterpiece.</Text><Text variant="meta" tone="muted">Muse · Version {Constants.expoConfig?.version??'0.1.0'}</Text></SettingsPanel>
 <SettingsPanel title="Sign-in & security" icon="key"><Text variant="body" tone="muted">{profile.email}</Text><MuseButton label="Manage sign-in methods" onPress={browserSettings}/></SettingsPanel>
 <SettingsPanel title="Google Calendar" icon="calendar"><MuseButton label="Manage Google Calendar connection" onPress={browserSettings}/></SettingsPanel>
 <SettingsPanel title="Stream" icon="sparkle"><MuseButton label="Manage Stream notifications" onPress={browserSettings}/></SettingsPanel>
 <SettingsPanel title="Privacy & your data" icon="notes"><Text style={{fontFamily:fonts.uiSemibold,fontSize:16}}>Export your data</Text><Text variant="body" tone="muted">Download your saved Muse records, including retained history. Unsaved drafts and private image files are separate.</Text><MuseButton label="Export saved data in browser" onPress={browserSettings}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:16}}>Delete account</Text><MuseButton label="Manage account deletion in browser" onPress={browserSettings}/></SettingsPanel>
 <SettingsPanel title="Apple Health" icon="movement"><Text variant="body" tone="muted">{healthStatusLabel()}</Text></SettingsPanel>
 <SettingsPanel title="Open Source & Credits" icon="sparkle">{contentCredits.map(c=><View key={c.name} style={{gap:5}}><Text variant="label">{c.name}</Text><Text variant="meta" tone="muted">{c.use} · {c.license}</Text>{c.links.map(l=><MuseButton key={l.href} label={l.label} onPress={()=>void Linking.openURL(l.href)}/>)}</View>)}<MuseButton label={`Open-source software licenses · ${softwareCredits.length}`} onPress={()=>setLicenses(!licenses)}/>{licenses?softwareCredits.map(c=><Text key={c.name} variant="meta" tone="muted">{c.name} · {c.license}</Text>):null}</SettingsPanel>
 <MuseButton label="Appearance →" onPress={()=>openModule('/appearance')}/><MuseButton label="Sign out" onPress={()=>Alert.alert('Sign out of Muse?',view.pending?'Your account preferences are still saving. Wait for them to finish.':undefined,view.pending?[{text:'Keep working'}]:[{text:'Cancel',style:'cancel'},{text:'Sign out',style:'destructive',onPress:()=>void signOut()}])}/>
 </Screen>;
}
function TimezoneChoice({value,onChange}:{value:string;onChange:(s:string)=>void}){const [query,setQuery]=useState(''),all=timeZoneOptions([value]),options=all.filter(o=>o.id===value||o.label.toLowerCase().includes(query.toLowerCase()));return <View style={{gap:6}}><Field accessibilityLabel="Find timezone" placeholder="Find timezone" value={query} onChangeText={setQuery}/><ChoiceMenu label="Timezone" value={value} options={options} onSelect={onChange}/></View>;}
