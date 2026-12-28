import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {cleanMetadata,inspectMetadata,MP4_METADATA_BUDGETS} from '../src/metadata.js';
import {videoLimits,MIB} from '../src/video-limits.js';
const bytes=s=>new TextEncoder().encode(s);
const read=(blob,start=0,end=blob.size)=>Blob.prototype.slice.call(blob,start,end).arrayBuffer().then(x=>new Uint8Array(x));
function atom(type,parts=[],{extended=false,zero=false}={}){
 const body=new Blob(parts),h=new Uint8Array(extended?16:8),v=new DataView(h.buffer);
 v.setUint32(0,extended?1:zero?0:h.length+body.size);h.set(bytes(type),4);
 if(extended)v.setBigUint64(8,BigInt(h.length+body.size));
 return new Blob([h,body]);
}
function timeAtom(type,version=0){
 const stamps=version?16:8,h=new Uint8Array(4+stamps+8);h[0]=version;h.fill(123,4,4+stamps);h.fill(71,4+stamps);
 return atom(type,[h]);
}
function ordinary(extra=[],type='video/mp4',name='sample.mp4'){
 return new File([atom('ftyp',[bytes('isom0000')]),atom('moov',extra),atom('mdat',[bytes('encoded-mock-packets')])],name,{type});
}
class TrackedFile extends File {
 reads=[];
 onRead=null;
 async arrayBuffer(){throw new Error('Whole-file read is forbidden in this test');}
 slice(start,end,type){
  const part=super.slice(start,end,type),base=part.arrayBuffer.bind(part);
  part.arrayBuffer=async()=>{
   this.reads.push({start,end,length:part.size});
   assert.ok(part.size<=MP4_METADATA_BUDGETS.headerReadBytes,'Only bounded MP4 header slices may be read.');
   this.onRead?.(this.reads.length);
   return base();
  };
  return part;
 }
}
async function hashRange(blob,start,end){
 const h=createHash('sha256');
 for(let p=start;p<end;p+=MIB)h.update(await read(blob,p,Math.min(end,p+MIB)));
 return h.digest('hex');
}
const high=videoLimits({deviceMemory:8,userAgent:'Desktop'}).outputBytes;
test('editor can clean a >250 MiB structural MP4/MOV without whole-blob reads; packet offsets and bytes unchanged',async()=>{
 const ftyp=atom('ftyp',[bytes('isom0000')]);
 const mvhd=timeAtom('mvhd');
 const meta=atom('udta',[bytes('personal metadata')],{extended:true});
 const mdhd=timeAtom('mdhd',1),trak=atom('trak',[atom('mdia',[mdhd])]);
 const moov=atom('moov',[mvhd,meta,trak]);
 const pattern=new Uint8Array(MIB);for(let i=0;i<pattern.length;i++)pattern[i]=(i*31+19)%251;
 const chunk=new Blob([pattern]),media=atom('mdat',Array(251).fill(chunk));
 const file=new TrackedFile([ftyp,moov,media],'large.mov',{type:'video/quicktime'});
 assert.ok(file.size>250*MIB&&file.size<high);
 const inspected=await inspectMetadata(file,{videoMaxBytes:high});
 assert.ok(inspected.detected.includes('udta container'));
 await assert.rejects(inspectMetadata(file,{videoMaxBytes:180*MIB}),/device metadata-cleaning output limit/);
 const {blob,removed}=await cleanMetadata(file,{videoMaxBytes:high});
 assert.equal(blob.size,file.size);assert.equal(blob.type,'video/quicktime');
 assert.deepEqual(new Set(removed),new Set(['mvhd creation/modification dates','udta container','mdhd creation/modification dates']));
 assert.ok(file.reads.length>=7&&file.reads.every(x=>x.length<=16));
 const moovAt=ftyp.size,mvhdAt=moovAt+8,metaAt=mvhdAt+mvhd.size,mdhdAt=metaAt+meta.size+16;
 assert.deepEqual(await read(blob,mvhdAt+12,mvhdAt+20),new Uint8Array(8));
 assert.deepEqual(await read(blob,mvhdAt+20,mvhdAt+28),await read(file,mvhdAt+20,mvhdAt+28));
 assert.equal(String.fromCharCode(...await read(blob,metaAt+4,metaAt+8)),'free');
 assert.deepEqual(await read(blob,metaAt+16,metaAt+meta.size),new Uint8Array(meta.size-16));
 assert.equal(String.fromCharCode(...await read(file,metaAt+4,metaAt+8)),'udta');
 assert.deepEqual(await read(blob,mdhdAt+12,mdhdAt+28),new Uint8Array(16));
 assert.deepEqual(await read(blob,mdhdAt+28,mdhdAt+36),await read(file,mdhdAt+28,mdhdAt+36));
 const dataStart=ftyp.size+moov.size;
 assert.equal(await hashRange(file,dataStart,file.size),await hashRange(blob,dataStart,blob.size),'All 251 MiB of encoded payload plus original mdat header must hash identically.');
 await assert.rejects(cleanMetadata(file,{videoMaxBytes:240*MIB}),/device metadata-cleaning output limit/);
 await assert.rejects(cleanMetadata(file,{videoMaxBytes:2*high}),/Invalid video metadata-cleaning safety budget/);
 // The unchanged image cap cannot be enlarged by the video-specific option.
 const image=new TrackedFile([media],'large.png',{type:'image/png'});
 await assert.rejects(cleanMetadata(image,{videoMaxBytes:high,imageMaxBytes:128*MIB}),/device metadata-cleaning limit/);
 assert.equal(image.reads.length,0);
});
test('large recognized metadata is zeroed, never materialized as an original-data ArrayBuffer',async()=>{
 const chunk=new Blob([new Uint8Array(MIB).fill(77)]);
 const meta=atom('udta',[chunk,chunk,bytes('tail')]),moov=atom('moov',[meta]),mdat=atom('mdat',[bytes('packets')]);
 const file=new TrackedFile([moov,mdat],'clear.mp4',{type:'video/mp4'});
 const {blob}=await cleanMetadata(file);
 assert.equal(blob.size,file.size);
 for(let p=16;p<moov.size;p+=MIB)assert.ok((await read(blob,p,Math.min(moov.size,p+MIB))).every(v=>v===0));
 assert.equal(await hashRange(blob,moov.size,blob.size),await hashRange(file,moov.size,file.size));
});
test('malformed atom lengths and recognized time records fail closed',async()=>{
 const tooShort=new Uint8Array(8);new DataView(tooShort.buffer).setUint32(0,4);tooShort.set(bytes('free'),4);
 const tooLong=tooShort.slice();new DataView(tooLong.buffer).setUint32(0,1000);
 const extendedShort=tooShort.slice();new DataView(extendedShort.buffer).setUint32(0,1);
 const unsafe=new Uint8Array(16);const d=new DataView(unsafe.buffer);d.setUint32(0,1);unsafe.set(bytes('free'),4);d.setBigUint64(8,2n**60n);
 for(const bad of [tooShort,tooLong,extendedShort,unsafe,atom('uuid'),atom('mvhd',[bytes('x')]),atom('mvhd',[new Uint8Array([5,0,0,0])]),new Uint8Array(2)]){
  const file=ordinary([atom('udta',[bytes('would-be-cleared')]),bad]);
  const input=await hashRange(file,0,file.size);
  await assert.rejects(cleanMetadata(file),/Malformed|Truncated|too large|Unexpected bytes|Unsupported/);
  assert.equal(await hashRange(file,0,file.size),input,'Planning failure must leave source intact');
 }
 const invalid=new File([atom('mdat',[bytes('packets')])],'no-movie.mp4',{type:'video/mp4'});
 await assert.rejects(cleanMetadata(invalid),/ordinary MP4/);
});
test('rejects excessive atom count, metadata records, and replacement budget without allocating a whole-file buffer',async()=>{
 const free=atom('free'),tooManyAtoms=new TrackedFile([atom('moov'),...Array(MP4_METADATA_BUDGETS.atoms).fill(free),atom('mdat')],'count.mp4',{type:'video/mp4'});
 await assert.rejects(cleanMetadata(tooManyAtoms),/atom-count safety budget/);
 const tooManyEdits=ordinary(Array(MP4_METADATA_BUDGETS.edits+1).fill(atom('udta')));
 await assert.rejects(cleanMetadata(tooManyEdits),/Too many metadata edit records/);
 const chunk=new Blob([new Uint8Array(MIB)]),large=ordinary([atom('udta',Array(MP4_METADATA_BUDGETS.replacementBytes/MIB+1).fill(chunk))]);
 await assert.rejects(cleanMetadata(large),/Metadata replacement exceeds the 64 MiB safety budget/);
});
test('cancellation during bounded header planning never returns partial cleanup',async()=>{
 const f=new TrackedFile([ordinary([timeAtom('mvhd'),atom('udta',[bytes('personal')]),atom('trak',[atom('mdia',[timeAtom('mdhd')])])])],'cancel.mp4',{type:'video/mp4'});
 const c=new AbortController(),start=await hashRange(f,0,f.size);
 f.onRead=n=>{if(n===6)c.abort()};
 await assert.rejects(cleanMetadata(f,{videoMaxBytes:high,signal:c.signal}),{name:'AbortError'});
 assert.equal(await hashRange(f,0,f.size),start);
 const done=new AbortController();done.abort();
 await assert.rejects(cleanMetadata(f,{signal:done.signal}),{name:'AbortError'});
});
test('zero-length final mdat consumes only its remaining parent and untouched clean video remains byte-identical',async()=>{
 const input=new File([atom('moov'),atom('mdat',[bytes('untouched')],{zero:true})],'clean.mp4',{type:'video/mp4'});
 const result=await cleanMetadata(input);
 assert.equal(result.blob.size,input.size);assert.deepEqual(result.removed,[]);assert.equal(await hashRange(input,0,input.size),await hashRange(result.blob,0,result.blob.size));
});
