// Device-aware input budgets; deviceMemory is a coarse hint, not available RAM.
import {MIB,videoLimits} from './video-limits.js?v=55';
export function mediaLimits(nav=globalThis.navigator||{}){
 const mobile=!!(nav.userAgentData?.mobile||/Android|iPhone|iPad|Mobile/i.test(nav.userAgent||''));
 const memory=Number(nav.deviceMemory)||0;
 // Browser image decoding allocates several pixel buffers. The separate
 // metadata image parser still reads compressed bytes into typed arrays.
 let imageMiB,metadataImageMiB;
 if(memory>=8){imageMiB=mobile?512:768;metadataImageMiB=mobile?384:512;}
 else if(memory>=4){imageMiB=384;metadataImageMiB=320;}
 else if(memory&&memory<=2){imageMiB=128;metadataImageMiB=96;}
 else{imageMiB=mobile?192:320;metadataImageMiB=mobile?128:192;}
 // MP4 metadata edits reuse original Blob slices, not decoded frames.
 const videoBytes=videoLimits(nav).outputBytes;
 return {imageBytes:imageMiB*MIB,imageMiB,metadataImageBytes:metadataImageMiB*MIB,metadataImageMiB,
  metadataVideoBytes:videoBytes,metadataBatchBytes:2*videoBytes};
}
export function isMetadataVideo(file){
 return /\.(mp4|mov|m4v)$/i.test(file.name||'')||/^video\/(mp4|quicktime)$/.test(file.type||'');
}
export function metadataFileLimit(file,limits=mediaLimits()){
 return isMetadataVideo(file)?limits.metadataVideoBytes:limits.metadataImageBytes;
}
export function metadataLimitText(limits=mediaLimits()){
 return 'Images up to '+limits.metadataImageMiB+' MB · MP4/MOV up to '+limits.metadataVideoBytes/MIB+' MB · '+limits.metadataBatchBytes/MIB+' MB/batch on this device';
}
