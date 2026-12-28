import {mediaLimits,isMetadataVideo} from './media-limits.js?v=75';
// ClearLayer personal metadata cleaner. Uses container edits, not image/video re-encoding.
const ascii=(a,start,n)=>String.fromCharCode(...a.subarray(start,start+n));
const dv=a=>new DataView(a.buffer,a.byteOffset,a.byteLength);
const bytes=s=>Uint8Array.from(s,c=>c.charCodeAt(0));
const concat=(parts)=>{const out=new Uint8Array(parts.reduce((n,x)=>n+x.byteLength,0));let offset=0;for(const x of parts){out.set(x,offset);offset+=x.byteLength;}return out;};
const starts=(a,s)=>a.length>=s.length&&ascii(a,0,s.length)===s;
function range(ok,msg='Invalid or unsupported media container.'){if(!ok)throw new Error(msg);}
let crcTable;
function crc32(a){crcTable??=Array.from({length:256},(_,i)=>{let v=i;for(let j=0;j<8;j++)v=v&1?0xedb88320^(v>>>1):v>>>1;return v>>>0;});let n=0xffffffff;for(const x of a)n=crcTable[(n^x)&255]^(n>>>8);return(n^0xffffffff)>>>0;}
// Keep the orientation field so lossless metadata removal does not rotate a photo.
export function getOrientation(tiff){
 try{if(starts(tiff,'Exif\0\0'))tiff=tiff.subarray(6);if(tiff.length<8)return 1;
 const le=starts(tiff,'II');if(!le&&!starts(tiff,'MM'))return 1;const d=dv(tiff);
 if(d.getUint16(2,le)!==42)return 1;const start=d.getUint32(4,le);if(start+2>tiff.length)return 1;const n=d.getUint16(start,le);
 for(let i=0;i<n;i++){const p=start+2+12*i;if(p+12>tiff.length)break;if(d.getUint16(p,le)===0x112&&d.getUint16(p+2,le)===3&&d.getUint32(p+4,le)===1){const v=d.getUint16(p+8,le);return v>=1&&v<=8?v:1;}}}catch{}return 1;
}
function orientationTiff(orientation){const t=new Uint8Array(26),d=dv(t);t.set(bytes('II'),0);d.setUint16(2,42,true);d.setUint32(4,8,true);d.setUint16(8,1,true);d.setUint16(10,0x112,true);d.setUint16(12,3,true);d.setUint32(14,1,true);d.setUint16(18,orientation,true);return t;}
function jpegSegment(marker,data){const out=new Uint8Array(data.length+4);out[0]=255;out[1]=marker;dv(out).setUint16(2,data.length+2);out.set(data,4);return out;}
export function stripJpeg(a){
 range(a.length>3&&a[0]===255&&a[1]===216,'Not a JPEG file.');range(a[a.length-2]===255&&a[a.length-1]===217,'JPEG appears truncated or has unsupported trailing data.');const p=[a.subarray(0,2)],removed=[];
 let pos=2;while(pos<a.length){const start=pos;range(a[pos++]===255);while(a[pos]===255)pos++;const marker=a[pos++];
 if(marker===0xda){range(pos+2<=a.length);const scanLength=dv(a).getUint16(pos);range(scanLength>=2&&pos+scanLength<=a.length-2,'Malformed JPEG scan header.');p.push(a.subarray(start));return {data:concat(p),removed};}if(marker===0xd9){range(pos===a.length,'Unexpected bytes after JPEG end.');p.push(a.subarray(start));return {data:concat(p),removed};}
 if(marker===1||(marker>=0xd0&&marker<=0xd7)){p.push(a.subarray(start,pos));continue;}
 range(pos+2<=a.length);const len=dv(a).getUint16(pos);range(len>=2&&pos+len<=a.length);const data=a.subarray(pos+2,pos+len),end=pos+len;
 const isExif=marker===0xe1&&starts(data,'Exif\0\0');
 const isXmp=marker===0xe1&&(starts(data,'http://ns.adobe.com/xap/1.0/\0')||starts(data,'http://ns.adobe.com/xmp/extension/\0'));
 if(isExif){const o=getOrientation(data);if(o!==1)p.push(jpegSegment(marker,concat([bytes('Exif\0\0'),orientationTiff(o)])));removed.push('EXIF (orientation retained if needed)');}
 else if(isXmp)removed.push('XMP');else if(marker===0xed)removed.push('IPTC / Photoshop APP13');else if(marker===0xfe)removed.push('JPEG comment');else p.push(a.subarray(start,end));
 pos=end;
 }throw new Error('Incomplete JPEG.');
}
function pngChunk(type,data){const out=new Uint8Array(data.length+12),d=dv(out);d.setUint32(0,data.length);out.set(bytes(type),4);out.set(data,8);d.setUint32(data.length+8,crc32(out.subarray(4,data.length+8)));return out;}
export function stripPng(a){
 const sig=[137,80,78,71,13,10,26,10];range(a.length>=8&&sig.every((v,i)=>a[i]===v),'Not a PNG file.');let pos=8;const p=[a.subarray(0,8)],removed=[];while(pos+12<=a.length){const len=dv(a).getUint32(pos),type=ascii(a,pos+4,4),end=pos+12+len;range(end<=a.length);if(pos===8)range(type==='IHDR'&&len===13,'Missing PNG image header.');if(type==='IEND')range(len===0,'Invalid PNG end chunk.');
 if(type==='eXIf'){const orientation=getOrientation(a.subarray(pos+8,end-4));if(orientation!==1)p.push(pngChunk('eXIf',orientationTiff(orientation)));removed.push('EXIF (orientation retained if needed)');}
 else if(['tEXt','zTXt','iTXt','tIME'].includes(type))removed.push(type);else p.push(a.subarray(pos,end));
 pos=end;if(type==='IEND')return {data:concat(p),removed};
 }throw new Error('Incomplete PNG.');
}
function webpChunk(type,data){const out=new Uint8Array(8+data.length+(data.length&1));out.set(bytes(type));dv(out).setUint32(4,data.length,true);out.set(data,8);return out;}
export function stripWebp(a){
 range(a.length>=12&&starts(a,'RIFF')&&ascii(a,8,4)==='WEBP','Not a WebP file.');const end=dv(a).getUint32(4,true)+8;range(end<=a.length&&end>=12);let pos=12,hasExif=false;const chunks=[],removed=[];while(pos+8<=end){const type=ascii(a,pos,4),len=dv(a).getUint32(pos+4,true),next=pos+8+len+(len&1);range(next<=end);const data=a.subarray(pos+8,pos+8+len);
 if(type==='EXIF'){const o=getOrientation(data);if(o!==1){chunks.push([type,orientationTiff(o)]);hasExif=true;}removed.push('EXIF (orientation retained if needed)');}
 else if(type==='XMP ')removed.push('XMP');else chunks.push([type,data]);pos=next;
 }range(pos===end);
 const rebuilt=chunks.map(([type,data])=>{if(type==='VP8X'&&data.length>=10){data=data.slice();data[0]&=~0x0c;if(hasExif)data[0]|=0x08;}return webpChunk(type,data);});
 const body=concat([bytes('WEBP'),...rebuilt]),header=new Uint8Array(8);header.set(bytes('RIFF'));dv(header).setUint32(4,body.length,true);return {data:concat([header,body]),removed};
}
// Ordinary MP4/MOV descriptive atoms are replaced at their original offsets.
// No media payload is decoded, copied into a typed array, or re-encoded.
// A composed Blob reuses the original untouched slices, so chunk/track offsets
// (and hence encoded audio/video, rotation and timing) remain unchanged.
const MIB=1024*1024;
const MAX_EDITOR_VIDEO_BYTES=1024*MIB;
export const MP4_METADATA_BUDGETS=Object.freeze({
 atoms:16384, edits:1024, replacementBytes:64*MIB, headerReadBytes:16
});
const abortIf=(signal)=>{if(signal?.aborted)throw new DOMException('Metadata cleanup cancelled','AbortError');};
let zeroChunk;
function zeroedBlob(length){
 // Keep the JS allocation fixed at one MiB, even if a metadata atom is large.
 if(!length)return new Blob();
 if(!zeroChunk)zeroChunk=new Blob([new Uint8Array(MIB)]);
 const parts=[];
 while(length>=MIB){parts.push(zeroChunk);length-=MIB;}
 if(length)parts.push(zeroChunk.slice(0,length));
 return new Blob(parts);
}
async function mp4Edits(blob,signal){
 const edits=[],removed=new Set();let foundMovie=false,foundMedia=false,records=0,replacementBytes=0;
 const read=async(start,n)=>{
  abortIf(signal);
  range(Number.isSafeInteger(start)&&Number.isSafeInteger(n)&&n>0&&n<=MP4_METADATA_BUDGETS.headerReadBytes&&start>=0&&start+n<=blob.size,'Invalid video header range.');
  const data=new Uint8Array(await blob.slice(start,start+n).arrayBuffer());
  abortIf(signal);range(data.length===n,'Truncated video atom.');return data;
 };
 function addEdit(start,end,header,label){
  const length=end-start;
  range(Number.isSafeInteger(length)&&length>=header.byteLength&&end<=blob.size,'Invalid metadata edit range.');
  range(edits.length<MP4_METADATA_BUDGETS.edits,'Too many metadata edit records. The encoded video is unchanged.');
  replacementBytes+=length;
  range(replacementBytes<=MP4_METADATA_BUDGETS.replacementBytes,'Metadata replacement exceeds the 64 MiB safety budget. The encoded video is unchanged.');
  edits.push({start,end,header});removed.add(label);
 }
 async function walk(start,end,parent,depth){
  range(depth<7,'Unsupported nested video container.');let p=start;
  while(p<end){
   abortIf(signal);range(end-p>=8,'Unexpected bytes in video container.');
   range(++records<=MP4_METADATA_BUDGETS.atoms,'Video container exceeds the atom-count safety budget. The encoded video is unchanged.');
   // Never read past this parent even for a truncated 64-bit atom header.
   const h=await read(p,Math.min(16,end-p));const d=dv(h),type=ascii(h,4,4);let size=d.getUint32(0),header=8;
   if(size===1){
    range(h.length>=16,'Truncated extended video atom.');
    const v=d.getBigUint64(8);range(v<=BigInt(Number.MAX_SAFE_INTEGER),'Video atom size is too large.');
    size=Number(v);header=16;
   }else if(size===0)size=end-p;
   range(size>=header&&size<=end-p,'Malformed video atom.');
   // Unknown UUID atoms retain their payload, but their user-type field must fit.
   if(type==='uuid')range(size>=header+16,'Truncated UUID video atom.');
   if(depth===0&&type==='moov')foundMovie=true;
   if(depth===0&&type==='mdat')foundMedia=true;
   if(['udta','meta'].includes(type)&&['root','moov','trak','mdia'].includes(parent)){
    const replacement=h.slice(0,header);replacement.set(bytes('free'),4);
    addEdit(p,p+size,replacement,type+' container');
   }else if(['mvhd','tkhd','mdhd'].includes(type)&&['moov','trak','mdia'].includes(parent)){
    range(size>=header+4,'Truncated video time atom.');
    const version=(await read(p+header,1))[0],stamp=version===1?16:version===0?8:0;
    range(stamp&&size>=header+4+stamp,'Unsupported or truncated video time atom.');
    const q=p+header+4,original=await read(q,stamp);
    if(original.some(x=>x!==0))addEdit(q,q+stamp,new Uint8Array(0),type+' creation/modification dates');
   }else if(['moov','trak','mdia'].includes(type)&&['root','moov','trak'].includes(parent))await walk(p+header,p+size,type,depth+1);
   p+=size;
  }
 }
 await walk(0,blob.size,'root',0);abortIf(signal);
 range(foundMovie&&foundMedia,'Only ordinary MP4/MOV video containers with media data are supported.');
 if(!edits.length)return{blob:blob.slice(0,blob.size,blob.type||'video/mp4'),removed:[]};
 edits.sort((a,b)=>a.start-b.start);const parts=[];let offset=0;
 for(const e of edits){
  abortIf(signal);range(e.start>=offset,'Overlapping video metadata edits.');
  parts.push(blob.slice(offset,e.start),e.header,zeroedBlob(e.end-e.start-e.header.byteLength));offset=e.end;
 }
 parts.push(blob.slice(offset));abortIf(signal);
 const result=new Blob(parts,{type:blob.type||'video/mp4'});
 range(result.size===blob.size,'Metadata cleanup could not preserve video container size.');
 return {blob:result,removed:[...removed]};
}
// Apply device- and format-specific budgets to both inspection and export.
// The video-specific override cannot increase the still-image budget.
export async function cleanMetadata(file,{videoMaxBytes=mediaLimits().metadataVideoBytes,imageMaxBytes=mediaLimits().metadataImageBytes,signal}={}){
 abortIf(signal);
 const ext=(file.name||'').split('.').pop().toLowerCase(),type=file.type;
 const isVideo=isMetadataVideo(file);
 if(isVideo){
  range(Number.isSafeInteger(videoMaxBytes)&&videoMaxBytes>0&&videoMaxBytes<=MAX_EDITOR_VIDEO_BYTES,'Invalid video metadata-cleaning safety budget.');
  if(file.size>videoMaxBytes)throw new Error('Video exceeds the device metadata-cleaning output limit ('+videoMaxBytes/MIB+' MB). Use a smaller file or a higher-memory device.');
  return mp4Edits(file,signal);
 }
 range(Number.isSafeInteger(imageMaxBytes)&&imageMaxBytes>0&&imageMaxBytes<=512*MIB,'Invalid image metadata-cleaning safety budget.');
 if(file.size>imageMaxBytes)throw new Error('Image exceeds the device metadata-cleaning limit ('+imageMaxBytes/MIB+' MB). Use a smaller file or a higher-memory device.');
 if(ext==='webm'||type==='video/webm')throw new Error('Metadata tool currently supports MP4/MOV videos. WebM is supported by the overlay editor.');
 const a=new Uint8Array(await file.arrayBuffer());abortIf(signal);
 let result,mime;if(a[0]===255&&a[1]===216){result=stripJpeg(a);mime='image/jpeg';}else if(a[0]===137&&ascii(a,1,3)==='PNG'){result=stripPng(a);mime='image/png';}else if(starts(a,'RIFF')&&ascii(a,8,4)==='WEBP'){result=stripWebp(a);mime='image/webp';}else throw new Error('Supported metadata formats: JPEG, PNG, WebP, MP4 and MOV.');
 return {blob:new Blob([result.data],{type:mime}),removed:[...new Set(result.removed)]};
}
// Inspect only recognized metadata groups and technical fields, never display private values.
// The cleaning planner validates containers and identifies the exact groups it can remove.
function tiffFields(tiff){
 const fields=new Set();try{
 if(starts(tiff,'Exif\0\0'))tiff=tiff.subarray(6);
 if(tiff.length<8)return fields;const le=starts(tiff,'II');if(!le&&!starts(tiff,'MM'))return fields;
 const d=dv(tiff);if(d.getUint16(2,le)!==42)return fields;
 const pos=d.getUint32(4,le);if(pos+2>tiff.length)return fields;
 const count=d.getUint16(pos,le);for(let i=0;i<count;i++){const p=pos+2+i*12;if(p+12>tiff.length)break;const tag=d.getUint16(p,le);
 if(tag===0x8825&&d.getUint32(p+8,le)>0)fields.add('GPS IFD');
 if(tag===0x10f)fields.add('Camera make');if(tag===0x110)fields.add('Camera model');if(tag===0x13b)fields.add('Artist');if(tag===0x132)fields.add('Date/time');if(tag===0x8298)fields.add('Copyright');if(tag===0x8769)fields.add('EXIF camera fields');}
 }catch{}return fields;
}
async function imageTechnicalFields(file){
 const a=new Uint8Array(await file.arrayBuffer()),details=new Set(),preserved=new Set();
 const exif=t=>{for(const field of tiffFields(t))details.add(field);const o=getOrientation(t);if(o!==1)preserved.add('Orientation ('+o+')');};
 if(a[0]===255&&a[1]===216){let p=2;while(p+4<=a.length&&a[p]===255){while(a[p]===255)p++;const marker=a[p++];if(marker===0xda||marker===0xd9)break;if(marker===1||(marker>=0xd0&&marker<=0xd7))continue;const n=dv(a).getUint16(p);if(n<2||p+n>a.length)break;const data=a.subarray(p+2,p+n);if(marker===0xe1&&starts(data,'Exif\0\0'))exif(data);if(marker===0xe2&&starts(data,'ICC_PROFILE\0'))preserved.add('ICC color profile');p+=n;}}
 else if(a[0]===137&&ascii(a,1,3)==='PNG'){let p=8;while(p+12<=a.length){const n=dv(a).getUint32(p),t=ascii(a,p+4,4);if(p+n+12>a.length)break;const d=a.subarray(p+8,p+8+n);if(t==='eXIf')exif(d);if(t==='iCCP')preserved.add('ICC color profile');if(['sRGB','gAMA','cHRM','cICP'].includes(t))preserved.add('Color information ('+t+')');if(['tEXt','zTXt','iTXt'].includes(t)){const z=d.indexOf(0);if(z>0&&z<80){const key=ascii(d,0,z);if(key==='XML:com.adobe.xmp')details.add('XMP');else details.add('PNG text: '+key);}}p+=n+12;}}
 else if(starts(a,'RIFF')&&ascii(a,8,4)==='WEBP'){let p=12;while(p+8<=a.length){const t=ascii(a,p,4),n=dv(a).getUint32(p+4,true);if(p+8+n>a.length)break;if(t==='EXIF')exif(a.subarray(p+8,p+8+n));if(t==='ICCP')preserved.add('ICC color profile');p+=8+n+(n&1);}}
 preserved.add('Encoded image data');return{details:[...details],preserved:[...preserved]};
}
export async function inspectMetadata(file,options){
 const plan=await cleanMetadata(file,options);
 const video=isMetadataVideo(file);
 if(video)return {detected:[...new Set(plan.removed)],preserved:['Encoded video and audio packets','Track timing, rotation and color information']};
 const info=await imageTechnicalFields(file);
 return {detected:[...new Set([...plan.removed,...info.details])],preserved:info.preserved};
}
