import {presetFor,boxFor,alphaFor,processRegion,blendPixels,detect} from './engine.js';
const $=id=>document.getElementById(id);
const before=$('beforeCanvas'),after=$('afterCanvas'),stage=$('stage');
const bctx=before.getContext('2d',{willReadFrequently:true}),actx=after.getContext('2d',{willReadFrequently:true});
let loupeOpen=false;
let items=[],current=null,view='compare',drag=false,renderToken=0,loadToken=0,aborter=null,timer=null;
const maxPixels=40e6,defaultSettings=()=>({gain:1,scale:1,dx:0,dy:0});
const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','video/mp4':'mp4'};
function status(msg,kind=''){ $('status').textContent=msg;$('status').dataset.kind=kind; }
function enable(){const ready=!!current?.ready&&!aborter;$('export').disabled=!ready;$('detect').disabled=!ready;$('batch').disabled=!ready||items.filter(x=>x.kind==='image').length<2;$('clear').disabled=!!aborter;$('files').disabled=!!aborter;for(const id of ['preset','gain','size','offsetX','offsetY','reset','format','quality','seek','demo','heroDemo'])$(id).disabled=!!aborter;}
function queue(){const q=$('queue');q.replaceChildren();for(const item of items){const b=document.createElement('button');b.textContent=(item.kind==='video'?'▶ ':'▧ ')+item.name;b.title=item.name;b.setAttribute('aria-current',String(item===current));b.disabled=!!aborter;b.addEventListener('click',()=>select(item));q.append(b);}enable();}
function dimensions(w,h){if(!w||!h||w*h>maxPixels)throw new Error('Image is too large for this browser (40 megapixel safety limit) or could not be decoded.');}
function pickPreset(item,key){const use=key==='auto'?(item.kind==='video'?'veo':'classic'):key;item.base=presetFor(use,item.w,item.h);item.settings={...defaultSettings(),gain:item.base.gain};item.preset=key;}
function sync(){if(!current)return;const s=current.settings;$('preset').value=current.preset;$('gain').value=Math.round(s.gain*100);$('size').value=Math.round(s.scale*100);
 const range=Math.max(40,Math.round(Math.min(current.w,current.h)*.35));for(const id of ['offsetX','offsetY']){$(id).min=-range;$(id).max=range;}
 $('offsetX').value=s.dx;$('offsetY').value=s.dy;labels();$('exportName').textContent=current.name;$('exportDetails').textContent=current.w+' × '+current.h+(current.kind==='video'?' · '+current.video.duration.toFixed(1)+' sec':' · full size');$('dimensions').textContent=current.w+' × '+current.h+' px';$('match').textContent='● Mask preview';$('videoFrame').hidden=current.kind!=='video';
 $('qualityWrap').hidden=true;$('format').replaceChildren();for(const [val,label] of (current.kind==='video'?[['video/mp4','MP4 · H.264']]:[['image/png','PNG · lossless encoding'],['image/jpeg','JPEG · compact'],['image/webp','WebP · compact']])){$('format').add(new Option(label,val));}
}
function labels(){$('gainVal').textContent=$('gain').value+'%';$('sizeVal').textContent=$('size').value+'%';$('xVal').textContent=$('offsetX').value+' px';$('yVal').textContent=$('offsetY').value+' px';$('qualityVal').textContent=$('quality').value+'%';}
function setView(){const n=Number($('split').value);after.style.clipPath=view==='before'?'inset(0 0 0 100%)':view==='after'?'inset(0)':'inset(0 0 0 '+n+'%)';$('divider').style.left=n+'%';$('divider').hidden=view!=='compare';$('beforeBadge').hidden=view==='after';$('afterBadge').hidden=view==='before';$('split').hidden=view!=='compare';document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));}
function fit(){if(!current?.ready)return;const container=$('canvasWrap').clientWidth||640;const w=Math.min(container,560*current.w/current.h,current.w);
 stage.style.setProperty('--media-w',Math.floor(w)+'px');stage.style.setProperty('--ratio',current.w/current.h);}
