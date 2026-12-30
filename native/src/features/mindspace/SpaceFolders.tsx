import React,{useState} from 'react';
import {Pressable,TextInput,View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import type {MuseList,SpaceFolder} from '@/lib/lists/model';
import {Text} from '@native/components/Text';
import {Icon} from '@native/components/Icon';
import {Sheet} from '@native/components/Screen';
import {MuseButton,mixColor} from '@native/components/MusePrimitives';
import {EmojiButton} from '@native/features/today/controls';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {PrivatePhoto} from './media';
import {spacePaint} from './paint';
import {SpaceScene} from './SpaceScene';
import {LookEditor,NO_SCENE} from './SpaceLook';
import {createFolder,moveFolderBy,updateFolder,useSpaces} from './spacesStore';

/** components/lists/SpaceFolders.tsx: the row of folder tiles, two across on a phone, and a folder's own header. */
const sceneOf=(f:SpaceFolder)=>f.scene&&f.scene!==NO_SCENE?f.scene:'space',plural=(n:number)=>`${n} space${n===1?'':'s'}`;
export function FolderTiles({folders,inFolder,onOpen}:{folders:SpaceFolder[];inFolder:(id:string)=>MuseList[];onOpen:(id:string)=>void}){
 const {theme}=useTheme(),c=theme.c,[naming,setNaming]=useState<string|null>(null),make=()=>{const t=naming?.trim();setNaming(null);if(t)void createFolder(t);};
 return <View accessibilityLabel="Folders" style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>
  {folders.map(f=>{const n=inFolder(f.id).length,colors=spacePaint(theme,'primary',f.paint);return <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={`Open folder ${f.title}, ${plural(n)}`} onPress={()=>onOpen(f.id)} style={({pressed})=>({width:'47%',flexGrow:1,maxWidth:'50%',minHeight:92,padding:12,justifyContent:'flex-end',gap:2,borderRadius:18,borderWidth:1,borderColor:pressed?c.selectedBorder:c.border,backgroundColor:mixColor(colors[0],.1,c.surface)})}>
   <View style={{width:54,height:34,marginBottom:8,marginTop:6}}>{[[12,-7,8,.45],[6,-3.5,4,.7],[0,0,0,1]].map(([x,y,r,o],i)=><View key={i} style={{position:'absolute',left:0,top:0,width:42,height:34,borderRadius:10,overflow:'hidden',opacity:o,transform:[{translateX:x},{translateY:y},{rotate:`${r}deg`}]}}><LinearGradient colors={colors} start={{x:0,y:0}} end={{x:1,y:1}} style={{flex:1,alignItems:'center',justifyContent:'center'}}>{i===2?f.cover?<View style={{width:42}}><PrivatePhoto path={f.cover.image.thumbnailPath||f.cover.image.path} height={34}/></View>:f.icon?<Text style={{fontSize:18,lineHeight:23}}>{f.icon}</Text>:null:null}</LinearGradient></View>)}</View>
   <Text numberOfLines={1} style={{fontFamily:fonts.editorialSemibold,fontSize:16.5,lineHeight:20,color:c.cardInk}}>{f.title}</Text><Text style={{fontFamily:fonts.ui,fontSize:12.2,color:c.cardMuted}}>{n?plural(n):'Empty'}</Text></Pressable>;})}
  {naming===null?<Pressable accessibilityRole="button" accessibilityLabel="New folder" onPress={()=>setNaming('')} style={{width:'47%',flexGrow:1,maxWidth:folders.length%2?'50%':undefined,minHeight:folders.length%2?92:48,alignItems:'center',justifyContent:'center',flexDirection:folders.length%2?'column':'row',gap:6,borderRadius:18,borderWidth:1,borderStyle:'dashed',borderColor:c.border}}><Icon name="plus" size={15} color={c.muted}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:14,color:c.muted}}>New folder</Text></Pressable>
   :<View style={{width:'47%',flexGrow:1,minHeight:52,justifyContent:'center',padding:8,borderRadius:18,borderWidth:1,borderStyle:'dashed',borderColor:c.selectedBorder}}><TextInput autoFocus accessibilityLabel="New folder name" value={naming} maxLength={80} placeholder="Folder name" placeholderTextColor={c.muted} returnKeyType="done" onChangeText={setNaming} onSubmitEditing={make} onBlur={make} style={{minHeight:40,paddingHorizontal:8,fontFamily:fonts.uiSemibold,fontSize:16,color:c.text}}/></View>}
 </View>;
}

