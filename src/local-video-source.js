// Some Android file-picker providers expose temporary handles. A small,
// immutable in-memory copy can be repeatedly decoded without reopening the
// provider. Keep large files streaming: no unbounded memory allocation.
export async function stableVideoSource(file,mobile,limit=64*1024*1024){
 if(!mobile||file.size>limit)return file;
 try{
  const data=await file.arrayBuffer();
  if(data.byteLength!==file.size)throw new Error('Incomplete local file read');
  return new File([data],file.name,{type:file.type,lastModified:file.lastModified});
 }catch(cause){throw new Error('Could not read the selected video from your device. Save it to Downloads, then select the local copy again.',{cause});}
}
