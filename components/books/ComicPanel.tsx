"use client";
import {MuseIcon} from '@/components/MuseIcon';
import {comicRoleLabel,type ComicPanel} from '@/lib/books/comics';
import './ComicPanel.css';

const typeTitle={issue:'Single issue',collected:'Collected edition',omnibus:'Omnibus'} as const;

/**
 * Book page: what a comic edition contains and how much of that story has been read (Dec 2026).
 * Issues read through any edition count once; nothing here adds pages, time or streak days.
 */
export function ComicPanelSection({panel,publisherCollection,onOpen,onEdit}:{panel:ComicPanel;publisherCollection?:string|null;onOpen:(id:string,title:string)=>void;onEdit:()=>void}){
 const collection=panel.type!=='issue',good=panel.editionFinished||panel.allRead;
 const heading=collection?panel.total?`Contains ${panel.total} comic ${panel.total===1?'issue':'issues'}`:'Contents not linked yet':panel.runsText||'Single issue';
 const via=!collection?panel.runs[0]?.tiles[0]?.via??[]:[];
 return <section className="muse-book-comic" aria-labelledby="book-comic-heading">
  <header><span className="small-label">{typeTitle[panel.type]}</span>{panel.status&&(good||!collection||!panel.total)&&<span className="muse-book-chip" data-tone={good?'done':'accent'}>{good&&<MuseIcon name="check" size={12}/>}{panel.status}</span>}</header>
  <h2 id="book-comic-heading" className="muse-book-page-section-title">{heading}</h2>
  {collection&&panel.runsText&&<p className="muse-book-comic-runs">{panel.runsText}</p>}
  {collection&&panel.total>0&&<>
   <div className="muse-book-series-meter" role="meter" aria-label="Issues read" aria-valuemin={0} aria-valuemax={panel.total} aria-valuenow={panel.read}><span style={{width:`${Math.round(panel.read/panel.total*100)}%`}}/></div>
   <p className="muse-book-comic-count"><strong className="type-numeric">{panel.read}</strong> of {panel.total} issues read{panel.editionFinished&&!panel.allRead?' · this edition is finished':''}{panel.allRead&&!panel.editionFinished?' · through other editions':''}</p>
  </>}
  {panel.runs.map(run=><div key={`${run.series}${run.label??''}${run.from}`} className="muse-book-comic-run">
   {collection&&<p className="muse-book-comic-series">Original series: <strong>{run.series}{run.label?` ${run.label}`:''}</strong> · read in order</p>}
   <ol className="muse-book-comic-issues">{run.tiles.map(tile=><li key={tile.key} data-read={tile.read||undefined} aria-label={`Issue ${tile.label}${tile.read?', read':''}`}>{tile.read&&<MuseIcon name="check" size={11}/>}{tile.label}</li>)}</ol>
  </div>)}
  {panel.truncated&&<p className="small-label">Showing the first 60 issues.</p>}
  {via.length>0&&<p className="muse-book-comic-count">Read through <strong>{via.map(v=>v.title).join(', ')}</strong></p>}
  {panel.related.length>0&&<div className="muse-book-comic-group"><span className="small-label">Also in your library</span><ul>{panel.related.map(r=><li key={r.id}><button type="button" className="text-button" onClick={()=>onOpen(r.id,r.title)}>{r.title}</button> <span>{typeTitle[r.type]}</span></li>)}</ul></div>}
  {panel.contributors.length>0&&<div className="muse-book-comic-group"><span className="small-label">Creators</span><ul>{panel.contributors.map(p=><li key={`${p.name}${p.role}`}><strong>{p.name}</strong> · {comicRoleLabel[p.role]}</li>)}</ul></div>}
  {publisherCollection&&<div className="muse-book-comic-group"><span className="small-label">Other publication relationships</span><p><strong>{publisherCollection}</strong> · Publisher collection · No required reading order</p></div>}
  <button type="button" className="text-button" onClick={onEdit}>{panel.unlinked||!panel.total?'Add or correct contents':'Correct contents or creators'}</button>
 </section>;
}
