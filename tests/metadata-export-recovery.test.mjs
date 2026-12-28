import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Exercise the editor's exact export orchestration using an already encoded
// result and a controlled metadata stage. The independent structural tests
// exercise the real metadata parser, not this stage double.
const app=readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
const source=app.slice(app.indexOf('function outputMime('),app.indexOf('async function doExport('));
assert.ok(source.includes('async function makeOutput(')&&source.includes('function offerRecovery('));
function harness(maybeStrip,controller=new AbortController()){
 const button={hidden:true},downloads=[],messages=[];
 const funcs=new Function('prepare','maybeStrip','defaultVideoQuality','deepActive','$','aborter','download','nameFor','status',source+';return {makeOutput,outputKey,cachedOutput,offerRecovery};');
 const a=funcs(async()=>{},maybeStrip,'balanced',()=>false,id=>{assert.equal(id,'recoverExport');return button;},controller,(blob,name)=>downloads.push({blob,name}),()=> 'sample-clearlayer.mp4',(...args)=>messages.push(args));
 return {...a,button,downloads,messages};
}
const video=()=>({kind:'video',preset:'auto',method:'overlay',settings:{gain:1},stripMeta:true,videoQuality:'balanced'});
test('editor large-output cleanup uses the same adaptive video cap and signal; images stay at defaults',()=>{
 const helper=app.slice(app.indexOf('async function maybeStrip('),app.indexOf('function showProgress('));
 assert.match(helper,/videoMaxBytes:videoLimits\(\)\.outputBytes,signal/);
 assert.match(helper,/item\.kind==='video'&&mime==='video\/mp4'/);
 assert.match(helper,/cleanMetadata\(new File\(\[blob\],nameFor\(item,mime\),\{type:mime\}\),options\)/);
});
test('partial-cleanup error recovers exact completed MP4, and retry/toggling cleanup avoids re-encoding',async()=>{
 const original=new Blob(['original encoded packets and metadata'],{type:'video/mp4'}),cleaned=new Blob(['cleaned'],{type:'video/mp4'}),signal=new AbortController().signal;
 let fail=true,attempts=0;
 const h=harness(async(item,blob,mime,s)=>{assert.equal(blob,original);assert.equal(s,signal);attempts++;if(fail)throw new Error('partially planned metadata edit refused');return cleaned;});
 const i=video();i.cachedOutput={key:h.outputKey(i,false),blob:original};
 let error;
 try{await h.makeOutput(i,'video/mp4',signal,()=>{});assert.fail('must not report success');}catch(e){error=e;}
 assert.equal(error.encodedBlob,original);assert.match(error.message,/completed MP4 is still available/);
 assert.equal(h.cachedOutput(i),null); // clean result must not be fabricated
 h.offerRecovery(error,i,'video/mp4');
 assert.equal(h.button.hidden,false);h.button.onclick();
 assert.deepEqual(h.downloads,[{blob:original,name:'sample-clearlayer-metadata-unchanged.mp4'}]);
 assert.match(h.messages[0][0],/without metadata cleanup/);
 i.stripMeta=false;
 assert.equal(await h.makeOutput(i,'video/mp4',signal,()=>{}),original);
 i.stripMeta=true;fail=false;
 const phases=[];
 assert.equal(await h.makeOutput(i,'video/mp4',signal,(_p,phase)=>phases.push(phase)),cleaned);
 assert.ok(phases.includes('Using completed video'));assert.equal(h.cachedOutput(i),cleaned);assert.equal(attempts,2);
});
test('cancelling during metadata cleanup retains encoded output without implicit download or clean-success claim',async()=>{
 const c=new AbortController(),original=new Blob(['finished encoded video'],{type:'video/mp4'}),i=video();
 const h=harness(async()=>{c.abort();throw new DOMException('Stopped','AbortError')},c);
 i.cachedOutput={key:h.outputKey(i,false),blob:original};
 let error;
 try{await h.makeOutput(i,'video/mp4',c.signal,()=>{});assert.fail('must not complete');}catch(e){error=e;}
 assert.equal(error.name,'AbortError');assert.equal(error.encodedVideoRetained,true);assert.equal(h.cachedOutput(i),null);
 h.offerRecovery(error,i,'video/mp4');assert.equal(h.button.hidden,true);assert.equal(h.downloads.length,0);
 i.stripMeta=false;
 // A fresh user-initiated export can reuse the original without encoding.
 assert.equal(await h.makeOutput(i,'video/mp4',new AbortController().signal,()=>{}),original);
});
