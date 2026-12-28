import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mediaLimits,metadataFileLimit,metadataLimitText} from '../src/media-limits.js';
import {videoLimits,MIB} from '../src/video-limits.js';
import {cleanMetadata,inspectMetadata} from '../src/metadata.js';
const mob4={deviceMemory:4,userAgent:'Android Mobile'},desk8={deviceMemory:8,userAgent:'Desktop'};
test('cap scales with device and media type, not a universal 250 MB threshold',()=>{
 for(const nav of [mob4,desk8]){
  const l=mediaLimits(nav);assert.ok(l.imageBytes>250*MIB);assert.ok(l.metadataImageBytes>250*MIB);assert.ok(l.metadataVideoBytes>250*MIB);assert.equal(l.metadataBatchBytes,2*l.metadataVideoBytes);
  assert.equal(metadataFileLimit({name:'sample.MOV'},l),videoLimits(nav).outputBytes);
  assert.equal(metadataFileLimit({name:'sample.png'},l),l.metadataImageBytes);
  assert.match(metadataLimitText(l),new RegExp(String(l.metadataVideoBytes/MIB)+' MB'));
 }
 assert.ok(mediaLimits({deviceMemory:2,userAgent:'Mobile'}).imageBytes<mediaLimits(mob4).imageBytes);
 assert.ok(mediaLimits({userAgent:'iPhone'}).metadataImageBytes<mediaLimits(desk8).metadataImageBytes);
});
test('standalone MP4 inspection and cleaning both honor larger format-specific budgets',async()=>{
 const header=(type,size)=>{const a=new Uint8Array(8);new DataView(a.buffer).setUint32(0,size);a.set(new TextEncoder().encode(type),4);return a};
 const data=new Blob([new Uint8Array(MIB)]);const f=new File([header('moov',16),header('udta',8),header('mdat',300*MIB+8),...Array(300).fill(data)],'large.mp4',{type:'video/mp4'});
 const l=mediaLimits(mob4),options={videoMaxBytes:l.metadataVideoBytes,imageMaxBytes:l.metadataImageBytes};
 assert.ok(f.size>250*MIB);assert.ok((await inspectMetadata(f,options)).detected.includes('udta container'));
 const result=await cleanMetadata(f,options);assert.equal(result.blob.size,f.size);assert.equal(await result.blob.slice(12,16).text(),'free');
 assert.deepEqual(await result.blob.slice(-16).arrayBuffer(),await f.slice(-16).arrayBuffer());
 await assert.rejects(inspectMetadata(f,{videoMaxBytes:180*MIB}),/device metadata-cleaning output limit/);
});
test('current public copy and real queue use same dynamic limits',()=>{
 for(const p of ['index.html','video.html','metadata.html','metadata-editor.html','about.html','batch-media-editing-guide.html','compare-local-watermark-metadata-removers.html']){
  const h=readFileSync(new URL('../'+p,import.meta.url),'utf8');assert.doesNotMatch(h,/250\s*MB|500\s*MB/);
 }
 const a=readFileSync(new URL('../src/metadata-app.js',import.meta.url),'utf8');assert.match(a,/metadataFileLimit\(f,limits\)/);assert.match(a,/inspectMetadata\(x.file,budget\)/);assert.match(a,/cleanMetadata\(file,budget\)/);
});
