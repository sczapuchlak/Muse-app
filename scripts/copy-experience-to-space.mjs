// One-time copy: an Inner Compass experience becomes the first page of a new space (Dec 30: Stephanie has one
// experience, The Coven, so this is a script rather than a button). The experience, its modules and its photo files
// are only read; photos are copied into the space's own folder. Nothing is written without --apply, and it refuses to
// run twice (a space with the same name already holding a page with the experience's title).
//
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/copy-experience-to-space.mjs \
//     --project-ref <ref> --user <auth user id> --experience <inner_experiences id> --title "The Coven" [--apply]
// Run from a folder linked to that project (`supabase db query --linked` writes the rows).
import {createClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {writeFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {load} from '../tests/helpers.mjs';

const arg=(name)=>{const i=process.argv.indexOf(`--${name}`);return i>0?process.argv[i+1]:undefined;};
const ref=arg('project-ref'),user=arg('user'),experience=arg('experience'),title=arg('title')??'The Coven',apply=process.argv.includes('--apply');
const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!ref||!user||!experience||!url||!key){console.error('Needs --project-ref, --user, --experience, SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');process.exit(2);}
const XP=load('lib/lists/fromExperience'),LIB=load('lib/inner-compass/library'),BUCKET='constellation-images';
const db=createClient(url,key,{auth:{persistSession:false}});
const must=(r,what)=>{if(r.error)throw new Error(`${what}: ${r.error.message}`);return r.data;};

const e=must(await db.from('inner_experiences').select('*').eq('id',experience).eq('user_id',user).single(),'read experience');
const mods=must(await db.from('inner_modules').select('*').eq('experience_id',experience).order('position'),'read modules');
const exp={id:e.id,title:e.title,happenedOn:e.happened_on,description:e.description,location:e.location,people:e.people,theme:e.theme,tags:e.tags??[],photos:Array.isArray(e.photos)?e.photos:[],cover:e.cover??null};
const modsIn=mods.map((x)=>({id:x.id,type:x.type,title:x.title,position:x.position,width:x.width,content:x.content??{}}));

// Once only.
const same=must(await db.from('lists').select('id').eq('user_id',user).eq('title',title.trim()),'check existing');
if(same.length){const pages=must(await db.from('space_pages').select('id').in('list_id',same.map((x)=>x.id)).eq('title',exp.title),'check pages');
  if(pages.length){console.log(`Already copied: “${title}” has a page called “${exp.title}”. Nothing done.`);process.exit(0);}}
const {count}=await db.from('lists').select('id',{count:'exact',head:true}).eq('user_id',user);

const rows=XP.experienceSpaceRows(exp,modsIn,{userId:user,title,description:null,position:count??0,uuid:randomUUID,material:(k,n)=>LIB.material(k)??LIB.materialByName(n)});
const words=XP.experienceWords(exp,modsIn).filter((w)=>!/\.(jpe?g|png|heic|webp|gif)$/i.test(w));
console.log(`${apply?'Copying':'Dry run'}: “${exp.title}” → space “${rows.list.title}”: ${rows.sections.length} sections, ${rows.blocks.length} blocks, ${rows.copies.length} photos, ${words.length} pieces of writing.`);
if(!apply){console.log('Add --apply to write it.');process.exit(0);}

const made=[];
try{
  for(const c of rows.copies)for(const [from,to] of [[c.from.path,c.to.path],[c.from.thumbnailPath,c.to.thumbnailPath]]){if(!from)continue;must(await db.storage.from(BUCKET).copy(from,to),`copy ${from}`);made.push(to);}
  // The rows go in as one transaction through the database's own SQL access (the service key may not run the lists
  // table's check functions). All or nothing.
  const tag=`m${randomUUID().replace(/-/g,'')}`;
  const put=(table,list)=>{if(!list.length)return '';const cols=Object.keys(list[0]).join(', ');
    return `insert into public.${table} (${cols}) select ${cols} from jsonb_populate_recordset(null::public.${table}, $${tag}$${JSON.stringify(list)}$${tag}$::jsonb);`;};
  const sql=['begin;',put('lists',[rows.list]),put('space_pages',[rows.page]),put('list_sections',rows.sections),put('list_blocks',rows.blocks),'commit;'].join('\n');
  const file=join(mkdtempSync(join(tmpdir(),'muse-copy-')),'copy.sql');writeFileSync(file,sql);
  const run=spawnSync(process.env.SUPABASE_CLI??'supabase',['db','query','--linked','--project-ref',ref,'-f',file],{encoding:'utf8'});
  if(run.status!==0)throw new Error(`write rows: ${(run.stderr||run.stdout||'').trim().slice(0,400)}`);
}catch(err){if(made.length)await db.storage.from(BUCKET).remove(made);console.error(`Nothing kept: ${err.message}`);process.exit(1);}

// Check: every piece of writing is in the space; the original is untouched.
const saved=JSON.stringify(must(await db.from('list_blocks').select('data').eq('list_id',rows.list.id),'read back'))+JSON.stringify(rows.sections)+JSON.stringify(rows.page);
const missing=words.filter((w)=>!saved.includes(JSON.stringify(w).slice(1,-1)));
const again=must(await db.from('inner_experiences').select('updated_at').eq('id',experience).single(),'re-read');
console.log(`Done: space ${rows.list.id}. ${missing.length?`MISSING ${missing.length} pieces: ${missing.slice(0,3).join(' | ')}`:'Every piece of writing is there.'} Original last changed ${again.updated_at} (${again.updated_at===e.updated_at?'unchanged':'CHANGED'}).`);
