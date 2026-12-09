import React, {useState} from 'react';
import {Alert,View} from 'react-native';
import {normalizeTagPath,tagPaths,tagRenameError,type NoteTag} from '@/lib/notes';
import {Sheet} from '@native/components/Screen';
import {Text} from '@native/components/Text';
import {Field} from '@native/components/Controls';
import {ChoiceMenu,MuseButton} from '@native/components/MusePrimitives';
import {stores,useModule} from '@native/data/stores';

export function NoteTags({noteId,onClose}:{noteId?:string;onClose:()=>void}){
 const [v,store]=useModule(stores.notes),[editing,setEditing]=useState<NoteTag|'new'|null>(null),[raw,setRaw]=useState('');
 const linked=new Set(v.state.links.filter(l=>l.noteId===noteId).map(l=>l.tagId)),path=normalizeTagPath(raw),problem=editing&&editing!=='new'?tagRenameError(v.state,editing.id,raw):!path?'Enter a tag name.':v.state.tags.some(t=>t.path===path)?'That tag path already exists.':'';
 const dispatch=store.dispatch,ready=v.loaded&&!v.error;
 return <Sheet popover visible title={noteId?'Note tags':'Manage tags'} onClose={onClose}>
  {v.state.tags.slice().sort((a,b)=>a.path.localeCompare(b.path)).map(t=><View key={t.id} style={{gap:5}}><View style={{flexDirection:'row',gap:7,alignItems:'center'}}><MuseButton label={`#${t.path}`} selected={noteId?linked.has(t.id):t.pinned} style={{flex:1}} disabled={!ready} onPress={()=>noteId?dispatch({type:'tag/toggle',noteId,tagId:t.id}):dispatch({type:'tag/pin',id:t.id})}/><MuseButton label="Edit" accessibilityLabel={`Edit tag ${t.path}`} onPress={()=>{setEditing(t);setRaw(t.path);}}/><MuseButton label="Delete" accessibilityLabel={`Delete tag ${t.path}`} disabled={!ready} onPress={()=>Alert.alert('Delete tag branch?',`#${t.path} and nested tags will be removed. Your notes stay intact.`,[{text:'Keep',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>dispatch({type:'tag/delete',id:t.id})}])}/></View></View>)}
  {!v.state.tags.length?<Text variant="body" tone="muted">No tags yet.</Text>:null}
  <MuseButton label="+ New tag" disabled={!ready} onPress={()=>{setEditing('new');setRaw('');}}/>
  {editing?<View style={{gap:8}}><Field label={editing==='new'?'New tag':'Tag path'} accessibilityLabel="Tag path" value={raw} onChangeText={setRaw} autoCapitalize="none" placeholder="home/projects"/><Text variant="meta" tone="muted">{path?`#${path}`:'Use / for nested tags'}</Text>{raw&&problem?<Text variant="meta" tone="urgency">{problem}</Text>:null}<View style={{flexDirection:'row',gap:8}}><MuseButton label="Cancel tag edit" onPress={()=>setEditing(null)}/><MuseButton label="Save tag" primary disabled={!ready||!!problem} onPress={()=>{const ancestorIds=tagPaths(path).slice(0,-1).map(()=>crypto.randomUUID());if(editing==='new')dispatch({type:'tag/create',id:crypto.randomUUID(),path,ancestorIds,...(noteId?{noteId}:{})});else dispatch({type:'tag/rename',id:editing.id,path,ancestorIds});setRaw('');setEditing(null);}}/></View></View>:null}
 </Sheet>;
}
