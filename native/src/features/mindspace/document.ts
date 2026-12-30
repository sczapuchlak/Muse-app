import type {NoteDocument} from '@/lib/notes';
/** Replace one node without flattening any sibling marks, attributes, lists or table cells. */
export function changeNode(doc:NoteDocument,path:number[],change:(node:NoteDocument)=>NoteDocument):NoteDocument{
 if(!path.length)return change(doc);const [i,...tail]=path,child=doc.content?.[i];if(!child)return doc;
 return {...doc,content:doc.content!.map((n,index)=>index===i?changeNode(child,tail,change):n)};
}
export function markBlock(node:NoteDocument,type:string,attrs?:Record<string,unknown>):NoteDocument{
 const textNodes=(n:NoteDocument):NoteDocument[]=>n.type==='text'?[n]:(n.content??[]).flatMap(textNodes),all=textNodes(node),remove=all.length>0&&all.every(n=>n.marks?.some(m=>m.type===type));
 const walk=(n:NoteDocument):NoteDocument=>n.type==='text'?{...n,marks:remove?(n.marks??[]).filter(m=>m.type!==type):[...(n.marks??[]).filter(m=>m.type!==type),{type,...(attrs?{attrs}:{})}]}:{...n,...(n.content?{content:n.content.map(walk)}:{})};return walk(node);
}
export function textBlock(type:string,text=''):NoteDocument{
 const paragraph:NoteDocument={type:'paragraph',...(text?{content:[{type:'text',text}]}:{})};
 if(type==='taskList')return {type,content:[{type:'taskItem',attrs:{checked:false},content:[paragraph]}]};
 if(type==='bulletList'||type==='orderedList')return {type,content:[{type:'listItem',content:[paragraph]}]};
 if(type==='horizontalRule')return {type};return {...paragraph,type,...(type==='heading'?{attrs:{level:2}}:{})};
}