export function FolderHero({folder,count,onBack,onDelete}:{folder:SpaceFolder;count:number;onBack:()=>void;onDelete:()=>void}){
 const {theme}=useTheme(),c=theme.c,s=useSpaces(),colors=spacePaint(theme,'primary',folder.paint),[editing,setEditing]=useState(false),[name,setName]=useState(folder.title),band=folder.scene!==NO_SCENE||!!folder.cover;
 const saveName=()=>{const t=name.trim();if(t&&t!==folder.title)void updateFolder(folder.id,{title:t});},order=[...s.folders].sort((a,b)=>a.position-b.position),at=order.findIndex(f=>f.id===folder.id);
 return <View style={{borderWidth:1,borderColor:c.border,borderRadius:20,overflow:'hidden',backgroundColor:mixColor(c.surface,.88)}}>
  {band?<View style={{height:84,overflow:'hidden'}}>{folder.cover?<PrivatePhoto path={folder.cover.image.path} height={84}/>:<SpaceScene seed={folder.id} kind={sceneOf(folder)} colors={colors} height={84}/>}</View>:null}
  <View style={{padding:12,gap:8}}>
   <Pressable accessibilityRole="link" accessibilityLabel="Back to all spaces" hitSlop={8} onPress={onBack} style={{alignSelf:'flex-start'}}><Text style={{fontFamily:fonts.uiMedium,fontSize:13,color:c.link}}>← All spaces</Text></Pressable>
   <View style={{flexDirection:'row',alignItems:'center',gap:12}}><LinearGradient colors={colors} start={{x:0,y:0}} end={{x:1,y:1}} style={{width:46,height:46,borderRadius:15,alignItems:'center',justifyContent:'center'}}>{folder.icon?<Text style={{fontSize:24,lineHeight:30}}>{folder.icon}</Text>:<Icon name="folder" size={20} color="#fff"/>}</LinearGradient>
    <View style={{flex:1,minWidth:0}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:10.5,letterSpacing:1.4,textTransform:'uppercase',color:c.inkPrimary}}>Folder</Text><Text accessibilityRole="header" style={{fontFamily:fonts.editorial,fontSize:23,lineHeight:27,color:c.cardInk}}>{folder.title}</Text><Text style={{fontFamily:fonts.ui,fontSize:12.2,color:c.cardMuted}}>{count?plural(count):'Empty for now'}</Text></View></View>
   <View style={{flexDirection:'row',gap:8}}><MuseButton height={36} label="Edit folder" onPress={()=>{setName(folder.title);setEditing(true);}}/><MuseButton height={36} label="Delete" onPress={onDelete}/></View>
  </View>
  <Sheet visible={editing} title="Edit folder" onClose={()=>{saveName();setEditing(false);}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:10}}><View style={{width:46,height:46,borderRadius:13,borderWidth:1,borderColor:c.border,alignItems:'center',justifyContent:'center'}}><EmojiButton value={folder.icon} label="Folder icon" onChange={icon=>void updateFolder(folder.id,{icon})} hideClear/></View><TextInput accessibilityLabel="Name" value={name} maxLength={80} onChangeText={setName} onEndEditing={saveName} returnKeyType="done" style={{flex:1,minHeight:46,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl,fontFamily:fonts.uiSemibold,fontSize:16,color:c.text}}/></View>
   {folder.icon?<MuseButton height={34} label="Remove icon" onPress={()=>void updateFolder(folder.id,{icon:null})} style={{alignSelf:'flex-start'}}/>:null}
   <LookEditor seed={folder.id} accent="primary" paint={folder.paint} scene={folder.scene} autoScene="space" cover={folder.cover} photoOwner={folder.id} allowNone onPaint={(paint,accent)=>void updateFolder(folder.id,{paint:paint??(accent&&accent!=='primary'?{kind:'solid',color:accent}:null)})} onScene={scene=>void updateFolder(folder.id,{scene})} onCover={cover=>void updateFolder(folder.id,{cover})}/>
   {order.length>1?<View style={{flexDirection:'row',gap:8}}><MuseButton style={{flex:1}} label="Move earlier" disabled={at<=0||s.busy} onPress={()=>void moveFolderBy(folder.id,-1)}/><MuseButton style={{flex:1}} label="Move later" disabled={at>=order.length-1||s.busy} onPress={()=>void moveFolderBy(folder.id,1)}/></View>:null}
   {s.error?<Text variant="meta" tone="urgency">{s.error}</Text>:null}
   <MuseButton primary label="Done" onPress={()=>{saveName();setEditing(false);}}/>
  </Sheet>
 </View>;
}
