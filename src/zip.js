// Store-only ZIP, streaming CRC to avoid duplicating large video blobs in memory.
let table;function stepCRC(c,bytes){table??=Array.from({length:256},(_,i)=>{let x=i;for(let k=0;k<8;k++)x=x&1?0xedb88320^(x>>>1):x>>>1;return x>>>0;});for(const n of bytes)c=table[(c^n)&255]^(c>>>8);return c;}
async function checksum(blob,signal){let c=0xffffffff;const reader=blob.stream().getReader();try{while(true){if(signal?.aborted){await reader.cancel();throw new DOMException('Cancelled','AbortError');}const {done,value}=await reader.read();if(done)break;c=stepCRC(c,value);}}finally{reader.releaseLock();}return(c^0xffffffff)>>>0;}
export async function zipFiles(files,signal){
 let offset=0;const local=[],central=[];const enc=new TextEncoder();let count=0;
 for(const f of files){const size=f.blob.size;if(size>0xffffffff||offset+size>0xffffffff)throw new Error('ZIP exceeds 4 GB, export files individually.');
 const name=enc.encode(f.name.replace(/[\\/]/g,'_')),check=await checksum(f.blob,signal);
 const h=new Uint8Array(30+name.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,check,true);v.setUint32(18,size,true);v.setUint32(22,size,true);v.setUint16(26,name.length,true);h.set(name,30);local.push(h,f.blob);
 const ch=new Uint8Array(46+name.length),cv=new DataView(ch.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint32(16,check,true);cv.setUint32(20,size,true);cv.setUint32(24,size,true);cv.setUint16(28,name.length,true);cv.setUint32(42,offset,true);ch.set(name,46);central.push(ch);offset+=h.length+size;count++;}
 const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,count,true);e.setUint16(10,count,true);e.setUint32(12,central.reduce((a,b)=>a+b.length,0),true);e.setUint32(16,offset,true);return new Blob([...local,...central,end],{type:'application/zip'});
}
export function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
