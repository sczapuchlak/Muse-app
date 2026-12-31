import React,{useEffect,useRef,useState} from 'react';
import {Pressable,TextInput,View} from 'react-native';
import type {WidgetData} from '@/lib/lists/blocks';
import {atlasHref,boardHref,boardsForYear} from '@/lib/lists/connect';
import {inLens,yearsOf} from '@/lib/aspirations/atlas';
import {blankBoard,boardBox,type VisionBoard} from '@/lib/vision-boards/model';
import {Text} from '@native/components/Text';
import {Icon} from '@native/components/Icon';
import {ChoiceMenu,MuseButton} from '@native/components/MusePrimitives';
import {useAtlas} from '@native/features/envision/atlas/store';
import {openEnvision} from '@native/features/envision/openEnvision';
import {BoardPreview} from '@native/features/envision/vision/BoardPreview';
import {Boards,useVisionBoards} from '@native/features/envision/vision/store';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {FieldLabel,fieldInput} from './SpaceFields';

/** components/lists/SpaceConnect.tsx: a live window onto a Vision Board or a Life Atlas year. The space keeps only which one. */
type Save=(p:Partial<WidgetData>)=>unknown;
export const makeYearBoard=(year?:number)=>Boards.save(blankBoard(crypto.randomUUID(),new Date().toISOString(),{title:year?`${year} Vision Board`:'New Vision Board',...(year?{period:'year' as const,periodStart:`${year}-01-01`}:{})}));
const Go=({label,onPress}:{label:string;onPress:()=>void})=>{const {theme:{c}}=useTheme();return <MuseButton onPress={onPress} accessibilityLabel={label}><Text style={{fontFamily:fonts.uiSemibold,fontSize:14,color:c.text}}>{label}</Text><Icon name="arrow" size={14} color={c.text}/></MuseButton>;};
const Quiet=({children}:{children:React.ReactNode})=>{const {theme:{c}}=useTheme();return <Text style={{fontFamily:fonts.ui,fontSize:13.4,lineHeight:19,color:c.cardMuted}}>{children}</Text>;};
const Link=({label,onPress}:{label:string;onPress:()=>void})=>{const {theme:{c}}=useTheme();return <Pressable accessibilityRole="button" hitSlop={8} onPress={onPress} style={{minHeight:36,justifyContent:'center'}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:13,color:c.link}}>{label}</Text></Pressable>;};

export function ConnectView({w,today,onSave}:{w:WidgetData;today:string;onSave:Save}){
 const {theme:{c}}=useTheme(),ref=w.ref??{kind:'vision-board' as const},year=ref.year??Number(today.slice(0,4)),[typed,setTyped]=useState(String(year));
 return <View style={{gap:10}}>{ref.kind==='vision-board'?<BoardLink w={w} onSave={onSave}/>:<AtlasLink year={year}/>}
  {!ref.id&&!w.title?ref.kind==='vision-board'?<Link label="Show a Level 10 Life year instead" onPress={()=>void onSave({ref:{kind:'life-atlas',year}})}/>
   :<View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:10}}><FieldLabel>Year</FieldLabel><TextInput accessibilityLabel="Life Atlas year" keyboardType="number-pad" maxLength={4} value={typed} onChangeText={setTyped} onEndEditing={()=>{const y=Number(typed);if(Number.isInteger(y)&&y>1900&&y<2200)void onSave({ref:{...ref,year:y}});else setTyped(String(year));}} style={[fieldInput(c),{width:84,minHeight:38}]}/><Link label="Show a Vision Board instead" onPress={()=>void onSave({ref:{kind:'vision-board'}})}/></View>:null}</View>;
}
function BoardLink({w,onSave}:{w:WidgetData;onSave:Save}){
 const {theme:{c}}=useTheme(),{boards,status}=useVisionBoards(),ref=w.ref??{kind:'vision-board' as const},board=boards.find(b=>b.id===ref.id),[choosing,setChoosing]=useState(false),[width,setWidth]=useState(0);
 const connect=(b:Pick<VisionBoard,'id'|'title'>)=>{setChoosing(false);void onSave({ref:{...ref,kind:'vision-board',id:b.id,name:b.title.slice(0,120)}});};
 if(!status.loaded)return <Quiet>Opening your board…</Quiet>;
 if(board&&!choosing){const box=boardBox(board),fit=Math.min(width,230*box.w/box.h);return <View style={{gap:10}}><Pressable accessibilityRole="link" accessibilityLabel={`Open ${board.title||'this Vision Board'}`} onLayout={e=>setWidth(e.nativeEvent.layout.width)} onPress={()=>openEnvision(boardHref(board.id))} style={{minHeight:120,borderRadius:14,overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:c.surfaceControl}}>{width?<BoardPreview board={board} width={fit}/>:null}</Pressable>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Go label="Open the board" onPress={()=>openEnvision(boardHref(board.id))}/><Link label="Change" onPress={()=>setChoosing(true)}/></View></View>;}
 // Boards made for this year come first, so a matching one is offered before a new one is made.
 const match=ref.year?boardsForYear(boards,ref.year):[],list=[...match,...boards.filter(b=>!match.includes(b))];
 return <View style={{gap:10,padding:14,borderRadius:14,borderWidth:1,borderStyle:'dashed',borderColor:c.border}}>
  <Quiet>{ref.id&&!board?`“${ref.name??'That board'}” isn’t in Vision Boards any more.`:match.length?`You already have a board for ${ref.year}.`:'Connect a Vision Board to see it here.'}</Quiet>
  {match[0]?<MuseButton label={`Connect “${match[0].title||'Untitled board'}”`} onPress={()=>connect(match[0])}/>:null}
  {list.length?<ChoiceMenu variant="tool" label="Your boards" value="" options={[{id:'',label:'Choose one of your boards'},...list.map(b=>({id:b.id,label:`${b.title||'Untitled board'}${match.includes(b)?` · for ${ref.year}`:''}`}))]} onSelect={v=>{const b=boards.find(x=>x.id===v);if(b)connect(b);}}/>:null}
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><MuseButton disabled={status.saving||status.unavailable} label={status.saving?'Making it…':ref.year?`Make a ${ref.year} board`:'Make a new board'} onPress={()=>void makeYearBoard(ref.year).then(b=>{if(b)connect(b);})}/>{choosing?<MuseButton label="Keep this one" onPress={()=>setChoosing(false)}/>:null}</View>
  {status.error?<Text variant="meta" tone="urgency">{status.error}</Text>:null}</View>;
}
function AtlasLink({year}:{year:number}){
 const {theme:{c}}=useTheme(),s=useAtlas(),plan=s.plans.find(p=>p.year===year),mine=s.aspirations.filter(a=>a.status!=='archived'&&inLens(a,{kind:'year',year},s.priorities)),chosen=(id:string)=>yearsOf(id,s.priorities).includes(year)?0:1,top=[...mine].sort((a,b)=>chosen(a.id)-chosen(b.id)).slice(0,4),done=mine.filter(a=>a.status==='completed').length;
 return <View style={{gap:8}}>{plan?.theme?<Text style={{fontFamily:fonts.editorialItalic,fontSize:21,lineHeight:26,color:c.cardInk}}>{plan.theme}</Text>:null}
  {!s.loaded||!s.atlasLoaded?<Quiet>Opening Level 10 Life…</Quiet>:mine.length?<><Quiet>{mine.length} {mine.length===1?'aspiration':'aspirations'}{done?` · ${done} achieved`:''}</Quiet><View>{top.map(a=><Pressable key={a.id} accessibilityRole="link" onPress={()=>openEnvision(`/envision?open=${a.id}`)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:9,minHeight:42,paddingVertical:5,borderBottomWidth:1,borderColor:c.divider,opacity:pressed?.6:1})}><Icon name={a.status==='completed'?'check':'compass'} size={13} color={c.cardMuted}/><Text numberOfLines={2} style={{flex:1,fontFamily:fonts.ui,fontSize:14,lineHeight:18.5,color:c.cardInk}}>{a.title}</Text></Pressable>)}</View></>:<Quiet>Nothing is set for {year} yet. What you add there shows here.</Quiet>}
  <Go label={`Open ${year} in Level 10 Life`} onPress={()=>openEnvision(atlasHref(year))}/></View>;
}

