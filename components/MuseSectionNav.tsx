import {Fragment} from "react";
import Link from "next/link";
import {NavMark,navInk} from "./design/NavMark";
import "./MuseSectionNav.css";

/** A page's sections as icon pills. `ns` picks each tab's glyph; it defaults to the first word of the label ("Planner views"). */
type Item={id:string;label:string;href:string;group?:string};
export function MuseSectionNav({label,items,current,ns}:{label:string;items:Item[];current:string;ns?:string}) {
  const space=(ns??label.split(" ")[0]).toLowerCase();
  const link=(item:Item)=><Link key={item.id} className="muse-button muse-edge" href={item.href} scroll={false} style={navInk(space,item.id)} aria-current={current===item.id?"page":undefined}><NavMark ns={space} id={item.id}/><span>{item.label}</span></Link>;
  // Tabs that name a group sit under its small heading (Envision: My Vision, My Growth).
  const groups=[...new Set(items.map((i)=>i.group).filter((g):g is string=>!!g))];
  // One flat grid (headings on the first row, tabs on the second), so the tabs keep every shared tab style.
  if(groups.length>1)return <nav className="muse-section-nav" data-grouped aria-label={label}>{groups.map((g,k)=>{const mine=items.filter((i)=>i.group===g);return <Fragment key={g}>{k>0&&<i aria-hidden="true"/>}<span className="muse-section-nav-label" style={{gridColumnEnd:`span ${mine.length}`}}>{g}</span>{mine.map(link)}</Fragment>;})}</nav>;
  return <nav className="muse-section-nav" aria-label={label}>{items.map(link)}</nav>;
}
