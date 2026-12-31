// Independent WebCodecs/MediaBunny adapter. MediaBunny v1.52.3 (MPL-2.0).
import {alphaFor,invertPixels,presetFor} from './engine.js';
import {calibratePersistent,matchPersistent,calibrateOpeningDuplicate,matchOpeningDuplicate,correctCorner,cornerLuma,openingReference,restoreOpeningDuplicate} from './persistent-overlay.js?v=74';
import {findSecondaryNear,createDeepPlan,nearbyReference} from './deep-overlap.js?v=74';
import {createVideoMatcher,constrainFlatEdge,videoSearchRegion} from './video-match.js?v=68';
import {videoOutputSize} from './crop.js?v=53';
import {videoLimits,validateVideoLimits} from './video-limits.js?v=55';
import {createBlobWriter} from './blob-writer.js?v=55';
const library=()=>import('../vendor/mediabunny.min.mjs');
export function videoSupported(){return typeof VideoEncoder!=='undefined'&&typeof VideoDecoder!=='undefined';}
// A brief sparse inspection recognizes a stable overlay before the first
// encoded frame, rather than letting difficult frames choose new geometry.
async function scanPersistent({VideoSampleSink,vt,patchCtx,region,w,h,vStart,duration,fps,check}){
 const sink=new VideoSampleSink(vt);
 if(typeof sink.samplesAtTimestamps!=='function')return null;
 const end=duration-1/fps;
 if(end-vStart<.35)return null;
 const uniform=Array.from({length:12},(_,i)=>vStart+(end-vStart)*i/11);
 const start=[vStart,vStart+1.25/fps,vStart+2.25/fps],referenceTime=vStart+8.25/fps;
 const times=[...new Set([...uniform,...start,referenceTime].filter(t=>t<=end))].sort((a,b)=>a-b);
 const samples=[],opening=[],seen=new Set();let i=0,referenceSample=null;
 for await(const sample of sink.samplesAtTimestamps(times)){
  const time=times[i++];if(!sample){check();continue;}
  try{check();
   if(seen.has(sample.timestamp))continue;seen.add(sample.timestamp);
   sample.draw(patchCtx,region.x,region.y,region.size,region.size,0,0,region.size,region.size);
   const rgba=patchCtx.getImageData(0,0,region.size,region.size).data,entry={rgba,luma:cornerLuma(rgba)};
   if(uniform.includes(time))samples.push(entry);
   if(start.includes(time))opening.push(entry);
   if(time===referenceTime)referenceSample=entry;
  }finally{sample.close();}
 }
 const boxes=await Promise.all(['classic','inset','veo','videoCorner'].map(async key=>{const b=presetFor(key,w,h);return {...b,mask:await alphaFor(b.size)};}));
 const profile=calibratePersistent(samples,boxes,region);
 if(!profile)return null;
 const duplicate=calibrateOpeningDuplicate(opening,profile,region);
 return {profile,duplicate,reference:openingReference(referenceSample,profile,duplicate,region)};
}
// Preview uses the same sparse, video-wide calibration as export. Decode
// only small corner patches; the selected media never leaves the browser.
export async function calibrateVideoPreview(file,w,h,signal){
 if(typeof VideoDecoder==='undefined')return null;
 const {Input,BlobSource,ALL_FORMATS,VideoSampleSink}=await library();
 const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});
 const region=videoSearchRegion(w,h),canvas=document.createElement('canvas');
 canvas.width=canvas.height=region.size;
 const check=()=>{if(signal?.aborted)throw new DOMException('Preview cancelled','AbortError');};
 try{
  check();const tracks=await input.getVideoTracks();if(tracks.length!==1)return null;
  const vt=tracks[0],duration=await input.computeDuration(),vStart=await vt.getFirstTimestamp();
  let fps=30;try{const stats=await vt.computePacketStats(120);if(stats.averagePacketRate)fps=stats.averagePacketRate;}catch{}
  return await scanPersistent({VideoSampleSink,vt,patchCtx:canvas.getContext('2d',{willReadFrequently:true,alpha:false}),region,w,h,vStart,duration,fps,check});
 }finally{input.dispose?.();canvas.width=canvas.height=1;}
}
export function matchCalibrationPreview(ctx,w,h,calibration){
 if(!calibration?.profile)return null;
 const region=videoSearchRegion(w,h),patch=ctx.getImageData(region.x,region.y,region.size,region.size);
 return matchPersistent(cornerLuma(patch.data),calibration.profile,region);
}
async function scanDeepOverlap({VideoSampleSink,vt,patchCtx,region,w,h,calibrated,check,report,duration}){
 const plan=createDeepPlan(),maskSets=new Map();let matcher=null,previous=calibrated?.duplicate||null,frames=0,lastUpdate=0;
 for await(const sample of new VideoSampleSink(vt).samples()){
  try{
   check();if(sample.timestamp<0)continue;
   sample.draw(patchCtx,region.x,region.y,region.size,region.size,0,0,region.size,region.size);
   const rgba=patchCtx.getImageData(0,0,region.size,region.size).data;
   let primary=calibrated?matchPersistent(cornerLuma(rgba),calibrated.profile,region):null;
   if(!primary){matcher??=await createVideoMatcher(w,h);primary=matcher.find(patchCtx,region.x,region.y);}
   let candidate=null;
   if(primary){
    primary={...primary,mask:primary.mask||await alphaFor(primary.size)};
    correctCorner(rgba,region,primary);
    let masks=maskSets.get(primary.size);
    if(!masks){masks=new Map();for(const size of new Set([primary.size,Math.max(12,Math.round(primary.size*.85)),Math.round(primary.size*1.15)]))masks.set(size,await alphaFor(size));if(maskSets.size>=12)maskSets.delete(maskSets.keys().next().value);maskSets.set(primary.size,masks);}
    candidate=findSecondaryNear(cornerLuma(rgba),primary,region,masks,previous);
   }
   previous=candidate;plan.push({timestamp:sample.timestamp,primary,candidate,rgba});frames++;
   if(Date.now()-lastUpdate>200){lastUpdate=Date.now();report(.04+.38*Math.min(1,Math.max(0,sample.timestamp/duration)),'Deep analysis · checking overlapping marks');}
  }finally{sample.close();}
  if(frames%8===0)await new Promise(r=>setTimeout(r,0));
 }
 return plan.finish();
}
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
  const auto=!!(!crop&&options.autoMatch&&box.gain>0);
  let calibrated=auto?options.calibration??null:null;
  if(auto&&options.calibration===undefined){report(.04,'Checking overlay across clip');try{calibrated=await scanPersistent({VideoSampleSink,vt,patchCtx,region,w,h,vStart,duration,fps,check});}catch(e){if(e.name==='AbortError')throw e;}}
  const deep=auto&&box.gain===1&&options.deepOverlap?await scanDeepOverlap({VideoSampleSink,vt,patchCtx,region,w,h,calibrated,check,report,duration}):null;
  let matcher=auto&&!calibrated&&!deep?await createVideoMatcher(w,h):null;
  let duplicate=calibrated?.duplicate||null;
  const mask=region&&!auto?await alphaFor(box.size):null;
  const encodeStart=deep?.rows.length ? .42:.04;
  report(encodeStart,deep?'Encoding video · '+deep.confirmed+' confirmed overlap frames':'Encoding video');let last=-1,frames=0,lastUpdate=0;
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
      let fixed=null;
      if(deep){
       const row=deep.rows[frames];if(!row||Math.abs(row.timestamp-sample.timestamp)>.0001)throw new Error('Deep analysis and encoding timelines did not match. Retry with normal processing.');
       fixed={gain:0};
       if(row.primary){
        const patch=patchCtx.getImageData(0,0,region.size,region.size),primary={...row.primary,mask:await alphaFor(row.primary.size)};
        correctCorner(patch.data,region,primary);
        let left=primary.x,top=primary.y,right=left+primary.size,bottom=top+primary.size;
        if(row.secondary){const second={...row.secondary,mask:await alphaFor(row.secondary.size)},restored=restoreOpeningDuplicate(patch.data,nearbyReference(row),primary,second,region);if(!restored)correctCorner(patch.data,region,second);const changed=restored||{x:second.x,y:second.y,width:second.size,height:second.size};left=Math.min(left,changed.x);top=Math.min(top,changed.y);right=Math.max(right,changed.x+changed.width);bottom=Math.max(bottom,changed.y+changed.height);}
        patchCtx.putImageData(patch,0,0,left-region.x,top-region.y,right-left,bottom-top);
        ctx.drawImage(patchCanvas,left-region.x,top-region.y,right-left,bottom-top,left*ow/w,top*oh/h,(right-left)*ow/w,(bottom-top)*oh/h);
       }
      }else if(calibrated){
       const patch=patchCtx.getImageData(0,0,region.size,region.size);
       fixed=matchPersistent(cornerLuma(patch.data),calibrated.profile,region);
       if(fixed){
        correctCorner(patch.data,region,fixed,fixed.gain*box.gain);
        let left=fixed.x,top=fixed.y,right=left+fixed.size,bottom=top+fixed.size;
        // The opening duplicate must be independently visible in each frame
        // and is retired at the first miss or after the opening half-second.
        if(duplicate&&box.gain===1&&sample.timestamp-vStart<.5){const second=matchOpeningDuplicate(cornerLuma(patch.data),duplicate,region);if(second){const restored=restoreOpeningDuplicate(patch.data,calibrated.reference,fixed,second,region);if(!restored)correctCorner(patch.data,region,second);const changed=restored||{x:second.x,y:second.y,width:second.size,height:second.size};left=Math.min(left,changed.x);top=Math.min(top,changed.y);right=Math.max(right,changed.x+changed.width);bottom=Math.max(bottom,changed.y+changed.height);}else duplicate=null;}
        else duplicate=null;
        patchCtx.putImageData(patch,0,0,left-region.x,top-region.y,right-left,bottom-top);
        ctx.drawImage(patchCanvas,left-region.x,top-region.y,right-left,bottom-top,left*ow/w,top*oh/h,(right-left)*ow/w,(bottom-top)*oh/h);
       }else duplicate=null;
      }
      if(!fixed){
       if(auto&&!matcher)matcher=await createVideoMatcher(w,h);
       const candidate=auto?matcher.find(patchCtx,region.x,region.y):options.autoMatch?null:box;
       if(candidate?.gain>0){
        const x=candidate.x-region.x,y=candidate.y-region.y;
        const patch=patchCtx.getImageData(x,y,candidate.size,candidate.size);
        const a=auto?await alphaFor(candidate.size):mask;invertPixels(patch.data,a,auto?candidate.gain*box.gain:candidate.gain);
        if(auto&&candidate.score>.975&&box.gain===1)constrainFlatEdge(patch.data,a);
        patchCtx.putImageData(patch,x,y);const vw=Math.min(candidate.size,w-candidate.x),vh=Math.min(candidate.size,h-candidate.y);ctx.drawImage(patchCanvas,x,y,vw,vh,candidate.x*ow/w,candidate.y*oh/h,vw*ow/w,vh*oh/h);
       }
      }
     }
    }
    await video.add(timestamp,dur);last=timestamp;frames++;
    if(Date.now()-lastUpdate>200){lastUpdate=Date.now();report(encodeStart+(.92-encodeStart)*Math.min(1,(timestamp+dur)/duration),deep?'Encoding video · '+deep.confirmed+' confirmed overlap frames':'Encoding video');}
   }finally{sample.close();}
   if(frames%16===0)await new Promise(r=>setTimeout(r,0));
  }
  if(!frames)throw new Error('No presentable video frames were decoded.');
  if(deep&&deep.rows.length!==frames)throw new Error('Deep analysis frame count did not match encoding. Retry with normal processing.');
  check();report(.93,'Flushing video encoder');video.close();
  check();report(.95,'Finalizing MP4');await output.finalize();check();const blob=writer.finish();
  report(.97,'MP4 encoded');return blob;
 }catch(error){try{await output?.cancel();}catch{}if(error.name==='AbortError')throw error;const detail=error.message||String(error);
  const localRead=phase==='Preparing export'&&/network error|notreadableerror|file not found|file could not be read/i.test(detail);
  throw new Error(phase+': '+(localRead?'Browser reported a local-file or network error. Save the video to Downloads and select that local copy again.':detail),{cause:error});}
 finally{writer?.clear();input.dispose?.();if(patchCanvas)patchCanvas.width=patchCanvas.height=1;if(c)c.width=c.height=1;}
}