// ── Writing in place ────────────────────────────────────────────────────────────────────────────────────────────
// The phone edits one paragraph at a time as plain text; everything here turns that text back into the web editor's
// (TipTap) document without dropping marks, attributes, nested lists or anything it doesn't know.
type Node=NoteDocument;type Path=number[];
const markKey=(n:Node)=>JSON.stringify([n.marks??[],Object.entries(n).filter(([k])=>!['type','text','marks'].includes(k))]);
/** A block whose content is only words and line breaks, so it can be typed in as one field. */
export const isWriting=(n?:Node)=>!!n&&['paragraph','heading','codeBlock'].includes(n.type??'')&&(n.content??[]).every(x=>x.type==='text'||x.type==='hardBreak');
export const inlineText=(nodes:Node[]=[])=>nodes.map(n=>n.type==='hardBreak'?'\n':n.text??'').join('');
export const nodeAt=(doc:Node,path:Path):Node|undefined=>path.reduce<Node|undefined>((n,i)=>n?.content?.[i],doc);
const tidy=(nodes:Node[])=>nodes.reduce<Node[]>((out,n)=>{const last=out.at(-1);if(n.type==='text'&&!n.text)return out;if(last?.type==='text'&&n.type==='text'&&markKey(last)===markKey(n))out[out.length-1]={...last,text:(last.text??'')+n.text};else out.push(n);return out;},[]);
export function sliceInline(nodes:Node[]=[],start:number,end=Infinity):Node[]{
 let at=0;const out:Node[]=[];
 for(const n of nodes){const size=n.type==='hardBreak'?1:(n.text??'').length,a=Math.max(0,start-at),b=Math.min(size,end-at);if(a<b)out.push(n.type==='hardBreak'?n:{...n,text:n.text!.slice(a,b)});at+=size;}
 return tidy(out);
}
const words=(text:string,marks:Node['marks'],code:boolean):Node[]=>code?[{type:'text',text}]:text.split('\n').flatMap((t,i)=>[...(i?[{type:'hardBreak'} as Node]:[]),...(t?[{type:'text',text:t,...(marks?.length?{marks}:{})} as Node]:[])]);
/** Where the typed text differs from what was there. */
export function textChange(before:string,after:string){
 let start=0;while(start<before.length&&start<after.length&&before[start]===after[start])start++;
 if(start&&/[\uD800-\uDBFF]/.test(before[start-1]))start--;
 let tail=0;while(tail<before.length-start&&tail<after.length-start&&before[before.length-1-tail]===after[after.length-1-tail])tail++;
 if(tail&&/[\uDC00-\uDFFF]/.test(before[before.length-tail]))tail--;
 return {start,end:before.length-tail,insert:after.slice(start,after.length-tail)};
}
/** New words take the look of the letter before them (never its link); the rest of the paragraph is untouched. */
export function typeInto(node:Node,after:string):Node{
 const nodes=node.content??[],{start,end,insert}=textChange(inlineText(nodes),after),near=sliceInline(nodes,start?start-1:0,start?start:1)[0];
 const inside=end>start?sliceInline(nodes,start,end)[0]:undefined,marks=(inside?.type==='text'?inside:near)?.marks,linkGoesOn=(sliceInline(nodes,end,end+1)[0]?.marks??[]).some(m=>m.type==='link');
 const content=tidy([...sliceInline(nodes,0,start),...words(insert,(marks??[]).filter(m=>m.type!=='link'||inside||linkGoesOn),node.type==='codeBlock'),...sliceInline(nodes,end)]);
 const {content:_,...rest}=node;return {...rest,...(content.length?{content}:{})};
}
export const rangeHas=(node:Node|undefined,start:number,end:number,type:string)=>{const part=sliceInline(node?.content,start,end).filter(n=>n.type==='text');return part.length>0&&part.every(n=>n.marks?.some(m=>m.type===type));};
/** Put a mark on part of a paragraph, or take it off (attrs null). Code blocks hold no marks. */
export function markRange(node:Node,start:number,end:number,type:string,attrs:Record<string,unknown>|null|undefined):Node{
 if(node.type==='codeBlock'||start>=end)return node;const nodes=node.content??[];
 const part=sliceInline(nodes,start,end).map(n=>{if(n.type!=='text')return n;const marks=(n.marks??[]).filter(m=>m.type!==type);if(attrs!==null)marks.push({type,...(attrs?{attrs}:{})});const {marks:_,...rest}=n;return {...rest,...(marks.length?{marks}:{})};});
 return {...node,content:tidy([...sliceInline(nodes,0,start),...part,...sliceInline(nodes,end)])};
}
const splice=(doc:Node,parent:Path,at:number,remove:number,...add:Node[])=>changeNode(doc,parent,n=>({...n,content:[...(n.content??[]).slice(0,at),...add,...(n.content??[]).slice(at+remove)]}));
const isItem=(n?:Node)=>n?.type==='listItem'||n?.type==='taskItem',isList=(n?:Node)=>['bulletList','orderedList','taskList'].includes(n?.type??'');
/** The deepest writing blocks in reading order, for moving the cursor. */
export function writingPaths(doc:Node,path:Path=[]):Path[]{return isWriting(doc)?[path]:(doc.content??[]).flatMap((n,i)=>writingPaths(n,[...path,i]));}
type Moved={doc:Node;path:Path};
/** Take one item out of its list, leaving the items before and after it as lists of their own. */
function lift(doc:Node,path:Path):Moved{
 const item=path.slice(0,-1),at=item.at(-1)!,listPath=item.slice(0,-1),list=nodeAt(doc,listPath)!,kids=list.content??[],spot=listPath.at(-1)!;
 const before=kids.slice(0,at),after=kids.slice(at+1);
 const next=splice(doc,listPath.slice(0,-1),spot,1,...(before.length?[{...list,content:before}]:[]),...(kids[at].content??[]),...(after.length?[{...list,content:after,...(list.type==='orderedList'?{attrs:{...list.attrs,start:Number(list.attrs?.start??1)+at+1}}:{})}]:[]));
 return {doc:next,path:[...listPath.slice(0,-1),spot+(before.length?1:0)+path.at(-1)!]};
}
/** Return: a new paragraph, or the next list item. Return on an empty item leaves the list. */
export function splitBlock(doc:Node,path:Path,offset:number):Moved{
 const node=nodeAt(doc,path)!,parentPath=path.slice(0,-1),at=path.at(-1)!,parent=nodeAt(doc,parentPath)!,content=node.content??[],blank=!inlineText(content);
 const {content:_,...shell}=node,head=sliceInline(content,0,offset),tail=sliceInline(content,offset);
 const first={...shell,...(head.length?{content:head}:{})},rest={...(node.type==='heading'&&tail.length?shell:{type:'paragraph'}),...(tail.length?{content:tail}:{})};
 if(isItem(parent)&&at===0){
  if(blank&&(parent.content?.length??0)===1)return lift(doc,path);
  const listPath=parentPath.slice(0,-1),i=parentPath.at(-1)!,item={...parent,content:[first]},next={...parent,...(parent.type==='taskItem'?{attrs:{...parent.attrs,checked:false}}:{}),content:[rest,...parent.content!.slice(1)]};
  return {doc:splice(doc,listPath,i,1,item,next),path:[...listPath,i+1,0]};
 }
 if(blank&&parent.type==='blockquote'&&at===(parent.content?.length??0)-1&&at>0){
  const up=parentPath.slice(0,-1),i=parentPath.at(-1)!;return {doc:splice(splice(doc,parentPath,at,1),up,i+1,0,node),path:[...up,i+1]};
 }
 return {doc:splice(doc,parentPath,at,1,first,rest),path:[...parentPath,at+1]};
}
/** Delete in an empty paragraph: leave the list, or remove the line and go to the one above. */
export function removeEmpty(doc:Node,path:Path):Moved|null{
 const node=nodeAt(doc,path),parentPath=path.slice(0,-1),parent=nodeAt(doc,parentPath);
 if(!node||!parent||inlineText(node.content))return null;
 if(node.type!=='paragraph')return {doc:changeNode(doc,path,()=>({type:'paragraph'})),path};
 if(isItem(parent)&&path.at(-1)===0)return parent.content?.length===1?lift(doc,path):null;
 if((parent.content?.length??0)<2)return parent.type==='blockquote'?{doc:changeNode(doc,parentPath,()=>node),path:parentPath}:null;
 const all=writingPaths(doc),i=all.findIndex(p=>p.join()===path.join()),next=splice(doc,parentPath,path.at(-1)!,1),left=writingPaths(next);
 return left.length?{doc:next,path:left[Math.max(0,i-1)]}:null;
}
/** The toolbar's block buttons, each a toggle like the web's: H1–H3, the three lists, quote. */
export function setBlock(doc:Node,path:Path,type:'heading'|'bulletList'|'orderedList'|'taskList'|'blockquote'|'codeBlock',level=2):Moved{
 const node=nodeAt(doc,path);if(!node||!path.length)return {doc,path};
 const parentPath=path.slice(0,-1),parent=nodeAt(doc,parentPath)!;
 if(type==='blockquote'){
  if(parent.type==='blockquote'){const up=parentPath.slice(0,-1),i=parentPath.at(-1)!;return {doc:splice(doc,up,i,1,...parent.content!),path:[...up,i+path.at(-1)!]};}
  const top=path.slice(0,1);if(nodeAt(doc,top)?.type==='table')return {doc,path};return {doc:changeNode(doc,top,n=>({type:'blockquote',content:[n]})),path:[top[0],0,...path.slice(1)]};
 }
 if(type==='heading'||type==='codeBlock'){
  let d=doc,p=path;while(isItem(nodeAt(d,p.slice(0,-1))))({doc:d,path:p}=lift(d,p));
  const same=node.type===type&&(type!=='heading'||node.attrs?.level===level);
  const text=inlineText(node.content);
  return {doc:changeNode(d,p,n=>{const {attrs:_,content,...rest}=n;return same?{...rest,type:'paragraph',...(content?{content:type==='codeBlock'?words(text,[],false):content}:{})}:type==='codeBlock'?{type,...(text?{content:[{type:'text',text}]}:{})}:{...rest,type,attrs:{level},...(content?{content}:{})};}),path:p};
 }
 if(isItem(parent)&&path.at(-1)===0){
  const listPath=parentPath.slice(0,-1),list=nodeAt(doc,listPath)!;if(list.type===type)return lift(doc,path);
  return {doc:changeNode(doc,listPath,n=>({type,content:(n.content??[]).map(x=>({type:type==='taskList'?'taskItem':'listItem',...(type==='taskList'?{attrs:{checked:false}}:{}),content:x.content}))})),path};
 }
 const paragraph:Node={type:'paragraph',...(node.content?{content:node.content}:{})};
 return {doc:changeNode(doc,path,()=>({type,content:[{type:type==='taskList'?'taskItem':'listItem',...(type==='taskList'?{attrs:{checked:false}}:{}),content:[paragraph]}]})),path:[...path,0,0]};
}
/** Which blocks the cursor sits in, for lit toolbar buttons. */
export const blockTypes=(doc:Node,path:Path)=>path.map((_,i)=>nodeAt(doc,path.slice(0,i+1))).flatMap(n=>n?[n.type==='heading'?`h${n.attrs?.level??2}`:n.type??'']:[]);
/** The closest list item can go one step in (under the item above) or out. */
export function indentItem(doc:Node,path:Path):Moved|null{
 const itemPath=path.slice(0,-1),i=itemPath.at(-1)!,listPath=itemPath.slice(0,-1),item=nodeAt(doc,itemPath),list=nodeAt(doc,listPath);
 if(!isItem(item)||!isList(list)||!i)return null;const above=list!.content![i-1],kids=above.content??[],last=kids.at(-1),joins=last?.type===list!.type;
 const nested=joins?{...last!,content:[...last!.content!,item!]}:{type:list!.type,content:[item!]};
 return {doc:changeNode(doc,listPath,n=>({...n,content:n.content!.flatMap((x,k)=>k===i-1?[{...above,content:[...(joins?kids.slice(0,-1):kids),nested]}]:k===i?[]:[x])})),path:[...listPath,i-1,joins?kids.length-1:kids.length,joins?last!.content!.length:0,path.at(-1)!]};
}

