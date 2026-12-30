import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {resolve} from 'node:path';import {load,root} from './helpers.mjs';
const read=p=>readFileSync(resolve(root,p),'utf8');
const M=load('lib/lists/model'),A=load('lib/lists/areas');
const page=(id,parentId=null,position=0,extra={})=>({id,listId:'L',parentId,title:id,icon:null,description:null,cover:null,paint:null,position,createdAt:'2026-12-01',updatedAt:'',...extra});
// Portugal: Itinerary › Lisbon, Sintra, Porto; Flights & Hotels; Packing.
const pages=[page('itinerary',null,0),page('lisbon','itinerary',0),page('sintra','itinerary',1),page('porto','itinerary',2),page('flights',null,1),page('packing',null,2)];

test('Spaces 2.0 pages: the tree is in order, with depths, and every page appears once',()=>{
 const rows=M.pageTree(pages,'L');
 assert.deepEqual(rows.map(r=>[r.page.id,r.depth]),[['itinerary',1],['lisbon',2],['sintra',2],['porto',2],['flights',1],['packing',1]]);
 assert.deepEqual(M.pageTrail(pages,'sintra').map(p=>p.id),['itinerary']);
 assert.deepEqual([...M.pageSubtree(pages,'itinerary')].sort(),['itinerary','lisbon','porto','sintra']);
 // A broken loop in stored data never hangs the tree.
 assert.equal(M.pageTree([page('a','b'),page('b','a')],'L').length,0);
});

test('Spaces 2.0 pages: moving never goes inside itself or deeper than five levels',()=>{
 assert.equal(M.PAGE_DEPTH,5);
 assert.equal(M.canMovePage(pages,'itinerary','lisbon'),false,'not inside its own subpage');
 assert.equal(M.canMovePage(pages,'flights','itinerary'),true);
 assert.equal(M.canMovePage(pages,'lisbon',null),true,'back to the top level');
 const chain=[page('p1'),page('p2','p1'),page('p3','p2'),page('p4','p3'),page('p5','p4'),page('x')];
 assert.equal(M.pageDepth(chain,'p5'),5);
 assert.equal(M.canMovePage(chain,'x','p4'),true,'fifth level is allowed');
 assert.equal(M.canMovePage(chain,'x','p5'),false,'a sixth level is not');
 const withKid=[...chain,page('y'),page('y-kid','y')];
 assert.equal(M.canMovePage(withKid,'y','p4'),false,'its subpage would land on a sixth level');
 assert.equal(M.canMovePage(withKid,'y','p3'),true);
});

test('Spaces 2.0 pages: existing content is the main page; the top area of each page is its own area',()=>{
 // Rows written before pages have no page_id at all: they stay on the main page.
 assert.equal(M.sectionFromRow({id:'s',list_id:'L',title:'Old'}).pageId,undefined);
 assert.equal(M.pageOf(M.sectionFromRow({id:'s',list_id:'L',title:'Old'})),null);
 assert.equal(M.itemFromRow({id:'i',list_id:'L',title:'x',page_id:'lisbon'}).pageId,'lisbon');
 const blocks=[{id:'main-check',listId:'L',sectionId:null,kind:'checklist',position:0,createdAt:'1',pageId:null},{id:'lisbon-check',listId:'L',sectionId:null,kind:'checklist',position:0,createdAt:'1',pageId:'lisbon'}];
 assert.equal(A.blockOfItem({id:'i',listId:'L',sectionId:null,pageId:'lisbon',blockId:null},blocks),'lisbon-check');
 assert.equal(A.blockOfItem({id:'j',listId:'L',sectionId:null,blockId:null},blocks),'main-check');
});

test('Spaces 2.0 pages: a copied space brings its pages, with every reference re-pointed',()=>{
 const list={id:'L',title:'Portugal',isTemplate:false};
 const src={list,pages,sections:[{id:'S',listId:'L',pageId:'lisbon',title:'Food',position:0}],blocks:[{id:'B',listId:'L',pageId:'sintra',sectionId:null,kind:'note',data:{},position:0}],items:[{id:'I',listId:'L',pageId:'lisbon',sectionId:'S',blockId:null,schedule:null}]};
 let n=0;const copy=M.copyBundle(src,{title:'Portugal (copy)',isTemplate:false,today:'2026-12-29',id:()=>`n${++n}`});
 const ids=new Map(pages.map(p=>[p.id,copy.pages.find(c=>c.title===p.title).id]));
 assert.equal(copy.pages.length,6);
 assert.equal(copy.pages.find(p=>p.title==='lisbon').parentId,ids.get('itinerary'));
 assert.ok(copy.pages.every(p=>p.listId===copy.list.id&&!pages.some(o=>o.id===p.id)));
 assert.equal(copy.sections[0].pageId,ids.get('lisbon'));
 assert.equal(copy.blocks[0].pageId,ids.get('sintra'));
 assert.equal(copy.items[0].pageId,ids.get('lisbon'));
});

test('Spaces 2.0 database: additive, owner-only, five levels, and the main page needs no rewrite',()=>{
 const sql=read('supabase/migrations/20270124000100_spaces_pages_folders.sql');
 assert.doesNotMatch(sql,/\b(drop|truncate)\b|delete from|update public\.(lists|list_sections|list_blocks|list_items) set/i,'nothing existing is removed or rewritten');
 for(const t of ['space_folders','space_pages'])assert.match(sql,new RegExp(`alter table public\\.${t} enable row level security`));
 assert.match(sql,/revoke all on public\.space_folders, public\.space_pages from public, anon/);
 assert.equal((sql.match(/create policy owner_all/g)??[]).length,2);
 assert.match(sql,/if depth > 5 then raise/);
 for(const t of ['list_sections','list_blocks','list_items'])assert.match(sql,new RegExp(`alter table public\\.${t} add column page_id uuid;`),`${t}.page_id is nullable: null = the main page`);
 assert.match(sql,/folder_id\) references public\.space_folders \(user_id, id\) on delete set null/,'deleting a folder never deletes its spaces');
});

test('Spaces 2.0 app: its own destination, breadcrumbs, a page tree with a phone fold, and a menu for every drag',()=>{
 const nav=load('lib/navigation').navigation;
 assert.deepEqual(nav.filter(i=>['spaces','notes'].includes(i.id)).map(i=>[i.label,i.href]),[['Spaces','/spaces'],['Sticky Notes','/notes']]);
 const pagesSrc=read('components/lists/SpacePages.tsx');
 assert.match(pagesSrc,/aria-label="Breadcrumb"/);assert.match(pagesSrc,/role="tree"/);assert.match(pagesSrc,/muse-space-tree-fold/);
 for(const action of ['Add a subpage','Move up','Move down','Move to…','Duplicate page','Delete page…'])assert.ok(pagesSrc.includes(action),action);
 const store=read('components/lists/ListsStore.ts');
 assert.match(store,/space_pages/);assert.match(store,/Deleting a folder never deletes its spaces/);
 assert.match(read('app/api/account/export/route.ts'),/pages:spacePages\.data\?\?\[\],folders:spaceFolders\.data\?\?\[\]/,'your export includes pages and folders');
});