function drawSource(item){before.width=after.width=item.w;before.height=after.height=item.h;bctx.drawImage(item.kind==='video'?item.video:item.bitmap,0,0,item.w,item.h);}
async function render(){const token=++renderToken,item=current;if(!item?.ready)return;const box=boxFor(item.base,item.w,item.h,item.settings);await alphaFor(box.size);if(token!==renderToken||item!==current)return;actx.clearRect(0,0,item.w,item.h);actx.drawImage(before,0,0);await processRegion(actx,box);if(token!==renderToken)return;const elem=$('maskBox');elem.hidden=!$('showBox').checked;Object.assign(elem.style,{left:box.x/item.w*100+'%',top:box.y/item.h*100+'%',width:box.size/item.w*100+'%',height:box.size/item.h*100+'%'});setView();drawLoupe(box);}
function drawLoupe(box){
 if(!loupeOpen||!current?.ready)return;
 const pad=Math.max(4,Math.round(box.size*.45)),size=Math.min(Math.min(current.w,current.h),box.size+2*pad);
 const x=Math.max(0,Math.min(current.w-size,box.x-pad)),y=Math.max(0,Math.min(current.h-size,box.y-pad));
 for(const [id,source] of [['loupeBefore',before],['loupeAfter',after]]){const c=$(id);c.width=c.height=200;const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(source,x,y,size,size,0,0,200,200);}
}
$('zoomToggle').onclick=()=>{loupeOpen=!loupeOpen;$('loupe').hidden=!loupeOpen;$('zoomToggle').setAttribute('aria-expanded',String(loupeOpen));$('zoomToggle').textContent=loupeOpen?'Close mask detail ×':'Inspect mask detail ↗';if(current?.ready)drawLoupe(boxFor(current.base,current.w,current.h,current.settings));};
function rerender(){clearTimeout(timer);timer=setTimeout(()=>render().catch(e=>status(e.message,'error')),25);}
async function prepare(item){
 if(item.ready)return;
 if(item.kind==='image'){
  item.bitmap=await createImageBitmap(item.file);item.w=item.bitmap.width;item.h=item.bitmap.height;dimensions(item.w,item.h);
 }else{
  const video=document.createElement('video');video.preload='auto';video.muted=true;video.playsInline=true;item.url=URL.createObjectURL(item.file);video.src=item.url;
  await new Promise((resolve,reject)=>{video.onloadeddata=resolve;video.onerror=()=>reject(new Error('Video could not be decoded by this browser.'));setTimeout(()=>reject(new Error('Video preview timed out.')),18000);});
  item.video=video;item.w=video.videoWidth;item.h=video.videoHeight;dimensions(item.w,item.h);
 }
 item.ready=true;pickPreset(item,item.kind==='video'?'veo':'classic');
}
async function select(item){
 if(aborter)return;let token=++loadToken;current=item;queue();status('Reading local media…');
 try{await prepare(item);if(token!==loadToken)return;sync();drawSource(item);$('empty').hidden=true;$('canvasWrap').hidden=false;fit();if(item.kind==='video'){$('seek').max=item.video.duration||1;$('seek').value=item.video.currentTime;$('seekVal').textContent=item.video.currentTime.toFixed(2)+'s';}
 await render();status('Preview the mask; adjust if needed. Download only when you are happy with the comparison.');enable();}
 catch(e){item.ready=false;status(e.message||String(e),'error');$('canvasWrap').hidden=true;$('empty').hidden=false;enable();}
}
async function addFiles(files){if(aborter)return;const valid=[...files].filter(f=>/^image\/(png|jpeg|webp)$|^video\/(mp4|webm|quicktime)$/.test(f.type)||/\.(png|jpe?g|webp|mp4|webm|mov)$/i.test(f.name));if(!valid.length){status('Choose a PNG, JPEG, WebP, MP4, WebM or MOV file.','error');return;}
 const fresh=valid.slice(0,20).map(file=>({file,name:file.name,kind:/^video\//.test(file.type)||/\.(mp4|webm|mov)$/i.test(file.name)?'video':'image'}));items.push(...fresh);await select(fresh[0]);}
function cleanItem(i){i.bitmap?.close();if(i.url)URL.revokeObjectURL(i.url);i.video?.pause();}
function clear(){loadToken++;renderToken++;for(const i of items)cleanItem(i);items=[];current=null;before.width=after.width=1;$('files').value='';$('canvasWrap').hidden=true;$('empty').hidden=false;$('videoFrame').hidden=true;$('dimensions').textContent='No file selected';$('exportName').textContent='No media selected';$('exportDetails').textContent='Ready when you are.';$('match').textContent='● Ready';status('Choose a file to begin.');queue();}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function nameFor(item,mime){return item.name.replace(/\.[^.]+$/,'')+'-clearlayer.'+ext[mime];}
async function exportImage(item,mime,quality){
 await prepare(item);const c=document.createElement('canvas');c.width=item.w;c.height=item.h;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(item.bitmap,0,0);await processRegion(ctx,boxFor(item.base,item.w,item.h,item.settings));
 const blob=await new Promise(r=>c.toBlob(r,mime,quality));if(!blob||blob.type!==mime)throw new Error('Browser cannot export this image format. Try PNG.');c.width=1;return blob;
}
function busy(flag){if(flag){aborter=new AbortController();$('progress').hidden=false;$('progress').value=0;$('cancel').hidden=false;}else{aborter=null;$('progress').hidden=true;$('cancel').hidden=true;}queue();}
async function doExport(){if(!current?.ready||aborter)return;const item=current,mime=$('format').value;busy(true);status('Preparing local export…');
 try{let blob;if(item.kind==='image'){blob=await exportImage(item,mime,Number($('quality').value)/100);}else{const {renderVideo}=await import('./video.js');blob=await renderVideo(item.file,boxFor(item.base,item.w,item.h,item.settings),{width:item.w,height:item.h,signal:aborter.signal,onProgress:p=>{$('progress').value=p;status('Encoding locally · '+Math.round(p*100)+'%');}});}
 if(!aborter.signal.aborted){download(blob,nameFor(item,mime));status('Export ready · '+(blob.size/1048576).toFixed(2)+' MB.');}else status('Export cancelled.');
 }catch(e){status(e.name==='AbortError'?'Export cancelled.':e.message||String(e),e.name==='AbortError'?'':'error');}finally{busy(false);}
}
// Minimal store-only ZIP writer for image queue: no third-party dependency.
let table;function crc(bytes){table??=Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});let c=0xffffffff;for(const n of bytes)c=table[(c^n)&255]^(c>>>8);return(c^0xffffffff)>>>0;}
async function zipFiles(files){let offset=0;const local=[],central=[];const enc=new TextEncoder();let count=0;for(const f of files){const b=new Uint8Array(await f.blob.arrayBuffer()),name=enc.encode(f.name),check=crc(b);const h=new Uint8Array(30+name.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,check,true);v.setUint32(18,b.length,true);v.setUint32(22,b.length,true);v.setUint16(26,name.length,true);h.set(name,30);local.push(h,b);
 const ch=new Uint8Array(46+name.length),cv=new DataView(ch.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint32(16,check,true);cv.setUint32(20,b.length,true);cv.setUint32(24,b.length,true);cv.setUint16(28,name.length,true);cv.setUint32(42,offset,true);ch.set(name,46);central.push(ch);offset+=h.length+b.length;count++;}
 const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,count,true);e.setUint16(10,count,true);e.setUint32(12,central.reduce((a,b)=>a+b.length,0),true);e.setUint32(16,offset,true);return new Blob([...local,...central,end],{type:'application/zip'});}
async function batch(){if(aborter)return;const list=items.filter(i=>i.kind==='image');if(list.length<2)return;busy(true);try{const outputs=[],seen=new Set();for(let index=0;index<list.length;index++){if(aborter.signal.aborted)throw new DOMException('Cancelled','AbortError');const i=list[index];let name=nameFor(i,'image/png');if(seen.has(name))name=(index+1)+'-'+name;seen.add(name);status('Processing '+(index+1)+' / '+list.length+' locally…');outputs.push({name,blob:await exportImage(i,'image/png',1)});$('progress').value=(index+1)/list.length*.9;}
 if(!aborter.signal.aborted){download(await zipFiles(outputs),'clearlayer-images.zip');status('Image queue ZIP is ready.');}}catch(e){status(e.name==='AbortError'?'Batch cancelled.':e.message,'error');}finally{busy(false);}}
async function scan(){const item=current;if(!item?.ready||aborter)return;status('Scanning compatible corner and inset masks…');try{const result=await detect(bctx,item.w,item.h,item.kind);if(item!==current)return;const b=result.box;if(result.score<.40){$('match').textContent='● Low confidence';status('No confident sparkle match. Nothing changed; choose a preset and inspect before exporting.','warn');return;}item.preset=b.key;item.base=b.base;item.settings={gain:b.gain,scale:b.scale,dx:b.dx,dy:b.dy};sync();$('match').textContent='● Suggested match '+Math.round(result.score*100)+'%';await render();status('Suggested alignment found. Check the preview; adjust strength and position manually.');}catch(e){status(e.message,'error');}}
async function demo(){if(aborter)return;const c=document.createElement('canvas');c.width=1200;c.height=800;const ctx=c.getContext('2d');
 const g=ctx.createLinearGradient(0,0,0,800);g.addColorStop(0,'#86b6c8');g.addColorStop(.63,'#ecd498');g.addColorStop(1,'#1c5268');ctx.fillStyle=g;ctx.fillRect(0,0,1200,800);
 ctx.fillStyle='#f8e7ab';ctx.beginPath();ctx.arc(910,194,88,0,Math.PI*2);ctx.fill();const shape=(color,coords)=>{ctx.fillStyle=color;ctx.beginPath();coords.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();};
 shape('#729590',[[0,580],[220,240],[400,480],[620,100],[860,540],[1050,280],[1200,530],[1200,800],[0,800]]);shape('#dce5db',[[620,100],[525,245],[620,208],[697,250]]);shape('#254f61',[[0,585],[340,430],[560,560],[790,375],[1030,565],[1200,430],[1200,800],[0,800]]);shape('#306c7b',[[0,660],[350,590],[630,650],[930,620],[1200,660],[1200,800],[0,800]]);ctx.strokeStyle='#92b9b7';ctx.globalAlpha=.45;for(let i=0;i<35;i++){const y=650+i*4,x=(i*137)%1000;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+40+i*3,y);ctx.stroke();}ctx.globalAlpha=1;
 const box=presetFor('classic',c.width,c.height),alpha=await alphaFor(box.size),p=ctx.getImageData(box.x,box.y,box.size,box.size);blendPixels(p.data,alpha,1);ctx.putImageData(p,box.x,box.y);const blob=await new Promise(r=>c.toBlob(r));await addFiles([new File([blob],'ClearLayer-demo.png',{type:'image/png'})]);$('studio').scrollIntoView({behavior:'smooth'});}
$('files').addEventListener('change',e=>{addFiles(e.target.files);e.target.value='';});const drop=$('drop');for(const e of ['dragenter','dragover'])drop.addEventListener(e,event=>{event.preventDefault();drop.classList.add('drag');});for(const e of ['dragleave','drop'])drop.addEventListener(e,event=>{event.preventDefault();drop.classList.remove('drag');});drop.addEventListener('drop',e=>addFiles(e.dataTransfer.files));
$('clear').onclick=clear;$('demo').onclick=demo;$('heroDemo').onclick=demo;$('detect').onclick=scan;$('export').onclick=doExport;$('batch').onclick=batch;$('cancel').onclick=()=>aborter?.abort();$('reset').onclick=()=>{if(!current)return;pickPreset(current,current.preset);sync();rerender();};$('preset').onchange=()=>{if(!current)return;pickPreset(current,$('preset').value);sync();rerender();if(current.preset==='auto')scan();};for(const id of ['gain','size','offsetX','offsetY'])$(id).oninput=()=>{labels();if(!current)return;current.settings={gain:Number($('gain').value)/100,scale:Number($('size').value)/100,dx:Number($('offsetX').value),dy:Number($('offsetY').value)};rerender();};$('showBox').onchange=rerender;$('quality').oninput=labels;$('format').onchange=()=>$('qualityWrap').hidden=!['image/jpeg','image/webp'].includes($('format').value);
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;setView();});$('split').oninput=setView;const move=e=>{const r=stage.getBoundingClientRect();$('split').value=String(Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)));setView();};stage.onpointerdown=e=>{if(view!=='compare')return;drag=true;stage.setPointerCapture(e.pointerId);move(e);};stage.onpointermove=e=>{if(drag)move(e);};stage.onpointerup=stage.onpointercancel=()=>{drag=false;};
$('seek').oninput=()=>{const i=current;if(!i?.video||aborter)return;$('seekVal').textContent=Number($('seek').value).toFixed(2)+'s';i.video.currentTime=Number($('seek').value);i.video.onseeked=()=>{if(i===current){drawSource(i);rerender();}};};window.addEventListener('resize',fit);document.addEventListener('paste',e=>{const files=[...e.clipboardData.files];if(files.length)addFiles(files);});enable();labels();setView();
