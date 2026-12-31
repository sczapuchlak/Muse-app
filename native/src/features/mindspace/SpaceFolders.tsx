import React,{useState} from 'react';
import {Pressable,TextInput,View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import type {PageView,SpaceFolder} from '@/lib/lists/model';
import {Text} from '@native/components/Text';
import {Icon} from '@native/components/Icon';
import {Sheet} from '@native/components/Screen';
import {MuseButton,mixColor} from '@native/components/MusePrimitives';
import {EmojiButton} from '@native/features/today/controls';
import {skyTheme,useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {PrivatePhoto} from './media';
import {spacePaint} from './paint';
import {tap} from '@native/components/Controls';
import {skyGlow,SpaceArt,SpaceHead} from './SpaceHead';
import {LookEditor,NO_SCENE} from './SpaceLook';
import {createFolder,moveFolderBy,updateFolder,useSpaces} from './spacesStore';

/** components/lists/SpaceFolders.tsx: folders sit in the library grid as soft dashed stacks, and a folder opens under the same compact header as a space. */
const sceneOf=(f:SpaceFolder)=>f.scene&&f.scene!==NO_SCENE?f.scene:'space',plural=(n:number)=>`${n} space${n===1?'':'s'}`;
export function FolderTile({folder:f,count:n,onOpen}:{folder:SpaceFolder;count:number;onOpen:()=>void}){
 const {theme}=useTheme(),c=theme.c,colors=spacePaint(theme,'primary',f.paint),w=36,h=28;
 return <Pressable accessibilityRole="button" accessibilityLabel={`Open folder ${f.title}, ${plural(n)}`} onPress={()=>{tap();onOpen();}} style={({pressed})=>({flex:1,flexDirection:'row',alignItems:'center',gap:12,minHeight:66,paddingVertical:8,paddingLeft:11,paddingRight:9,borderRadius:18,borderWidth:1,borderColor:mixColor(colors[0],.55,c.border),backgroundColor:mixColor(colors[0],pressed?.16:.07,c.surface)})}>
  <View style={{width:w,height:h,marginTop:5,marginRight:7}}>{[[14,-8,9,.4],[7,-4,5,.65],[0,0,0,1]].map(([x,y,r,o],i)=><View key={i} style={{position:'absolute',top:0,left:0,width:w,height:h,borderRadius:9,overflow:'hidden',opacity:o,transform:[{translateX:x*w/56},{translateY:y*h/42},{rotate:`${r}deg`}]}}><LinearGradient colors={colors} start={{x:0,y:0}} end={{x:1,y:1}} style={{flex:1,alignItems:'center',justifyContent:'center'}}>{i<2?null:f.cover?<PrivatePhoto backdrop path={f.cover.image.thumbnailPath} focus={f.cover.focus}/>:f.icon?<Text style={{fontSize:h*.5,lineHeight:h*.64}}>{f.icon}</Text>:null}</LinearGradient></View>)}</View>
  <View style={{flex:1,minWidth:0,gap:1}}><Text numberOfLines={2} style={{fontFamily:fonts.uiSemibold,fontSize:14.6,lineHeight:18.2,color:c.cardInk}}>{f.title}</Text><Text numberOfLines={1} style={{fontFamily:fonts.ui,fontSize:12.6,lineHeight:16.6,color:c.cardMuted}}>{n?plural(n):'Empty'}</Text></View>
 </Pressable>;
}
/** Beside the folders: make another. */
export function NewFolder(){
 const {theme:{c}}=useTheme(),[naming,setNaming]=useState<string|null>(null),make=()=>{const t=naming?.trim();setNaming(null);if(t)void createFolder(t);};
 return <View style={{flex:1,minHeight:66,justifyContent:'center',borderRadius:18,borderWidth:1,borderStyle:'dashed',borderColor:mixColor(c.primary,.55,c.border),backgroundColor:mixColor(c.primary,.05,c.surface)}}>
  {naming===null?<Pressable accessibilityRole="button" accessibilityLabel="New folder" onPress={()=>{tap();setNaming('');}} style={{flex:1,minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7}}><Icon name="plus" size={14} color={c.cardInk}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:14,color:c.cardInk}}>New folder</Text></Pressable>
   :<TextInput autoFocus accessibilityLabel="New folder name" value={naming} maxLength={80} placeholder="Folder name" placeholderTextColor={c.muted} returnKeyType="done" onChangeText={setNaming} onSubmitEditing={make} onBlur={make} style={{margin:8,minHeight:44,paddingHorizontal:10,borderRadius:10,borderWidth:1,borderColor:c.selectedBorder,backgroundColor:c.surfaceControl,fontFamily:fonts.ui,fontSize:16,color:c.text}}/>}
 </View>;
}
/** The last tile: a new space, and (in the library) a new folder. */
export function NewTile({folders,view,onNew}:{folders:boolean;view:PageView;onNew:()=>void}){
 const {theme:{c}}=useTheme(),[naming,setNaming]=useState<string|null>(null),list=view==='list',make=()=>{const t=naming?.trim();setNaming(null);if(t)void createFolder(t);};
 return <View style={{flex:1,flexDirection:list?'row':'column',alignItems:'center',justifyContent:'center',gap:list?14:6,minHeight:list?60:view==='compact'?104:150,padding:8,borderRadius:view==='compact'?16:20,borderWidth:1.5,borderStyle:'dashed',borderColor:mixColor(c.primary,.55,c.border),backgroundColor:mixColor(c.primary,.05,c.surface)}}>
  <Pressable accessibilityRole="button" onPress={()=>{tap();onNew();}} style={{minHeight:44,flexDirection:list?'row':'column',alignItems:'center',justifyContent:'center',gap:view==='compact'?3:8,paddingHorizontal:8}}><Icon name="plus" size={view==='grid'?24:18} color={c.cardInk}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:view==='compact'?12.5:15,color:c.cardInk}}>New space</Text></Pressable>
  {!folders?null:naming===null?<Pressable accessibilityRole="button" accessibilityLabel="New folder" onPress={()=>setNaming('')} style={{minHeight:36,flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:6}}><Icon name="folder" size={14} color={c.cardMuted}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:view==='compact'?11.5:13.4,color:c.cardMuted}}>New folder</Text></Pressable>
   :<TextInput autoFocus accessibilityLabel="New folder name" value={naming} maxLength={80} placeholder="Folder name" placeholderTextColor={c.muted} returnKeyType="done" onChangeText={setNaming} onSubmitEditing={make} onBlur={make} style={{alignSelf:'stretch',flexGrow:list?1:0,minHeight:40,paddingHorizontal:10,borderRadius:10,borderWidth:1,borderColor:c.selectedBorder,backgroundColor:c.surfaceControl,fontFamily:fonts.ui,fontSize:16,color:c.text}}/>}
 </View>;
}

