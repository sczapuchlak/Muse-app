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
