// A seek-aware Blob-backed target; unlike BufferTarget, no full MP4 ArrayBuffer
// is allocated during finalization. Immutable slices preserve rewrites of MP4 headers.
export function createBlobWriter(maxBytes) {
 let parts=[],size=0,finished=false;
 function write({data,position}) {
  if(finished)throw new Error('Output is already finalized.');
  if(!Number.isSafeInteger(position)||position<0||!ArrayBuffer.isView(data))throw new Error('Invalid MP4 write.');
  const end=position+data.byteLength;
  if(!Number.isSafeInteger(end)||end>maxBytes)throw new Error('Encoded video exceeded this device’s output safety budget. Select Quick or Fast encoding, or trim the clip.');
  if(end===position)return;
  const next=[];
  for(const p of parts){
   if(p.end<=position||p.start>=end){next.push(p);continue;}
   if(p.start<position)next.push({start:p.start,end:position,blob:p.blob.slice(0,position-p.start)});
   if(p.end>end)next.push({start:end,end:p.end,blob:p.blob.slice(end-p.start)});
  }
  next.push({start:position,end,blob:new Blob([data])});
  next.sort((a,b)=>a.start-b.start);parts=next;size=Math.max(size,end);
 }
 return {write,
  stream:new WritableStream({write,abort(){parts=[];size=0;}}),
  finish(){let offset=0;for(const p of parts){if(p.start!==offset)throw new Error('MP4 output has an unwritten byte range.');offset=p.end;}
   if(!size||offset!==size)throw new Error('No complete video data was exported.');
   const blob=new Blob(parts.map(p=>p.blob),{type:'video/mp4'});finished=true;parts=[];return blob;
  },
  clear(){parts=[];size=0;finished=true;}
 };
}