// ── Tables ──────────────────────────────────────────────────────────────────────────────────────────────────────
const cell=(header:boolean):Node=>({type:header?'tableHeader':'tableCell',attrs:{colspan:1,rowspan:1,colwidth:null},content:[{type:'paragraph'}]});
export const newTable=(rows=3,cols=3):Node=>({type:'table',content:Array.from({length:rows},(_,r)=>({type:'tableRow',content:Array.from({length:cols},()=>cell(r===0))}))});
/** Merged cells can be written in, but rows and columns can't be counted safely, so their shape stays the web's job. */
export const isEvenTable=(t:Node)=>{const rows=t.content??[],n=rows[0]?.content?.length??0;return n>0&&rows.every(r=>r.content?.length===n&&r.content.every(c=>(c.attrs?.colspan??1)===1&&(c.attrs?.rowspan??1)===1));};
export type TableAction='row'|'column'|'dropRow'|'dropColumn'|'header'|'delete';
/** Same six choices as the web's Table options. Null means the table itself goes. */
export function changeTable(t:Node,row:number,col:number,action:TableAction):Node|null{
 const rows=t.content??[];if(action==='delete')return null;if(!isEvenTable(t))return t;
 if(action==='row'){const like=rows[row].content!,next={type:'tableRow',content:like.map((c,i)=>cell(c.type==='tableHeader'&&i===0&&rows.length>1&&rows.every(r=>r.content![0].type==='tableHeader')))};return {...t,content:[...rows.slice(0,row+1),next,...rows.slice(row+1)]};}
 if(action==='column')return {...t,content:rows.map(r=>({...r,content:[...r.content!.slice(0,col+1),cell(r.content!.every(c=>c.type==='tableHeader')),...r.content!.slice(col+1)]}))};
 if(action==='dropRow')return rows.length<2?null:{...t,content:rows.filter((_,i)=>i!==row)};
 if(action==='dropColumn')return rows[0].content!.length<2?null:{...t,content:rows.map(r=>({...r,content:r.content!.filter((_,i)=>i!==col)}))};
 const on=rows[0].content!.every(c=>c.type==='tableHeader');return {...t,content:rows.map((r,i)=>i?r:{...r,content:r.content!.map(c=>({...c,type:on?'tableCell':'tableHeader'}))})};
}
