// Independent WebCodecs/MediaBunny adapter. MediaBunny v1.52.3 (MPL-2.0).
import {alphaFor,invertPixels} from './engine.js';
import {createVideoMatcher,constrainFlatEdge} from './video-match.js?v=40';
const library=()=>import('../vendor/mediabunny.min.mjs');
export function videoSupported(){return typeof VideoEncoder!=='undefined'&&typeof VideoDecoder!=='undefined';}
export async function renderVideo(file,box,options={}){
 if(!videoSupported())throw new Error('Local MP4 export needs WebCodecs. Use a current Chrome or Edge browser on desktop.');
 const {Input,BlobSource,ALL_FORMATS,Output,Mp4OutputFormat,BufferTarget,CanvasSource,VideoSampleSink,EncodedAudioPacketSource,EncodedPacketSink,canEncodeVideo,QUALITY_HIGH,QUALITY_MEDIUM}=await library();
 const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});
 let output;
 try{
  const tracks=await input.getTracks(),videoTracks=await input.getVideoTracks(),audioTracks=await input.getAudioTracks();
  if(videoTracks.length!==1||audioTracks.length>1||tracks.length!==videoTracks.length+audioTracks.length)throw new Error('Overlay export requires one video track and at most one audio track. Multi-track/subtitle files are not supported; the metadata tool can preserve their original encoded data.');
  const vt=videoTracks[0],at=audioTracks[0]||null;
  const w=await vt.getDisplayWidth(),h=await vt.getDisplayHeight();
  if(w!==options.width||h!==options.height)throw new Error('Preview orientation differs from encoded video. Please convert the file to a standard MP4 first.');
  const crop=options.crop||null;if(crop&&(crop.x<0||crop.y<0||crop.width<2||crop.height<2||crop.x+crop.width>w||crop.y+crop.height>h))throw new Error('Crop dimensions are invalid.');const ow=crop?.width||w,oh=crop?.height||h;
  if(ow%2||oh%2)throw new Error('H.264 export requires even video dimensions. Convert the source to even dimensions first.');
  const quality=options.quality==='high'?QUALITY_HIGH:QUALITY_MEDIUM;
  if(!(await canEncodeVideo('avc',{width:ow,height:oh,quality,latencyMode:'quality'})))throw new Error('This browser cannot encode H.264 MP4 at the original resolution. Try a recent desktop browser or a smaller video.');
  const duration=await input.computeDuration();
  if(!Number.isFinite(duration)||duration<=0||duration>180||file.size>250*1024*1024)throw new Error('For browser memory safety, export videos up to 3 minutes and 250 MB at a time.');
  let fps=30;try{const stats=await vt.computePacketStats(120);if(stats.averagePacketRate)fps=stats.averagePacketRate;}catch{}
  const c=document.createElement('canvas');c.width=ow;c.height=oh;const ctx=c.getContext('2d',{willReadFrequently:true});const sourceCanvas=crop?document.createElement('canvas'):c;if(crop){sourceCanvas.width=w;sourceCanvas.height=h;}const sourceCtx=crop?sourceCanvas.getContext('2d'):ctx;
  const format=new Mp4OutputFormat(),target=new BufferTarget();output=new Output({target,format});
  const video=new CanvasSource(c,{codec:'avc',quality,keyFrameInterval:2,latencyMode:'quality'});
  output.addVideoTrack(video);
  let audio=null,codecConfig=null;
  if(at){
   const codec=await at.getCodec();codecConfig=await at.getDecoderConfig();
   if(!codec||!codecConfig||!format.getSupportedAudioCodecs().includes(codec))throw new Error('Audio codec cannot be passed through safely to MP4; convert the source audio to AAC first. No silent output was generated.');
   audio=new EncodedAudioPacketSource(codec);output.addAudioTrack(audio);
  }
  // Keep the relative time offset between the first presentable audio and video packets.
  const vStart=await vt.getFirstTimestamp(),aStart=at?await at.getFirstTimestamp():vStart;
  const origin=Math.max(0,Math.min(vStart,aStart));
  await output.start();const matcher=!crop&&options.autoMatch&&box.gain>0?await createVideoMatcher(w,h):null;const mask=await alphaFor(box.size);let last=-1,frames=0;
  const check=()=>{if(options.signal?.aborted)throw new DOMException('Export cancelled','AbortError');};
  for await(const sample of new VideoSampleSink(vt).samples()){
   try{
    check();if(sample.timestamp<0)continue;
    const timestamp=Math.max(0,sample.timestamp-origin,last+0.000001);
    const dur=sample.duration>0?sample.duration:1/fps;
    sample.draw(sourceCtx,0,0,w,h);if(crop)ctx.drawImage(sourceCanvas,crop.x,crop.y,crop.width,crop.height,0,0,ow,oh);
    const candidate=crop?null:matcher?matcher.find(ctx):options.autoMatch?null:box;
    if(candidate?.gain>0){const patch=ctx.getImageData(candidate.x,candidate.y,candidate.size,candidate.size);
     const a=matcher?await alphaFor(candidate.size):mask;invertPixels(patch.data,a,matcher?candidate.gain*box.gain:candidate.gain);if(matcher&&candidate.score>.975&&box.gain===1)constrainFlatEdge(patch.data,a);ctx.putImageData(patch,candidate.x,candidate.y);}
    await video.add(timestamp,dur);last=timestamp;frames++;
    options.onProgress?.(Math.min(.94,duration?timestamp/duration*.94:0));
   }finally{sample.close();}
   if(frames%8===0)await new Promise(r=>setTimeout(r,0));
  }
  if(!frames)throw new Error('No presentable video frames were decoded.');
  video.close();
  if(audio){
   let isFirst=true;
   for await(const packet of new EncodedPacketSink(at).packets()){
    check();if(packet.timestamp<0)continue;const ts=Math.max(0,packet.timestamp-origin);
    const next=packet.clone({timestamp:ts});
    await audio.add(next,isFirst?{decoderConfig:codecConfig}:undefined);isFirst=false;
   }
   if(isFirst)throw new Error('The audio track contained no presentable packets. Export stopped rather than producing a silent MP4.');
   audio.close();
  }
  await output.finalize();if(!target.buffer)throw new Error('No video data was exported.');
  options.onProgress?.(1);return new Blob([target.buffer],{type:'video/mp4'});
 }catch(error){try{await output?.cancel();}catch{}throw error;}
 finally{input.dispose?.();}
}
