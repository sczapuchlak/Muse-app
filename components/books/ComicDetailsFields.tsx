"use client";
import {useEffect,useState} from 'react';
import {formatContributors,formatRuns,parseContributors,parseIssueList,type ComicDetails,type ComicPublicationType} from '@/lib/books/comics';

/**
 * Book editor: comic publication type, contents and creators (Dec 2026). Detected contents can be corrected or
 * unlinked here; whatever the reader types is marked as their own (`source: 'manual'`) and lookups never
 * overwrite it. Clearing the contents of a detected collection unlinks it rather than letting detection re-add it.
 */
export function ComicDetailsFields({value,onChange}:{value?:ComicDetails;onChange:(next:ComicDetails|undefined)=>void}){
 const [issues,setIssues]=useState(formatRuns(value?.unlinked?[]:value?.issues));
 const [people,setPeople]=useState(formatContributors(value?.contributors));
 useEffect(()=>{setIssues(formatRuns(value?.unlinked?[]:value?.issues));setPeople(formatContributors(value?.contributors));},[value?.type]);// eslint-disable-line react-hooks/exhaustive-deps
 const setType=(type:''|ComicPublicationType)=>onChange(type?{...(value??{}),type}:undefined);
 function commitIssues(text:string){
  if(!value)return;const runs=parseIssueList(text);
  onChange(runs.length?{...value,issues:runs,source:'manual',unlinked:undefined}:{...value,issues:undefined,source:value.issues?.length?'manual':value.source,unlinked:value.issues?.length?true:value.unlinked});
 }
 function commitPeople(text:string){if(!value)return;const list=parseContributors(text);onChange({...value,contributors:list.length?list:undefined});}
 const invalidIssues=!!issues.trim()&&!parseIssueList(issues).length,invalidPeople=!!people.trim()&&!parseContributors(people).length;
 return <fieldset className="muse-books-form-section muse-comic-fields"><legend>Comic details</legend>
  <label>Publication<select value={value?.type??''} onChange={e=>setType(e.target.value as ''|ComicPublicationType)}>
   <option value="">Not a comic</option><option value="issue">Single issue</option><option value="collected">Collected edition</option><option value="omnibus">Omnibus</option>
  </select></label>
  {value&&<>
   <label>{value.type==='issue'?'Issue':'Collects'}<input placeholder={value.type==='issue'?'Books of Doom #1':'Books of Doom #1–6'} value={issues} onChange={e=>setIssues(e.target.value)} onBlur={e=>commitIssues(e.target.value)} aria-invalid={invalidIssues||undefined}/></label>
   {invalidIssues?<p className="field-error">Write issues as “Series #1–6”, separated by commas.</p>:<p className="small-label">{value.unlinked?'Contents unlinked. Type issues here to link them again.':value.source==='description'?'From the publisher’s description. Correct or clear it if it’s wrong.':value.issues?.length?'Entered by you.':'Add the issues this edition contains to track them across editions.'}</p>}
   <label>Creators<input placeholder="Ed Brubaker (Writer), Pablo Raimondi (Artist), Alex Ross (Cover)" value={people} onChange={e=>setPeople(e.target.value)} onBlur={e=>commitPeople(e.target.value)} aria-invalid={invalidPeople||undefined}/></label>
   {invalidPeople&&<p className="field-error">Give each creator a role in brackets, like “Alex Ross (Cover)”.</p>}
  </>}
 </fieldset>;
}
