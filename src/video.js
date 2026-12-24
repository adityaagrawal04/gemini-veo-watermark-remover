// Independent WebCodecs/MediaBunny adapter. MediaBunny v1.52.3 (MPL-2.0).
import {alphaFor,invertPixels} from './engine.js';
const library=()=>import('../vendor/mediabunny.min.mjs');
export function videoSupported(){return typeof VideoEncoder!=='undefined'&&typeof VideoDecoder!=='undefined';}
export async function renderVideo(file,box,options={}){
 if(!videoSupported())throw new Error('Local MP4 export needs WebCodecs. Use a current Chrome or Edge browser on desktop.');
 const {Input,BlobSource,ALL_FORMATS,Output,Mp4OutputFormat,BufferTarget,CanvasSource,VideoSampleSink,EncodedAudioPacketSource,EncodedPacketSink,canEncodeVideo,QUALITY_HIGH,QUALITY_MEDIUM}=await library();
 if(!(await canEncodeVideo('avc')))throw new Error('This browser cannot encode H.264 MP4 locally.');
 const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});
 let output;
 try{
  const vt=await input.getPrimaryVideoTrack();if(!vt)throw new Error('No supported video track.');
  const w=vt.displayWidth??vt.codedWidth,h=vt.displayHeight??vt.codedHeight;
  if(w!==options.width||h!==options.height)throw new Error('Preview orientation differs from encoded video. Please convert the file to a standard MP4 first.');
  const duration=await input.computeDuration();
  if(duration>180||file.size>250*1024*1024)throw new Error('For browser memory safety, export videos up to 3 minutes and 250 MB at a time.');
  let fps=30;try{const stats=await vt.computePacketStats(120);if(stats.averagePacketRate)fps=stats.averagePacketRate;}catch{}
  const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true});
  const target=new BufferTarget();output=new Output({target,format:new Mp4OutputFormat()});
  const video=new CanvasSource(c,{codec:'avc',bitrate:options.quality==='high'?QUALITY_HIGH:QUALITY_MEDIUM,keyFrameInterval:2,latencyMode:'quality'});
  output.addVideoTrack(video);
  const at=await input.getPrimaryAudioTrack();let audio=null,codecConfig=null;
  if(at){
   const codec=await at.getCodec();codecConfig=await at.getDecoderConfig();
   if(!codec||!codecConfig)throw new Error('Audio codec cannot be passed through safely; convert to AAC before exporting.');
   audio=new EncodedAudioPacketSource(codec);output.addAudioTrack(audio);
  }
  await output.start();const mask=await alphaFor(box.size);let first=null,last=-1,frames=0;
  const check=()=>{if(options.signal?.aborted)throw new DOMException('Export cancelled','AbortError');};
  for await(const sample of new VideoSampleSink(vt).samples()){
   try{
    check();first??=sample.timestamp;
    const timestamp=Math.max(0,sample.timestamp-first,last+0.000001);
    const dur=sample.duration>0?sample.duration:1/fps;
    sample.draw(ctx,0,0,w,h);
    const patch=ctx.getImageData(box.x,box.y,box.size,box.size);
    invertPixels(patch.data,mask,box.gain);ctx.putImageData(patch,box.x,box.y);
    await video.add(timestamp,dur);last=timestamp;frames++;
    options.onProgress?.(Math.min(.94,duration?timestamp/duration*.94:0));
   }finally{sample.close();}
   if(frames%8===0)await new Promise(r=>setTimeout(r,0));
  }
  video.close();
  if(audio){
   let isFirst=true;
   for await(const packet of new EncodedPacketSink(at).packets()){
    check();const ts=packet.timestamp-(first??0);if(ts<0)continue;
    const next=packet.clone({timestamp:ts});
    await audio.add(next,isFirst?{decoderConfig:codecConfig}:undefined);isFirst=false;
   }
   audio.close();
  }
  await output.finalize();if(!target.buffer)throw new Error('No video data was exported.');
  options.onProgress?.(1);return new Blob([target.buffer],{type:'video/mp4'});
 }catch(error){try{await output?.cancel();}catch{}throw error;}
 finally{input.dispose?.();}
}