export function FolderHero({folder,count,onBack,onDelete}:{folder:SpaceFolder;count:number;onBack:()=>void;onDelete:()=>void}){
 const {theme}=useTheme(),c=theme.c,s=useSpaces(),[editing,setEditing]=useState(false),[name,setName]=useState(folder.title),edit=()=>{setName(folder.title);setEditing(true);};
 const saveName=()=>{const t=name.trim();if(t&&t!==folder.title)void updateFolder(folder.id,{title:t});},order=[...s.folders].sort((a,b)=>a.position-b.position),at=order.findIndex(f=>f.id===folder.id);
 return <View style={{gap:8}}>
  <View accessibilityLabel="Breadcrumb" style={{flexDirection:'row',alignItems:'center',gap:6}}><Pressable accessibilityRole="link" onPress={onBack} hitSlop={8} style={{minHeight:30,justifyContent:'center'}}><Text style={{fontFamily:fonts.uiMedium,fontSize:13,color:skyTheme(theme).c.muted,...skyGlow(theme)}}>Spaces</Text></Pressable><Text style={{fontSize:13,color:skyTheme(theme).c.muted,...skyGlow(theme)}}>›</Text><Text numberOfLines={1} style={{flexShrink:1,fontFamily:fonts.uiSemibold,fontSize:13,color:skyTheme(theme).c.text,...skyGlow(theme)}}>{folder.title}</Text></View>
  <SpaceHead accent={spacePaint(theme,'primary',folder.paint)[0]} art={folder.scene!==NO_SCENE||folder.cover?<SpaceArt wide cover={folder.cover} scene={sceneOf(folder)} seed={folder.id} accent="primary" paint={folder.paint}/>:undefined} icon={folder.icon} glyph="folder" iconLabel="Folder icon" title={folder.title} description={`Folder · ${count?plural(count):'empty for now'}`} menuLabel={folder.title} menu={[{id:'edit',icon:'edit',label:'Edit folder',onSelect:edit},{id:'delete',icon:'trash',label:'Delete folder…',onSelect:onDelete}]}/>
  <Sheet visible={editing} title="Edit folder" onClose={()=>{saveName();setEditing(false);}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:10}}><View style={{width:46,height:46,borderRadius:13,borderWidth:1,borderColor:c.border,alignItems:'center',justifyContent:'center'}}><EmojiButton value={folder.icon} label="Folder icon" onChange={icon=>void updateFolder(folder.id,{icon})} hideClear/></View><TextInput accessibilityLabel="Name" value={name} maxLength={80} onChangeText={setName} onEndEditing={saveName} returnKeyType="done" style={{flex:1,minHeight:46,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl,fontFamily:fonts.uiSemibold,fontSize:16,color:c.text}}/></View>
   {folder.icon?<MuseButton height={34} label="Remove icon" onPress={()=>void updateFolder(folder.id,{icon:null})} style={{alignSelf:'flex-start'}}/>:null}
   <LookEditor seed={folder.id} accent="primary" paint={folder.paint} scene={folder.scene} autoScene="space" cover={folder.cover} photoOwner={folder.id} allowNone onPaint={(paint,accent)=>void updateFolder(folder.id,{paint:paint??(accent&&accent!=='primary'?{kind:'solid',color:accent}:null)})} onScene={(scene,dropPhoto)=>void updateFolder(folder.id,{scene,...(dropPhoto?{cover:null}:{})})} onCover={cover=>void updateFolder(folder.id,{cover})}/>
   {order.length>1?<View style={{flexDirection:'row',gap:8}}><MuseButton style={{flex:1}} label="Move earlier" disabled={at<=0||s.busy} onPress={()=>void moveFolderBy(folder.id,-1)}/><MuseButton style={{flex:1}} label="Move later" disabled={at>=order.length-1||s.busy} onPress={()=>void moveFolderBy(folder.id,1)}/></View>:null}
   {s.error?<Text variant="meta" tone="urgency">{s.error}</Text>:null}
   <MuseButton primary label="Done" onPress={()=>{saveName();setEditing(false);}}/>
  </Sheet>
 </View>;
}
