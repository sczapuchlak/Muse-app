import React,{useState} from 'react';
import {Pressable,View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {Screen,Sheet} from '@native/components/Screen';
import {Text} from '@native/components/Text';
import type {MuseList} from '@/lib/lists/model';
import {tap} from '@native/components/Controls';
import type {OverflowAction} from '@native/components/OverflowMenu';
import {MuseButton} from '@native/components/MusePrimitives';
import {Empty,ErrorState,Loading} from '@native/components/Feedback';
import {useToday} from '@native/data/hooks';
import {stores,useModule} from '@native/data/stores';
import {skyTheme,useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {SearchPlus} from './MindspaceArchive';
import {OptionPills,skyGlow,SwitchButton,TileGrid,useColumns,ViewSwitch} from './SpaceHead';
import {setLibraryView,useLibraryView} from './libraryView';
import {FolderHero,FolderTile,NewFolderSheet,NewTile} from './SpaceFolders';
import {SpaceLibraryCard,spaceStat} from './SpacePresentation';
import {SpaceSettings} from './SpaceSettings';
import {TemplateManager} from './SpaceTemplateManager';
import {PieceTemplateShelf} from './SpaceTemplates';
import {NewSpace,SpaceEditor} from './SpacesForms';
import {copyList,deleteFolder,deleteList,loadSpaces,moveListToFolder,saveList,useSpaces} from './spacesStore';
export {loadSpaces} from './spacesStore';

const sorts=[{id:'updated',label:'Recently updated'},{id:'name',label:'Name'},{id:'due',label:'Most due'}] as const;type Sort=typeof sorts[number]['id'];
/** Lists.tsx ListsLibrary: search with + beside it, underlined tabs, one view switch, then every space, folder and "New space" as even tiles. */
export function SpacesScreen(){
 const s=useSpaces(),today=useToday(),[planner]=useModule(stores.planner),{theme}=useTheme(),c=theme.c,sky=theme.c,view=useLibraryView(),cols=useColumns(view),[query,setQuery]=useState(''),[scope,setScope]=useState<'active'|'templates'|'archived'>('active'),[sort,setSort]=useState<Sort>('updated'),[options,setOptions]=useState(false),[naming,setNaming]=useState(false),[editing,setEditing]=useState<string|null>(null),[details,setDetails]=useState(false),[templates,setTemplates]=useState(false),[confirm,setConfirm]=useState(false),[gone,setGone]=useState<string|null>(null);
 // Folders (Spaces 2.0): the library shows loose spaces and folder tiles; a folder shows its own spaces. Search looks everywhere.
 const params=useLocalSearchParams<{folder?:string;new?:string;year?:string}>(),folder=s.folders.find(f=>f.id===params.folder)??null,setFolder=(id:string|null)=>router.setParams({folder:id??''}),folders=[...s.folders].sort((a,b)=>a.position-b.position),inFolder=(id:string)=>s.lists.filter(l=>l.folderId===id&&!l.isTemplate&&!l.archivedAt),searching=!!query.trim(),chosen=s.lists.find(l=>l.id===editing),going=s.lists.find(l=>l.id===gone);
 // /spaces?new=year-ahead&year=2027 (Life Atlas → Overview) opens the form with that starter chosen.
 const asked=params.new;React.useEffect(()=>{if(asked&&s.loaded)setEditing('new');},[asked,s.loaded]);
 const stats=React.useMemo(()=>new Map(s.lists.map(l=>[l.id,spaceStat(l,s,planner.state,today)])),[s,planner.state,today]);
 const lists=s.lists.filter(l=>scope==='templates'?l.isTemplate&&!l.archivedAt:scope==='archived'?!!l.archivedAt:!l.isTemplate&&!l.archivedAt)
  .filter(l=>!searching||`${l.title} ${l.description??''} ${stats.get(l.id)?.words??''}`.toLowerCase().includes(query.trim().toLowerCase()))
  .filter(l=>searching||scope!=='active'||!s.pagesReady?true:folder?l.folderId===folder.id:!l.folderId||!s.folders.some(f=>f.id===l.folderId))
  .sort((a,b)=>Number(b.pinned)-Number(a.pinned)||(sort==='name'?a.title.localeCompare(b.title):sort==='due'?(stats.get(b.id)?.due??0)-(stats.get(a.id)?.due??0):b.updatedAt.localeCompare(a.updatedAt)));
 const counts={active:folder?inFolder(folder.id).length:s.lists.filter(l=>!l.isTemplate&&!l.archivedAt).length,templates:s.lists.filter(l=>l.isTemplate&&!l.archivedAt).length+s.spaceTemplates.length,archived:s.lists.filter(l=>l.archivedAt).length};
 const showFolders=s.pagesReady&&scope==='active'&&!searching&&!folder,open=(id:string)=>router.push({pathname:'/spaces/[id]',params:{id}}),change=(l:MuseList,patch:Partial<MuseList>)=>void saveList({...l,...patch,updatedAt:new Date().toISOString()});
 const menu=(l:MuseList):OverflowAction[]=>[
  {id:'pin',icon:'pin',label:l.pinned?'Unpin':'Pin to the top',onSelect:()=>change(l,{pinned:!l.pinned})},
  l.isTemplate?{id:'use',icon:'plus',label:'Use template',onSelect:()=>void copyList(l.id,{title:l.title,isTemplate:false,today}).then(id=>{if(id)open(id);})}:{id:'dup',icon:'columns',label:'Duplicate',onSelect:()=>void copyList(l.id,{title:`${l.title} (copy)`,isTemplate:false,today})},
  ...(l.isTemplate?[]:[{id:'tpl',icon:'bookmark',label:'Save as template',onSelect:()=>void copyList(l.id,{title:l.title,isTemplate:true,today})}]),
  {id:'set',icon:'settings',label:s.pagesReady&&!l.isTemplate?'Folder, cover and settings…':'Settings…',onSelect:()=>{setDetails(false);setEditing(l.id);}},
  {id:'arch',icon:'archive',label:l.archivedAt?'Restore':'Archive',onSelect:()=>change(l,{archivedAt:l.archivedAt?null:new Date().toISOString()})},
  {id:'del',icon:'trash',label:'Delete…',onSelect:()=>setGone(l.id)}];
 const tiles=[...lists.map(l=><SpaceLibraryCard key={l.id} list={l} stat={stats.get(l.id)!} view={view} onOpen={()=>open(l.id)} menu={menu(l)}/>)];
 return <Screen title="Spaces" subtitle="A space for everything you’re planning" canvas back onRefresh={()=>void loadSpaces()}>
  {s.error?<ErrorState message={s.error} onRetry={()=>void loadSpaces()}/>:null}
  <View style={{gap:14}}>
   {folder?<FolderHero key={folder.id} folder={folder} count={inFolder(folder.id).length} onBack={()=>setFolder(null)} onDelete={()=>setConfirm(true)}/>:null}
   <SearchPlus label="Search spaces" placeholder="Search spaces…" value={query} onChangeText={setQuery} plusLabel="New space" onPlus={()=>setEditing('new')} beside={showFolders?{icon:'folder',label:'New folder',onPress:()=>setNaming(true)}:undefined}/>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}>
    <View accessibilityRole="tablist" style={{flexShrink:1,flexDirection:'row',borderBottomWidth:1,borderColor:c.divider}}>{(['active','templates','archived'] as const).map(x=>{const on=scope===x;return <Pressable key={x} accessibilityRole="tab" accessibilityState={{selected:on}} accessibilityLabel={`${x==='active'?'Spaces':x==='templates'?'Templates':'Archived'}, ${counts[x]}`} onPress={()=>{tap();setScope(x);}} style={{minHeight:44,paddingHorizontal:5,justifyContent:'center'}}><Text numberOfLines={1} maxFontSizeMultiplier={1.15} style={{fontFamily:fonts.uiSemibold,fontSize:12.6,color:on?sky.text:sky.muted,...skyGlow(theme)}}>{x==='active'?'Spaces':x==='templates'?'Templates':'Archived'} <Text style={{fontFamily:fonts.uiMedium,fontSize:11.4,color:on?sky.text:sky.muted,...skyGlow(theme)}}>{counts[x]}</Text></Text>{on?<View style={{position:'absolute',left:4,right:4,bottom:-2,height:3,borderRadius:3,backgroundColor:c.primary}}/>:null}</Pressable>;})}</View>
    <ViewSwitch label="Show spaces as" value={view} onChange={setLibraryView}><SwitchButton icon="filter" label="View and sort" onPress={()=>setOptions(true)}/></ViewSwitch>
   </View>
   {!s.loaded&&!s.error?<Loading/>:null}
   {/* Folders hold spaces, so they sit in their own shallow row above them. */}
   {s.loaded&&showFolders&&folders.length?<TileGrid cols={Math.max(2,cols)>3?4:2} gap={8} fill label="Folders">{folders.map(f=><FolderTile key={f.id} folder={f} count={inFolder(f.id).length} onOpen={()=>setFolder(f.id)}/>)}</TileGrid>:null}
   {s.loaded&&(tiles.length||showFolders&&folders.length)?<TileGrid cols={cols} gap={view==='grid'?12:8} label="Spaces">{tiles}{scope==='active'&&!searching?<NewTile key="new" view={view} onNew={()=>setEditing('new')}/>:null}</TileGrid>:null}
   {s.loaded&&!tiles.length&&!(showFolders&&folders.length)&&!(scope==='templates'&&s.spaceTemplates.length)?<Empty icon="notes" title={folder&&!searching&&scope==='active'?`Nothing in ${folder.title} yet.`:query?'Nothing by that name':scope==='active'?'A space for everything you’re planning.':scope==='templates'?'No templates yet':'Nothing archived'} action={scope==='active'&&!query?{label:folder?`New space in ${folder.title}`:'Create a space',onPress:()=>setEditing('new')}:undefined}/>:null}
   {scope==='templates'&&s.loaded?<PieceTemplateShelf/>:null}
  </View>
  <Sheet popover visible={options} title="View and sort" onClose={()=>setOptions(false)}><View style={{gap:14}}><OptionPills label="View" options={[{id:'grid',label:'Grid'},{id:'list',label:'List'},{id:'compact',label:'Compact'}] as const} value={view} onPick={setLibraryView}/><OptionPills label="Sort by" options={sorts} value={sort} onPick={setSort}/></View></Sheet>
  <Sheet visible={!!going} title={`Delete “${going?.title??''}”?`} onClose={()=>setGone(null)}><Text style={{fontFamily:fonts.ui,fontSize:14.4,lineHeight:22,color:c.text}}>This permanently deletes the space: its sections, notes, cards, photos, items and history. Linked Planner tasks stay in the Planner.</Text><View style={{flexDirection:'row',gap:8}}><MuseButton label="Delete space" disabled={s.busy} onPress={()=>{const id=gone;setGone(null);if(id)void deleteList(id);}}/><MuseButton label="Keep it" onPress={()=>setGone(null)}/></View></Sheet>
  {editing==='new'?<NewSpace today={today} initial={asked?{starter:asked,year:params.year}:undefined} onClose={()=>{setEditing(null);if(asked)router.setParams({new:'',year:''});}} onCreated={id=>{const f=folder?.id;void (f?moveListToFolder(id,f):Promise.resolve()).then(()=>router.push({pathname:'/spaces/[id]',params:{id}}));}}/>:null}
  {chosen?<SpaceSettings list={chosen} today={today} visible={!details} onClose={()=>setEditing(null)} onDetails={()=>{setEditing(chosen.id);setDetails(true);}} onTemplates={()=>setTemplates(true)} fromLibrary/>:null}
  {chosen&&details?<SpaceEditor key={chosen.id} initial={chosen} today={today} onClose={()=>{setDetails(false);setEditing(null);}} onCreated={()=>{}}/>:null}
  <NewFolderSheet visible={naming} onClose={()=>setNaming(false)}/>
  <TemplateManager visible={templates} onClose={()=>setTemplates(false)}/>
  <Sheet visible={confirm&&!!folder} title={`Delete the “${folder?.title??''}” folder?`} onClose={()=>setConfirm(false)}><Text style={{fontFamily:fonts.ui,fontSize:14.4,lineHeight:22,color:theme.c.text}}>Only the folder goes. {folder&&inFolder(folder.id).length?`Its ${inFolder(folder.id).length} space${inFolder(folder.id).length===1?'':'s'} move back to the library, untouched.`:'It’s empty.'}</Text>
   <View style={{flexDirection:'row',gap:8}}><MuseButton primary label="Delete folder" disabled={s.busy} onPress={async()=>{if(folder&&await deleteFolder(folder.id)){setConfirm(false);setFolder(null);}}}/><MuseButton label="Keep it" onPress={()=>setConfirm(false)}/></View></Sheet>
 </Screen>;
}
export {SpaceScreen} from './SpaceDetail';
