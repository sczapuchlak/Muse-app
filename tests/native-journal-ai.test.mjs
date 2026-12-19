import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
function client({sample=false,request,token='sample-test-token'}={}){
 const output=ts.transpileModule(readFileSync(new URL('../native/src/features/journal/ai.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,mod={exports:{}};
 const imports={'@native/data/previewMode':{PREVIEW:sample},'expo/fetch':{fetch:request},'@native/lib/supabase':{webAuthHeaders:async(json)=>token?{Authorization:`Bearer ${token}`,...(json?{'Content-Type':'application/json'}:{})}:null,webOrigin:'https://sample.invalid'}};
 new Function('require','module','exports',output)(id=>{assert.ok(id in imports,id);return imports[id];},mod,mod.exports);return mod.exports;
}
test('sample AI status stays local; failed account settings never silently mean replies disabled',async()=>{
 let calls=0;assert.equal((await client({sample:true,request:async()=>{calls++;}}).aiStatus()).enabled,false);assert.equal(calls,0);
 const unauthorized=await client({request:async()=>({ok:false,status:401})}).aiStatus();assert.match(unauthorized.unavailable,/Sign in again/);
 const offline=await client({request:async()=>{throw Error('offline');}}).aiStatus();assert.match(offline.unavailable,/could not reach/);
 const disabled=await client({request:async()=>({ok:true,json:async()=>({enabled:false})})}).aiStatus();assert.equal(disabled.enabled,false);assert.equal(disabled.unavailable,undefined);
});
test('reply stream retains deltas and reports server errors explicitly',async()=>{
 const encoder=new TextEncoder(),deltas=[],stream=events=>new ReadableStream({start(c){for(const event of events)c.enqueue(encoder.encode(JSON.stringify(event)+'\n'));c.close();}});
 const ai=client({request:async()=>({ok:true,body:stream([{t:'delta',d:'A real '},{t:'delta',d:'reply.'},{t:'done',message:{id:'test-message',body:'A real reply.'}}])})});
 const done=await ai.aiStream({action:'reply'},d=>deltas.push(d));assert.equal(deltas.join(''),'A real reply.');assert.equal(done.message.id,'test-message');
 const denied=client({request:async()=>({ok:false,json:async()=>({code:'not-entitled',error:'AI access is not enabled.'})})});await assert.rejects(()=>denied.aiStream({},()=>{}),e=>e.code==='not-entitled'&&e.message==='AI access is not enabled.');
 const interrupted=client({request:async()=>({ok:true,body:stream([{t:'delta',d:'A partial reply'}])})});await assert.rejects(()=>interrupted.aiStream({},()=>{}),e=>e.code==='interrupted');
});
