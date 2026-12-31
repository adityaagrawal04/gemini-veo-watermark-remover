import test from 'node:test';
import assert from 'node:assert/strict';
import {stableVideoSource} from '../src/local-video-source.js';
test('mobile selection is read once and can be decoded again after the provider expires',async()=>{
 const bytes=new Uint8Array([1,2,3,4]);let reads=0;
 const provider={name:'video.mp4',size:4,type:'video/mp4',lastModified:123,arrayBuffer:async()=>{if(++reads>1)throw new Error('network error');return bytes.buffer;}};
 const stable=await stableVideoSource(provider,true);assert.equal(stable.name,'video.mp4');assert.equal(stable.lastModified,123);assert.equal(stable.type,'video/mp4');assert.deepEqual(new Uint8Array(await stable.arrayBuffer()),bytes);assert.deepEqual(new Uint8Array(await stable.arrayBuffer()),bytes);assert.equal(reads,1);
});
test('large files and desktop files are not copied; unavailable mobile provider gives actionable error',async()=>{
 const broken={name:'video.mp4',size:4,arrayBuffer:async()=>{throw new Error('network error')}};
 assert.equal(await stableVideoSource(broken,false),broken);
 assert.equal(await stableVideoSource(broken,true,3),broken);
 await assert.rejects(stableVideoSource(broken,true),/Save it to Downloads/);
});
