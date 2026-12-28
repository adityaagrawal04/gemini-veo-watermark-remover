import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// Exercise the real render orchestration against deterministic codec doubles.
// A device/browser test is still needed to verify actual hardware compatibility.
const mock=String.raw`
const f=()=>globalThis.exportFixture;
export const QUALITY_HIGH=9,QUALITY_MEDIUM=5,ALL_FORMATS=[];
export class BlobSource{}
export class Input {
 async getTracks(){return [f().video,f().audio]}
 async getVideoTracks(){return [f().video]}
 async getAudioTracks(){return [f().audio]}
 async computeDuration(){return 2}
 dispose(){f().events.push('dispose')}
}
export class StreamTarget{constructor(stream){this.stream=stream}}
export class Mp4OutputFormat{constructor(config){f().format=config}getSupportedAudioCodecs(){return ['aac']}}
export class Output{constructor({target}){this.writer=target.stream.getWriter()}addVideoTrack(){}addAudioTrack(){}async start(){}async finalize(){f().events.push('finalize');if(f().fail)throw new Error('test hardware failure');await this.writer.write({data:new Uint8Array(5),position:0});await this.writer.close()}async cancel(){f().events.push('cancel');await this.writer.abort()}}
export class CanvasSource{constructor(c,config){f().config=config}async add(){f().events.push('video')}close(){f().events.push('video-close')}}
export class VideoSampleSink{async *samples(){for(let i=0;i<2;i++)yield {timestamp:i,duration:1,draw(){},close(){f().events.push('sample-close')}}}}
export class EncodedAudioPacketSource{async add(){f().events.push('audio')}close(){f().events.push('audio-close')}}
export class EncodedPacketSink{async *packets(){for(let i=0;i<2;i++)yield {timestamp:i,clone(){return this}}}}
export async function canEncodeVideo(codec,config){f().probe.push(config);return config.hardwareAcceleration==='no-preference'}
`;
const hook=registerHooks({resolve(specifier,context,next){
 if(specifier.endsWith('/vendor/mediabunny.min.mjs'))return {url:'data:text/javascript,'+encodeURIComponent(mock),shortCircuit:true};
 if(specifier==='./engine.js'&&context.parentURL?.endsWith('/src/video.js'))return {url:'data:text/javascript,export const alphaFor=async()=>new Float32Array(1),invertPixels=()=>{},presetFor=()=>({})',shortCircuit:true};
 if(specifier.startsWith('./video-match.js')&&context.parentURL?.endsWith('/src/video.js'))return {url:'data:text/javascript,export const createVideoMatcher=async()=>null,constrainFlatEdge=()=>{},videoSearchRegion=()=>({x:0,y:0,size:96})',shortCircuit:true};
 return next(specifier,context);
}});
const {renderVideo}=await import('../src/video.js');
globalThis.VideoEncoder=class{};globalThis.VideoDecoder=class{};
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({drawImage(){}})})};
const reset=()=>globalThis.exportFixture={events:[],probe:[],video:{getDisplayWidth:async()=>1080,getDisplayHeight:async()=>1920,getFirstTimestamp:async()=>0,computePacketStats:async()=>({averagePacketRate:30})},audio:{getCodec:async()=>'aac',getDecoderConfig:async()=>({codec:'mp4a.40.2'}),getFirstTimestamp:async()=>0}};
const options={width:1080,height:1920,quality:'fast'};
test('copies audio before decoding the video, uses bounded mobile bitrate and non-fast-start MP4',async()=>{
 const f=reset(),progress=[];
 const result=await renderVideo(new Blob(['x']),{size:96,gain:0},{...options,onProgress:(p,stage)=>progress.push([p,stage])});
 assert.equal(result.type,'video/mp4');
 assert.equal(f.format.fastStart,false);
 assert.deepEqual(f.events,['audio','audio','audio-close','video','sample-close','video','sample-close','video-close','finalize','dispose']);
 assert.equal(f.config.hardwareAcceleration,'no-preference');assert.equal(f.config.latencyMode,'quality');assert.equal(f.config.bitrate,4043520);
 assert.ok(progress.every(([p],i)=>!i||p>=progress[i-1][0]));assert.deepEqual(progress.at(-1),[.97,'MP4 encoded']);
});
test('late encoder failure names the phase, never reports success',async()=>{
 const f=reset();f.fail=true;const progress=[];
 await assert.rejects(renderVideo(new Blob(['x']),{size:96,gain:0},{...options,onProgress:(p,stage)=>progress.push([p,stage])}),/Finalizing MP4: test hardware failure/);
 assert.deepEqual(progress.at(-1),[.95,'Finalizing MP4']);assert.ok(f.events.includes('cancel'));
});
test('cancellation before finalization does not produce an output',async()=>{
 const f=reset(),controller=new AbortController();
 await assert.rejects(renderVideo(new Blob(['x']),{size:96,gain:0},{...options,signal:controller.signal,onProgress:(p)=>{if(p===.93)controller.abort()}}),{name:'AbortError'});
 assert.ok(!f.events.includes('finalize'));assert.ok(f.events.includes('cancel'));
});