/** YearSetup.tsx: which year a new space is for, and what to do about its Vision Board. */
export type BoardChoice={kind:'new'}|{kind:'use';id:string;name:string}|{kind:'later'};
export function YearSetup({year,onYear,choice,onChoice}:{year:string;onYear:(y:string)=>void;choice:BoardChoice;onChoice:(c:BoardChoice)=>void}){
 const {theme:{c}}=useTheme(),{boards,status}=useVisionBoards(),{plans}=useAtlas(),n=Number(year)||0,match=boardsForYear(boards,n,plans.find(p=>p.year===n)?.vision_board_id),touched=useRef(false),first=match[0],others=[...match,...boards.filter(b=>!match.includes(b))];
 // Until you choose, it follows the year: your board for that year if there is one, else a new one.
 const auto=status.unavailable||!status.loaded?'later':first?first.id:'new',name=first?.title??'';
 useEffect(()=>{if(!touched.current)onChoice(auto==='later'?{kind:'later'}:auto==='new'?{kind:'new'}:{kind:'use',id:auto,name});},[auto,name]); // eslint-disable-line react-hooks/exhaustive-deps
 const pick=(x:BoardChoice)=>{touched.current=true;onChoice(x);},row=(on:boolean,label:string,x:BoardChoice,off?:boolean)=><Pressable accessibilityRole="radio" accessibilityState={{checked:on,disabled:!!off}} disabled={off} onPress={()=>pick(x)} style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:40,opacity:off?.45:1}}><View style={{width:18,height:18,borderRadius:9,borderWidth:1.5,borderColor:on?c.selectedBorder:c.muted,alignItems:'center',justifyContent:'center'}}>{on?<View style={{width:9,height:9,borderRadius:5,backgroundColor:c.primary}}/>:null}</View><Text style={{fontFamily:fonts.uiMedium,fontSize:14.4,color:c.text}}>{label}</Text></Pressable>;
 return <View style={{gap:8,padding:12,borderRadius:16,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:12}}><FieldLabel>Year</FieldLabel><TextInput accessibilityLabel="Year" keyboardType="number-pad" maxLength={4} value={year} onChangeText={onYear} style={[fieldInput(c),{width:96}]}/></View>
  <FieldLabel>Vision Board for {n||'the year'}</FieldLabel>{first?<Text style={{fontFamily:fonts.ui,fontSize:12.6,lineHeight:17.5,color:c.muted}}>You already have “{first.title||'Untitled board'}” for {n}, so it’s chosen here. A new one would be a second board.</Text>:null}
  <View accessibilityRole="radiogroup">{row(choice.kind==='new','Make a new one',{kind:'new'},status.unavailable)}{others.length?row(choice.kind==='use','Use one I have',{kind:'use',id:others[0].id,name:others[0].title}):null}
   {choice.kind==='use'&&others.length?<ChoiceMenu variant="tool" label="Vision Board" value={choice.id} options={others.map(b=>({id:b.id,label:b.title||'Untitled board'}))} onSelect={v=>{const b=boards.find(x=>x.id===v);if(b)pick({kind:'use',id:b.id,name:b.title});}}/>:null}{row(choice.kind==='later','Decide later',{kind:'later'})}</View></View>;
}
