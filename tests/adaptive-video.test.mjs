import test from 'node:test';import assert from 'node:assert/strict';
import {createBlobWriter} from '../src/blob-writer.js';
import {videoLimits,validateVideoLimits,MIB} from '../src/video-limits.js';
test('seek-aware output preserves MP4 header rewrites, out-of-order chunks',async()=>{
 const w=createBlobWriter(100),write=(position,arr)=>w.write({position,data:Uint8Array.from(arr)});
 write(4,[5,6,7,8]);write(0,[1,2,3,4]);write(2,[9,10,11]);write(7,[12,13]);
 assert.deepEqual(Array.from(new Uint8Array(await w.finish().arrayBuffer())),[1,2,9,10,11,6,7,12,13]);
});
test('output budget and missing byte ranges fail closed',()=>{
 const a=createBlobWriter(8);assert.throws(()=>a.write({position:7,data:new Uint8Array(2)}),/safety budget/);
 const b=createBlobWriter(8);b.write({position:1,data:new Uint8Array(1)});assert.throws(()=>b.finish(),/unwritten/);
});
test('device tiers guard low-memory phones and permit larger desktop files',()=>{
 assert.equal(videoLimits({deviceMemory:2,userAgent:'Android'}).mib,180);
 assert.equal(videoLimits({deviceMemory:4,userAgent:'Android'}).mib,350);
 const high=videoLimits({deviceMemory:8,userAgent:'Desktop'});
 assert.equal(high.mib,1024);assert.equal(high.seconds,600);
 assert.doesNotThrow(()=>validateVideoLimits({size:700*MIB},500,high));
 assert.throws(()=>validateVideoLimits({size:700*MIB},500,videoLimits({deviceMemory:4,userAgent:'Android'})),/safety limit/);
 assert.throws(()=>validateVideoLimits({size:1},Infinity,high),/safety limit/);
});
