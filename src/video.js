// Independent WebCodecs/MediaBunny adapter. MediaBunny v1.52.3 (MPL-2.0).
import {alphaFor,invertPixels} from './engine.js';
import {createVideoMatcher,constrainFlatEdge,videoSearchRegion} from './video-match.js?v=54';
import {videoOutputSize} from './crop.js?v=53';
import {videoLimits,validateVideoLimits} from './video-limits.js?v=55';
import {createBlobWriter} from './blob-writer.js?v=55';
const library=()=>import('../vendor/mediabunny.min.mjs');
export function videoSupported(){return typeof VideoEncoder!=='undefined'&&typeof VideoDecoder!=='undefined';}
export async function renderVideo(file,box,options={}){
 if(!videoSupported())throw new Error('Local MP4 export needs WebCodecs. Use a current Chrome or Edge browser on desktop.');
 const {Input,BlobSource,ALL_FORMATS,Output,Mp4OutputFormat,StreamTarget,CanvasSource,VideoSampleSink,EncodedAudioPacketSource,EncodedPacketSink,canEncodeVideo,QUALITY_HIGH,QUALITY_MEDIUM}=await library();
 const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});
 let output,writer,c,patchCanvas,phase='Preparing export';
 const report=(p,label)=>{phase=label;options.onProgress?.(p,label);};
 const check=()=>{if(options.signal?.aborted)throw new DOMException('Export cancelled','AbortError');};
 report(0,phase);
 try{
  const tracks=await input.getTracks(),videoTracks=await input.getVideoTracks(),audioTracks=await input.getAudioTracks();
  if(videoTracks.length!==1||audioTracks.length>1||tracks.length!==videoTracks.length+audioTracks.length)throw new Error('Overlay export requires one video track and at most one audio track. Multi-track/subtitle files are not supported; the metadata tool can preserve their original encoded data.');
  const vt=videoTracks[0],at=audioTracks[0]||null;
  const w=await vt.getDisplayWidth(),h=await vt.getDisplayHeight();
  if(w!==options.width||h!==options.height)throw new Error('Preview orientation differs from encoded video. Please convert the file to a standard MP4 first.');
  const crop=options.crop||null;if(crop&&(crop.x<0||crop.y<0||crop.width<2||crop.height<2||crop.x+crop.width>w||crop.y+crop.height>h))throw new Error('Crop dimensions are invalid.');const sourceW=crop?.width||w,sourceH=crop?.height||h;const {width:ow,height:oh}=videoOutputSize(sourceW,sourceH,options.quality);
  if(ow%2||oh%2)throw new Error('H.264 export requires even video dimensions. Convert the source to even dimensions first.');
  const duration=await input.computeDuration();
  const limits=videoLimits();validateVideoLimits(file,duration,limits);
  let fps=30;try{const stats=await vt.computePacketStats(120);if(stats.averagePacketRate)fps=stats.averagePacketRate;}catch{}
  const fidelity=['fast','quick'].includes(options.quality)?{bitrate:Math.max(500000,Math.min(8000000,Math.round(ow*oh*fps*.065)))}:{quality:options.quality==='high'?QUALITY_HIGH:QUALITY_MEDIUM};
  const config={...fidelity,latencyMode:'quality'};
  // Never use realtime mode: WebCodecs is permitted to drop frames in it.
  let hardwareAcceleration='prefer-hardware';
  if(!(await canEncodeVideo('avc',{width:ow,height:oh,...config,hardwareAcceleration}))){
   hardwareAcceleration='no-preference';
   if(!(await canEncodeVideo('avc',{width:ow,height:oh,...config,hardwareAcceleration})))throw new Error('This browser cannot encode H.264 MP4 at these dimensions. Try a recent desktop browser or a smaller video.');
  }
  check();
  // Keep the full-resolution render surface GPU-friendly. Only a small
  // corner (or the manually selected rectangle) needs CPU pixel reads.
  c=document.createElement('canvas');c.width=ow;c.height=oh;const ctx=c.getContext('2d',{alpha:false,willReadFrequently:false});
  const region=!crop&&box.gain>0?(options.autoMatch?videoSearchRegion(w,h):{x:box.x,y:box.y,size:box.size}):null;
  let patchCtx=null;if(region){patchCanvas=document.createElement('canvas');patchCanvas.width=patchCanvas.height=region.size;patchCtx=patchCanvas.getContext('2d',{alpha:false,willReadFrequently:true});}
  // Ordinary MP4 with metadata at the end: avoid double-buffering encoded frames for Fast Start.
  const format=new Mp4OutputFormat({fastStart:false});writer=createBlobWriter(limits.outputBytes);const target=new StreamTarget(writer.stream,{chunked:true,chunkSize:4*1024*1024});output=new Output({target,format});
  const video=new CanvasSource(c,{codec:'avc',...config,hardwareAcceleration,keyFrameInterval:2});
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
  await output.start();check();
  // Copy the smaller compressed audio track first so the muxer never has to
  // retain the entire encoded *video* while waiting for audio timestamps.
  if(audio){
   report(.01,'Copying original audio');let isFirst=true,lastAudioUpdate=0;
   for await(const packet of new EncodedPacketSink(at).packets()){
    check();if(packet.timestamp<0)continue;const ts=Math.max(0,packet.timestamp-origin);
    const next=packet.clone({timestamp:ts});
    await audio.add(next,isFirst?{decoderConfig:codecConfig}:undefined);isFirst=false;
    if(Date.now()-lastAudioUpdate>250){lastAudioUpdate=Date.now();report(.01+.03*Math.min(1,Math.max(0,ts/duration)),'Copying original audio');}
   }
   if(isFirst)throw new Error('The audio track contained no presentable packets. Export stopped rather than producing a silent MP4.');
   audio.close();
  }
  report(.04,'Encoding video');const matcher=!crop&&options.autoMatch&&box.gain>0?await createVideoMatcher(w,h):null;const mask=region&&!matcher?await alphaFor(box.size):null;let last=-1,frames=0,lastUpdate=0;
  for await(const sample of new VideoSampleSink(vt).samples()){
   try{
    check();if(sample.timestamp<0)continue;
    const timestamp=Math.max(0,sample.timestamp-origin,last+0.000001);
    const dur=sample.duration>0?sample.duration:1/fps;
    if(crop)sample.draw(ctx,crop.x,crop.y,crop.width,crop.height,0,0,ow,oh);
    else{
     sample.draw(ctx,0,0,ow,oh);
     if(region){
      sample.draw(patchCtx,region.x,region.y,region.size,region.size,0,0,region.size,region.size);
      const candidate=matcher?matcher.find(patchCtx,region.x,region.y):options.autoMatch?null:box;
      if(candidate?.gain>0){
       const x=candidate.x-region.x,y=candidate.y-region.y;
       const patch=patchCtx.getImageData(x,y,candidate.size,candidate.size);
       const a=matcher?await alphaFor(candidate.size):mask;invertPixels(patch.data,a,matcher?candidate.gain*box.gain:candidate.gain);
       if(matcher&&candidate.score>.975&&box.gain===1)constrainFlatEdge(patch.data,a);
       patchCtx.putImageData(patch,x,y);const vw=Math.min(candidate.size,w-candidate.x),vh=Math.min(candidate.size,h-candidate.y);ctx.drawImage(patchCanvas,x,y,vw,vh,candidate.x*ow/w,candidate.y*oh/h,vw*ow/w,vh*oh/h);
      }
     }
    }
    await video.add(timestamp,dur);last=timestamp;frames++;
    if(Date.now()-lastUpdate>200){lastUpdate=Date.now();report(.04+.88*Math.min(1,(timestamp+dur)/duration),'Encoding video');}
   }finally{sample.close();}
   if(frames%16===0)await new Promise(r=>setTimeout(r,0));
  }
  if(!frames)throw new Error('No presentable video frames were decoded.');
  check();report(.93,'Flushing video encoder');video.close();
  check();report(.95,'Finalizing MP4');await output.finalize();check();const blob=writer.finish();
  report(.97,'MP4 encoded');return blob;
 }catch(error){try{await output?.cancel();}catch{}if(error.name==='AbortError')throw error;throw new Error(phase+': '+(error.message||String(error)),{cause:error});}
 finally{writer?.clear();input.dispose?.();if(patchCanvas)patchCanvas.width=patchCanvas.height=1;if(c)c.width=c.height=1;}
}
