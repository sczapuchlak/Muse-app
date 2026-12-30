import React,{useState} from 'react';
import {View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {Screen,Sheet} from '@native/components/Screen';
import {Text} from '@native/components/Text';
import {ChoiceMenu,MuseButton} from '@native/components/MusePrimitives';
import {Empty,ErrorState,Loading} from '@native/components/Feedback';
import {useToday} from '@native/data/hooks';
import {stores,useModule} from '@native/data/stores';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {FilterPill,MindspaceArchive,SearchPlus} from './MindspaceArchive';
import {MindspaceNav} from './MindspaceNav';
import {FolderHero,FolderTiles} from './SpaceFolders';
import {SpaceLibraryCard,spaceStat} from './SpacePresentation';
import {SpaceSettings} from './SpaceSettings';
import {TemplateManager} from './SpaceCardTools';
import {PieceTemplateShelf} from './SpaceTemplates';
import {NewSpace,SpaceEditor} from './SpacesForms';
import {copyList,deleteFolder,loadSpaces,moveListToFolder,saveList,useSpaces} from './spacesStore';
export {loadSpaces} from './spacesStore';

export function SpacesScreen(){
 const s=useSpaces(),today=useToday(),[planner]=useModule(stores.planner),{theme}=useTheme(),[query,setQuery]=useState(''),[scope,setScope]=useState<'active'|'templates'|'archived'>('active'),[sort,setSort]=useState<'updated'|'name'|'due'>('updated'),[editing,setEditing]=useState<string|null>(null),[details,setDetails]=useState(false),[templates,setTemplates]=useState(false),[confirm,setConfirm]=useState(false);
 // Folders (Spaces 2.0): the library shows loose spaces and folder tiles; a folder shows its own spaces. Search looks everywhere.
 const params=useLocalSearchParams<{folder?:string}>(),folder=s.folders.find(f=>f.id===params.folder)??null,setFolder=(id:string|null)=>router.setParams({folder:id??''}),folders=[...s.folders].sort((a,b)=>a.position-b.position),inFolder=(id:string)=>s.lists.filter(l=>l.folderId===id&&!l.isTemplate&&!l.archivedAt),searching=!!query.trim(),chosen=s.lists.find(l=>l.id===editing);
 // Lists.tsx ListsLibrary: the same stats, scopes, search (title, description and what the space holds) and sorts.
 const stats=React.useMemo(()=>new Map(s.lists.map(l=>[l.id,spaceStat(l,s,planner.state,today)])),[s,planner.state,today]);
 const lists=s.lists.filter(l=>scope==='templates'?l.isTemplate&&!l.archivedAt:scope==='archived'?!!l.archivedAt:!l.isTemplate&&!l.archivedAt)
  .filter(l=>!query.trim()||`${l.title} ${l.description??''} ${stats.get(l.id)?.words??''}`.toLowerCase().includes(query.trim().toLowerCase()))
  .filter(l=>searching||scope!=='active'||!s.pagesReady?true:folder?l.folderId===folder.id:!l.folderId||!s.folders.some(f=>f.id===l.folderId))
  .sort((a,b)=>Number(b.pinned)-Number(a.pinned)||(sort==='name'?a.title.localeCompare(b.title):sort==='due'?(stats.get(b.id)?.due??0)-(stats.get(a.id)?.due??0):b.updatedAt.localeCompare(a.updatedAt)));
 const counts={active:folder?inFolder(folder.id).length:s.lists.filter(l=>!l.isTemplate&&!l.archivedAt).length,templates:s.lists.filter(l=>l.isTemplate&&!l.archivedAt).length+s.spaceTemplates.length,archived:s.lists.filter(l=>l.archivedAt).length};
 return <Screen title="Mindspace" back toolbar={<MindspaceNav current="spaces"/>} onRefresh={()=>void loadSpaces()}>
  {s.error?<ErrorState message={s.error} onRetry={()=>void loadSpaces()}/>:null}
  {/* Lists.tsx: one archive container — the Spaces hero, search with + beside it, the scopes with the small sort button on the same row, then the spaces */}
  <MindspaceArchive kicker="Spaces" title="A space for everything you’re planning" wash={theme.c.primary}>
   <SearchPlus pill label="Search spaces" placeholder="Search spaces…" value={query} onChangeText={setQuery} plusLabel="New space" onPlus={()=>setEditing('new')}/>
   <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
    <View style={{flex:1,flexDirection:'row',gap:6}}>{(['active','templates','archived'] as const).map((x,i)=><FilterPill key={x} large index={i} label={x==='active'?'Spaces':x==='templates'?'Templates':'Archived'} count={counts[x]} on={scope===x} onPress={()=>setScope(x)}/>)}</View>
    <ChoiceMenu variant="icon" icon="sort" label="Sort spaces" value={sort} options={[{id:'updated',label:'Recently updated'},{id:'name',label:'Name'},{id:'due',label:'Most due'}]} onSelect={setSort}/>
   </View>
   {folder&&!searching&&scope==='active'?<FolderHero key={folder.id} folder={folder} count={inFolder(folder.id).length} onBack={()=>setFolder(null)} onDelete={()=>setConfirm(true)}/>:null}
   {s.loaded&&s.pagesReady&&scope==='active'&&!searching&&!folder&&(s.lists.length||folders.length)?<FolderTiles folders={folders} inFolder={inFolder} onOpen={setFolder}/>:null}
   {!s.loaded&&!s.error?<Loading/>:null}
   {lists.map(l=><View key={l.id} style={{gap:6}}><SpaceLibraryCard list={l} stat={stats.get(l.id)!} pages={s.pages.filter(p=>p.listId===l.id).length+1} onOpen={()=>router.push({pathname:'/mindspace/space/[id]',params:{id:l.id}})} onSettings={()=>{setDetails(false);setEditing(l.id);}} onPin={()=>void saveList({...l,pinned:!l.pinned,updatedAt:new Date().toISOString()})}/>{scope==='templates'?<MuseButton label="Use template" onPress={async()=>{const id=await copyList(l.id,{title:l.title,isTemplate:false,today});if(id)router.push({pathname:'/mindspace/space/[id]',params:{id}});}}/>:null}</View>)}
   {s.loaded&&!lists.length&&!(scope==='templates'&&s.spaceTemplates.length)&&!(scope==='active'&&!searching&&!folder&&folders.length)?<Empty icon="notes" title={folder&&!searching&&scope==='active'?`Nothing in ${folder.title} yet.`:query?'Nothing by that name':scope==='active'?'A space for everything you’re planning.':scope==='templates'?'No templates yet':'Nothing archived'} action={scope==='active'&&!query?{label:'New space',onPress:()=>setEditing('new')}:undefined}/>:null}
   {scope==='templates'&&s.loaded?<PieceTemplateShelf/>:null}
  </MindspaceArchive>
  {editing==='new'?<NewSpace today={today} onClose={()=>setEditing(null)} onCreated={id=>{const f=folder?.id;void (f?moveListToFolder(id,f):Promise.resolve()).then(()=>router.push({pathname:'/mindspace/space/[id]',params:{id}}));}}/>:null}
  {chosen?<SpaceSettings list={chosen} today={today} visible={!details} onClose={()=>setEditing(null)} onDetails={()=>{setEditing(chosen.id);setDetails(true);}} onTemplates={()=>setTemplates(true)} fromLibrary/>:null}
  {chosen&&details?<SpaceEditor key={chosen.id} initial={chosen} today={today} onClose={()=>{setDetails(false);setEditing(null);}} onCreated={()=>{}}/>:null}
  <TemplateManager visible={templates} onClose={()=>setTemplates(false)}/>
  <Sheet visible={confirm&&!!folder} title={`Delete the “${folder?.title??''}” folder?`} onClose={()=>setConfirm(false)}><Text style={{fontFamily:fonts.ui,fontSize:14.4,lineHeight:22,color:theme.c.text}}>Only the folder goes. {folder&&inFolder(folder.id).length?`Its ${inFolder(folder.id).length} space${inFolder(folder.id).length===1?'':'s'} move back to the library, untouched.`:'It’s empty.'}</Text>
   <View style={{flexDirection:'row',gap:8}}><MuseButton primary label="Delete folder" disabled={s.busy} onPress={async()=>{if(folder&&await deleteFolder(folder.id)){setConfirm(false);setFolder(null);}}}/><MuseButton label="Keep it" onPress={()=>setConfirm(false)}/></View></Sheet>
 </Screen>;
}
export {SpaceScreen} from './SpaceDetail';
