// Writing notes on the phone must give back the web editor's document with nothing lost.
import assert from 'node:assert/strict';
import test from 'node:test';
import {resolve} from 'node:path';
import {load,root} from './helpers.mjs';
const d=await load(resolve(root,'native/src/features/mindspace/document.ts'));
const t=(text,...marks)=>({type:'text',text,...(marks.length?{marks:marks.map(m=>typeof m==='string'?{type:m}:m)}:{})}),p=(...content)=>({type:'paragraph',...(content.length?{content}:{})}),doc=(...content)=>({type:'doc',content});
const li=(...c)=>({type:'listItem',content:c}),ul=(...c)=>({type:'bulletList',content:c}),ti=(checked,...c)=>({type:'taskItem',attrs:{checked},content:c});

test('typing keeps every other mark, link and line break',()=>{
 const link={type:'link',attrs:{href:'https://a.b'}},n=p(t('Hi '),t('bold','bold'),t(' and '),t('link',link),{type:'hardBreak'},t('end'));
 assert.deepEqual(d.typeInto(n,d.inlineText(n.content)),n);
 assert.deepEqual(d.typeInto(n,'Hi bolder and link\nend').content[1],t('bolder','bold'));
 assert.deepEqual(d.typeInto(n,'Hi bold and linked\nend').content.slice(3),[t('link',link),t('ed'),{type:'hardBreak'},t('end')],'a link does not grow past its end');
 assert.deepEqual(d.typeInto(n,'Hi bold and liink\nend').content[3],t('liink',link),'but typing inside it stays linked');
 assert.deepEqual(d.typeInto(n,''),{type:'paragraph'});
});
test('changing one emoji for another never splits it',()=>{
 for(const [a,b] of [['😀','😁'],['x😀y','x😁y'],['😀😀','😀'],['a👩‍🚀','a👩‍🎨']]){const out=d.typeInto(p(t(a,'bold')),b);assert.equal(d.inlineText(out.content),b);for(const n of out.content)assert.ok(n.text.isWellFormed(),`${a} to ${b}`);}
});
test('colour and highlight go on just the chosen words, and come off cleanly',()=>{
 const n=p(t('one two three')),on=d.markRange(n,4,7,'museTone',{tone:'2'});
 assert.deepEqual(on.content,[t('one '),t('two',{type:'museTone',attrs:{tone:'2'}}),t(' three')]);
 assert.ok(d.rangeHas(on,4,7,'museTone'));assert.ok(!d.rangeHas(on,3,7,'museTone'));
 assert.deepEqual(d.markRange(on,0,13,'museTone',null),n);
});
test('Return makes the next line or item, and leaves a list from an empty one',()=>{
 const a=d.splitBlock(doc(p(t('ab','bold'))),[0],1);assert.deepEqual(a,{doc:doc(p(t('a','bold')),p(t('b','bold'))),path:[1]});
 const nested=ul(li(p(t('deep')))),b=d.splitBlock(doc(ul(li(p(t('one')),nested))),[0,0,0],3);
 assert.deepEqual(b,{doc:doc(ul(li(p(t('one'))),li(p(),nested))),path:[0,1,0]});
 const c=d.splitBlock(doc({type:'taskList',content:[ti(true,p(t('x')))]}),[0,0,0],1);assert.equal(c.doc.content[0].content[1].attrs.checked,false);
 const e=d.splitBlock(doc(ul(li(p(t('1'))),li(p()),li(p(t('3'))))),[0,1,0],0);assert.deepEqual(e,{doc:doc(ul(li(p(t('1')))),p(),ul(li(p(t('3'))))),path:[1]});
 const h={type:'heading',attrs:{level:1},content:[t('Title')]};assert.deepEqual(d.splitBlock(doc(h),[0],5).doc,doc(h,p()));
});
test('Delete on an empty line removes it and goes up',()=>{
 assert.deepEqual(d.removeEmpty(doc(p(t('a')),p()),[1]),{doc:doc(p(t('a'))),path:[0]});
 assert.equal(d.removeEmpty(doc(p()),[0]),null);assert.equal(d.removeEmpty(doc(p(t('a')),p(t('b'))),[1]),null);
 assert.deepEqual(d.removeEmpty(doc(ul(li(p()))),[0,0,0]).doc,doc(p()));
});
test('block buttons switch on and back off without losing words',()=>{
 const start=doc(p(t('a','bold')),p(t('b')));
 for(const type of ['heading','bulletList','orderedList','taskList','blockquote']){const on=d.setBlock(start,[0],type,2);assert.equal(on.doc.content[0].type,type);assert.deepEqual(d.nodeAt(on.doc,on.path).content,[t('a','bold')]);const off=d.setBlock(on.doc,on.path,type,2);assert.deepEqual(off,{doc:start,path:[0]},type);}
 const list=doc(ul(li(p(t('1'))),li(p(t('2'))))),task=d.setBlock(list,[0,1,0],'taskList');assert.deepEqual(task.doc.content[0],{type:'taskList',content:[ti(false,p(t('1'))),ti(false,p(t('2')))]});
 assert.deepEqual(d.setBlock(list,[0,0,0],'heading',1).doc.content.map(n=>n.type),['heading','bulletList']);
 const inn=d.indentItem(list,[0,1,0]);assert.deepEqual(inn,{doc:doc(ul(li(p(t('1')),ul(li(p(t('2'))))))),path:[0,0,1,0,0]});assert.equal(d.indentItem(list,[0,0,0]),null);
});
test('table options match the web, and merged tables keep their shape',()=>{
 const table=d.newTable(),types=x=>x.content.map(r=>r.content.map(c=>c.type==='tableHeader'?'H':'c').join('')).join('/');
 assert.equal(types(table),'HHH/ccc/ccc');assert.equal(types(d.changeTable(table,0,0,'row')),'HHH/ccc/ccc/ccc');assert.equal(types(d.changeTable(table,1,2,'column')),'HHHH/cccc/cccc');
 assert.equal(types(d.changeTable(table,0,0,'dropRow')),'ccc/ccc');assert.equal(types(d.changeTable(table,0,0,'dropColumn')),'HH/cc/cc');assert.equal(types(d.changeTable(table,2,0,'header')),'ccc/ccc/ccc');assert.equal(d.changeTable(table,0,0,'delete'),null);
 assert.equal(d.changeTable(d.newTable(1,1),0,0,'dropRow'),null);
 const merged=structuredClone(table);merged.content[1].content.splice(0,2,{...merged.content[1].content[0],attrs:{colspan:2,rowspan:1,colwidth:null}});
 for(const a of ['row','column','dropRow','dropColumn','header'])assert.equal(d.changeTable(merged,1,0,a),merged);
});
test('the web editor itself accepts what the phone makes',async()=>{
 const {getSchema}=await import('@tiptap/core'),{default:Kit}=await import('@tiptap/starter-kit'),{TaskItem,TaskList}=await import('@tiptap/extension-list'),{Table,TableCell,TableHeader,TableRow}=await import('@tiptap/extension-table');
 const schema=getSchema([Kit,TaskList,TaskItem.configure({nested:true}),Table,TableRow,TableHeader,TableCell]),ok=x=>schema.nodeFromJSON(x).check();
 let s={doc:doc(p(t('one','bold')),p(t('two'))),path:[0]};
 for(const a of ['bulletList','taskList','heading','codeBlock','codeBlock','blockquote','orderedList','blockquote']){s=d.setBlock(s.doc,s.path,a,1);ok(s.doc);s=d.splitBlock(s.doc,s.path,1);ok(s.doc);const inn=d.indentItem(s.doc,s.path);if(inn){s=inn;ok(s.doc);}const up=d.removeEmpty(s.doc,s.path);if(up){s=up;ok(s.doc);}}
 for(const a of ['row','column','dropRow','dropColumn','header'])ok(doc(d.changeTable(d.newTable(),1,1,a)));
});
