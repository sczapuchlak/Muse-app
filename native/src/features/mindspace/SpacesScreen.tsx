import {SpaceInformation} from './SpaceInformation';
import {SpaceFrame,SpaceLibraryCard,spaceStat} from './SpacePresentation';
import {spacePaint} from './paint';
import {LinearGradient} from 'expo-linear-gradient';
import {withAlpha} from '@native/theme/ink';
import {MindspaceNav} from './MindspaceNav';
import React,{useState} from 'react';
import {Alert,Linking,ScrollView,View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {areaView} from '@/lib/lists/areas';
import {isDone,progress,type ListSection,type ListItem} from '@/lib/lists/model';
import {newCard,cardPresets,docText,safeHref,type CardData,type ListBlock,type BlockKind} from '@/lib/lists/blocks';
import {frequencyLabel,itemSorts,sortItems} from '@/lib/lists/order';
import {scheduleState} from '@/lib/lists/schedule';
import {effectiveEvents,linkedTask,toggleViaPlanner} from '@/components/lists/taskLink';
import {Screen,Section,Sheet} from '@native/components/Screen';
import {Card,Divider} from '@native/components/Surfaces';
import {Text} from '@native/components/Text';
import {Check,Field,IconButton,Progress} from '@native/components/Controls';
import {ChoiceMenu,MuseButton} from '@native/components/MusePrimitives';
import {Empty,ErrorState,Loading} from '@native/components/Feedback';
import {IconTile} from '@native/components/Icon';
import {useToday} from '@native/data/hooks';
import {stores,useModule} from '@native/data/stores';
import {ModuleTabs,moduleTabs} from '@native/navigation/moduleTabs';
import {fonts} from '@native/theme/tokens';
import {useTheme} from '@native/theme/ThemeProvider';
import {accentColor} from '@native/theme/accent';
import {PrivatePhoto} from './media';
import {BlockEditor,SectionEditor,NewSpace,SpaceEditor,SpaceItemEditor} from './SpacesForms';
import {TemplateChoices,TemplateManager} from './SpaceCardTools';
import {FilterPill,MindspaceArchive,SearchPlus} from './MindspaceArchive';
import {moveList} from './spacesStore';
import {addItem,copyList,deleteBlock,deleteList,deleteSection,loadSpaces,saveBlock,saveList,saveSection,toggleItem,updateItem,useSpaces} from './spacesStore';
export {loadSpaces} from './spacesStore';

export function SpacesScreen(){
 const s=useSpaces(),today=useToday(),[planner]=useModule(stores.planner),{theme}=useTheme(),[query,setQuery]=useState(''),[scope,setScope]=useState<'active'|'templates'|'archived'>('active'),[sort,setSort]=useState<'updated'|'name'|'due'>('updated'),[editing,setEditing]=useState<ReturnType<typeof useSpaces>['lists'][number]|'new'|null>(null);
 // Lists.tsx ListsLibrary: the same stats, scopes, search (title, description and what the space holds) and sorts.
 const stats=React.useMemo(()=>new Map(s.lists.map(l=>[l.id,spaceStat(l,s,planner.state,today)])),[s,planner.state,today]);
 const lists=s.lists.filter(l=>scope==='templates'?l.isTemplate&&!l.archivedAt:scope==='archived'?!!l.archivedAt:!l.isTemplate&&!l.archivedAt)
  .filter(l=>!query.trim()||`${l.title} ${l.description??''} ${stats.get(l.id)?.words??''}`.toLowerCase().includes(query.trim().toLowerCase()))
  .sort((a,b)=>Number(b.pinned)-Number(a.pinned)||(sort==='name'?a.title.localeCompare(b.title):sort==='due'?(stats.get(b.id)?.due??0)-(stats.get(a.id)?.due??0):b.updatedAt.localeCompare(a.updatedAt)));
 const counts={active:s.lists.filter(l=>!l.isTemplate&&!l.archivedAt).length,templates:s.lists.filter(l=>l.isTemplate&&!l.archivedAt).length,archived:s.lists.filter(l=>l.archivedAt).length};
 return <Screen title="Mindspace" back toolbar={<MindspaceNav current="spaces"/>} onRefresh={()=>void loadSpaces()}>
  {s.error?<ErrorState message={s.error} onRetry={()=>void loadSpaces()}/>:null}
  {/* Lists.tsx: one archive container — the Spaces hero, search with + beside it, the scopes with the small sort button on the same row, then the spaces */}
  <MindspaceArchive kicker="Spaces" title="A space for everything you’re planning" wash={theme.c.primary}>
   <SearchPlus pill label="Search spaces" placeholder="Search spaces…" value={query} onChangeText={setQuery} plusLabel="New space" onPlus={()=>setEditing('new')}/>
   <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
    <View style={{flex:1,flexDirection:'row',gap:6}}>{(['active','templates','archived'] as const).map((x,i)=><FilterPill key={x} large index={i} label={x==='active'?'Spaces':x==='templates'?'Templates':'Archived'} count={counts[x]} on={scope===x} onPress={()=>setScope(x)}/>)}</View>
    <ChoiceMenu variant="icon" icon="sort" label="Sort spaces" value={sort} options={[{id:'updated',label:'Recently updated'},{id:'name',label:'Name'},{id:'due',label:'Most due'}]} onSelect={setSort}/>
   </View>
   {!s.loaded&&!s.error?<Loading/>:null}
   {lists.map(l=><View key={l.id} style={{gap:6}}><SpaceLibraryCard list={l} stat={stats.get(l.id)!} onOpen={()=>router.push({pathname:'/mindspace/space/[id]',params:{id:l.id}})} onSettings={()=>setEditing(l)} onPin={()=>void saveList({...l,pinned:!l.pinned,updatedAt:new Date().toISOString()})}/>{scope==='templates'?<MuseButton label="Use template" onPress={async()=>{const id=await copyList(l.id,{title:l.title,isTemplate:false,today});if(id)router.push({pathname:'/mindspace/space/[id]',params:{id}});}}/>:null}</View>)}
   {s.loaded&&!lists.length?<Empty icon="notes" title={query?'Nothing by that name':scope==='active'?'A space for everything you’re planning.':scope==='templates'?'No templates yet':'Nothing archived'} action={scope==='active'&&!query?{label:'New space',onPress:()=>setEditing('new')}:undefined}/>:null}
  </MindspaceArchive>
  {editing==='new'?<NewSpace today={today} onClose={()=>setEditing(null)} onCreated={id=>router.push({pathname:'/mindspace/space/[id]',params:{id}})}/>:editing?<SpaceEditor key={editing.id} initial={editing} today={today} onClose={()=>setEditing(null)} onCreated={id=>router.push({pathname:'/mindspace/space/[id]',params:{id}})}/>:null}
 </Screen>;
}
export {SpaceScreen} from './SpaceDetail';
