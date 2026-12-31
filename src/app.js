import {presetFor,boxFor,alphaFor,processRegion,blendPixels,invertPixels} from './engine.js';
// Matching is needed only after a user selects a file. Keep it off the initial request chain.
let matcherModule,videoModule;
async function loadVideoModule(){
 try{videoModule??=await import('./video.js?v=75');return videoModule;}
 catch(cause){const detail=cause.message||String(cause);if(/requested module|does not provide an export|failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module/i.test(detail))throw new Error('Editor update could not load. Reload the page and choose your video again.',{cause});throw cause;}
}
async function calibratePreview(item){
 if(item.kind!=='video'||item.calibration!==undefined||item.removed||typeof VideoDecoder==='undefined')return;
 item.previewController?.abort();const controller=new AbortController();item.previewController=controller;
 try{const api=await loadVideoModule();const result=await api.calibrateVideoPreview(item.file,item.w,item.h,controller.signal);if(!controller.signal.aborted&&!item.removed)item.calibration=result;}catch{}finally{if(item.previewController===controller)item.previewController=null;}
}
async function createVideoMatcher(...args){matcherModule??=await import('./video-match.js?v=68');return matcherModule.createVideoMatcher(...args);}
function constrainFlatEdge(...args){return matcherModule.constrainFlatEdge(...args);}
import {cropBox,videoOutputSize} from './crop.js?v=53';
import {zipFiles,download} from './zip.js';
import {initSponsor,maybeOfferSponsor} from './sponsor.js?v=31';
import {videoLimits,videoLimitText,validateVideoLimits} from './video-limits.js?v=55';
import {mediaLimits} from './media-limits.js?v=75';
import {stableVideoSource} from './local-video-source.js?v=1';
const $=id=>document.getElementById(id);
const before=$('beforeCanvas'),after=$('afterCanvas'),stage=$('stage');
const bctx=before.getContext('2d',{willReadFrequently:true}),actx=after.getContext('2d',{willReadFrequently:true});
let loupeOpen=false;
let items=[],current=null,view='compare',drag=false,renderToken=0,loadToken=0,aborter=null,timer=null;
let currentMode=location.hash==='#video'||(location.hash!=='#image'&&document.body.classList.contains('video-page'))?'video':'image';
const modeQueues={image:{items:[],current:null},video:{items:[],current:null}};
let previousBox=null,loading=false,scanToken=0;
const MAX_QUEUE=2;
const deepSupported=item=>item?.kind==='video'&&item.preset==='auto'&&!isCrop(item)&&item.settings?.gain===1;
const deepActive=item=>!!(item?.deepOverlap&&deepSupported(item));
const queueLimit=()=>items.some(deepActive)?1:MAX_QUEUE;
const mobileDevice=navigator.userAgentData?.mobile||/Android|iPhone|iPad/i.test(navigator.userAgent);
const defaultVideoQuality='fast';
let wakeLock=null,exportStarted=0,exportPct=0,exportPhase='';
const maxPixels=40e6,defaultSettings=()=>({gain:1,scale:1,dx:0,dy:0});
const cropNames=['Top','Right','Bottom','Left'];
const isCrop=item=>item?.method==='crop';
const getCrop=item=>cropBox(item.w,item.h,item.crop||{},item.kind==='video');
const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','video/mp4':'mp4'};
function status(msg,kind=''){ $('status').textContent=msg;$('status').dataset.kind=kind;const out=$('deskStatus');if(out){out.textContent=kind&&(items.length===0||!current?.ready)?msg:'';out.dataset.kind=kind;} }
function primaryDownloadLabel(){if(items.length===2)return current?.kind==='video'?'Download 2 MP4s':'Download 2 images';return current?.kind==='video'?(deepActive(current)?'Deep repair & download MP4':'Download MP4'):current?.preset==='auto'&&!current?.autoConfidence?'Download copy':'Download cleaned file';}
function enable(){refreshBatchResults();if(current)$('export').textContent=primaryDownloadLabel();const ready=!!current?.ready&&!aborter&&!loading;if($('playPreview'))$('playPreview').disabled=!ready;if($('closeWorkspace'))$('closeWorkspace').disabled=!!aborter;$('export').disabled=!ready;$('detect').disabled=!ready;$('batch').disabled=!ready||items.length<2||items.some(deepActive);$('clear').disabled=!!aborter||items.length===0;$('emptyUpload').disabled=!!aborter||items.length>=queueLimit();$('files').disabled=!!aborter||items.length>=queueLimit();$('queueCount').textContent=items.length+' / '+queueLimit();$('deskCount').textContent=items.length;$('deskPercent').textContent=Math.round(items.length/queueLimit()*100)+'%';document.body.style.setProperty('--desk-fill',items.length/queueLimit()*360+'deg');for(const id of ['preset','gain','size','offsetX','offsetY','reset','format','quality','videoQuality','seek'])$(id).disabled=!ready;for(const id of ['size','offsetX','offsetY'])$(id).disabled=!ready||autoVideo(current);for(const id of ['editMethod','stripMeta','cropCorner',...cropNames.map(n=>'crop'+n)])$(id).disabled=!ready;for(const id of ['demo','heroDemo'])$(id).disabled=!!aborter||items.length>=queueLimit();updateDeepControl(ready);}
function updateDeepControl(ready){const wrap=$('deepRepairWrap'),control=$('deepRepair'),help=$('deepRepairHelp');if(!wrap||!control)return;wrap.hidden=current?.kind!=='video'||!current?.ready;if(!deepSupported(current)&&current)current.deepOverlap=false;control.checked=deepActive(current);control.disabled=!ready||!deepSupported(current)||items.length!==1;help.textContent=items.length>1?'Remove one video to enable deep repair.':!deepSupported(current)?'Choose adaptive overlay and 100% strength to enable this option.':'For stubborn double marks anywhere in the clip. Analyzes first, then encodes; one video only. The preview is approximate until export.';}
function queue(){document.body.classList.toggle('has-files',items.length>0);const q=$('queue');q.replaceChildren();for(const item of items){const row=document.createElement('div');row.className='queue-row';const b=document.createElement('button');const tile=document.createElement('span');tile.className='file-tile '+(item.kind==='video'?'file-video':'file-image');if(item.thumb){const img=document.createElement('img');img.src=item.thumb;img.alt='';tile.append(img);}else{tile.textContent=item.kind==='video'?'▷':'▧';}const details=document.createElement('span');details.className='file-details';const title=document.createElement('strong');title.textContent=item.name;const meta=document.createElement('small');meta.textContent=(item.file.size/1048576).toFixed(2)+' MB · '+(item.ready?item.w+' × '+item.h:item.kind==='video'?'Video':'Image');details.append(title,meta);b.append(tile,details);b.title=item.name;b.setAttribute('aria-current',String(item===current));b.disabled=!!aborter;b.addEventListener('click',()=>select(item));const remove=document.createElement('button');remove.textContent='×';remove.className='queue-remove';remove.setAttribute('aria-label','Remove '+item.name);remove.disabled=!!aborter;remove.onclick=()=>{if(items.length===1){clear();return;}items=items.filter(x=>x!==item);if(current===item){cleanItem(item);select(items[0]);}else{cleanItem(item);queue();}};row.append(b,remove);q.append(row);}enable();}
function dimensions(w,h){if(!w||!h||w*h>maxPixels)throw new Error('Image is too large for this browser (40 megapixel safety limit) or could not be decoded.');}
const autoVideo=item=>item?.kind==='video'&&item.preset==='auto';
function pickPreset(item,key){const use=key==='auto'?(item.kind==='video'?'veo':'classic'):key;item.base=presetFor(use,item.w,item.h);item.settings={...defaultSettings(),gain:key==='auto'?(item.kind==='video'?1:0):item.base.gain};item.preset=key;}
async function setImageAuto(item,ctx){
 if(item.removed)return false;pickPreset(item,'auto');item.autoConfidence=null;if(Math.min(item.w,item.h)<24)return false;
 const matcher=await createVideoMatcher(item.w,item.h,{rescue:false});
 const found=matcher.find(ctx);
 if(found&&found.gain>0&&found.score>=.88){
  item.base={x:found.x,y:found.y,size:found.size,gain:found.gain,key:'auto'};
  item.settings={...defaultSettings(),gain:found.gain};item.autoConfidence=found.score;return true;
 }
 return false;
}
function imageAutoMessage(item){return item.autoConfidence?'Detected a compatible overlay. Review the before/after preview before downloading.':'No confident sparkle match. Preview unchanged; use Advanced settings only if you recognize a visible mark.';}
function sync(){if(!current)return;const s=current.settings;$('editMethod').value=current.method||'overlay';$('stripMeta').checked=!!current.stripMeta;for(const n of cropNames)$('crop'+n).value=current.crop?.[n.toLowerCase()]||0;syncMethod();const presetLabels=current.kind==='video'?{auto:'Gemini Omni & Flow (adaptive)',classic:'Classic corner (fixed)',inset:'Gemini inset',veo:'Veo / Flow (inset)',videoCorner:'Standard sparkle (corner)'}:{auto:'Gemini / Nano Banana (adaptive)',classic:'Classic corner (fixed)',inset:'Gemini inset sparkle',veo:'Veo / Flow inset',videoCorner:'Standard video corner'};for(const option of $('preset').options)option.textContent=presetLabels[option.value]||option.textContent;$('preset').value=current.preset;$('gain').value=Math.round(s.gain*100);$('size').value=Math.round(s.scale*100);
 const range=Math.max(40,Math.round(Math.min(current.w,current.h)*.35));for(const id of ['offsetX','offsetY']){$(id).min=-range;$(id).max=range;}
 $('offsetX').value=s.dx;$('offsetY').value=s.dy;labels();$('export').textContent=primaryDownloadLabel();$('exportName').textContent=current.name;$('workspaceFile').textContent=current.name;$('workspaceDims').textContent=current.w+' × '+current.h+' px';$('exportDetails').textContent=current.w+' × '+current.h+(current.kind==='video'?' · '+current.video.duration.toFixed(1)+' sec':' · full size');$('dimensions').textContent=current.w+' × '+current.h+' px';$('match').textContent=current.preset==='auto'&&current.kind==='image'?(current.autoConfidence?'Auto match '+current.autoConfidence.toFixed(2):'No confident match · unchanged'):'Mask preview';$('videoFrame').hidden=current.kind!=='video';
 $('videoQualityWrap').hidden=current.kind!=='video';$('format').replaceChildren();for(const [val,label] of (current.kind==='video'?[['video/mp4','MP4 · H.264']]:[['image/png','PNG · lossless encoding'],['image/jpeg','JPEG · compact'],['image/webp','WebP · compact']])){$('format').add(new Option(label,val));}
 $('format').value=current.format||(current.kind==='video'?'video/mp4':'image/png');$('quality').value=current.quality??95;$('videoQuality').value=current.videoQuality||defaultVideoQuality;$('qualityWrap').hidden=!['image/jpeg','image/webp'].includes($('format').value);labels();syncMethod();
}
function syncMethod(){const crop=isCrop(current);$('overlayControls').hidden=crop;$('cropControls').hidden=!crop;$('zoomToggle').hidden=crop;if(crop){$('loupe').hidden=true;loupeOpen=false;$('zoomToggle').setAttribute('aria-expanded','false');$('zoomToggle').textContent='Inspect corner';}$('exportHint').textContent=crop?'Crop changes dimensions':'Keep original resolution';for(const n of cropNames)$('crop'+n+'Val').textContent=$('crop'+n).value+'%';if(current?.ready&&crop){const b=getCrop(current);$('exportDetails').textContent=b.width+' × '+b.height+' output pixels';}if(current?.kind==='video'&&current.ready){const b=crop?getCrop(current):{width:current.w,height:current.h};const out=videoOutputSize(b.width,b.height,current.videoQuality||defaultVideoQuality);$('exportDetails').textContent=out.width+' × '+out.height+' output pixels';if(current.videoQuality==='quick')$('exportHint').textContent='Quick output · '+out.width+' × '+out.height;}}
function labels(){$('gainVal').textContent=$('gain').value+'%';$('sizeVal').textContent=$('size').value+'%';$('xVal').textContent=$('offsetX').value+' px';$('yVal').textContent=$('offsetY').value+' px';$('qualityVal').textContent=$('quality').value+'%';}
function setView(){const n=Number($('split').value);after.style.clipPath=view==='before'?'inset(0 0 0 100%)':view==='after'?'inset(0)':'inset(0 0 0 '+n+'%)';$('divider').style.left=n+'%';$('divider').hidden=view!=='compare';$('beforeBadge').hidden=view==='after';$('afterBadge').hidden=view==='before';$('split').hidden=view!=='compare';document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));}
function fit(){if(!current?.ready)return;const container=$('canvasWrap').clientWidth||640;const w=Math.min(container,580*current.w/current.h);
 stage.style.setProperty('--media-w',Math.floor(w)+'px');stage.style.setProperty('--ratio',current.w/current.h);}
function drawSource(item){before.width=after.width=item.w;before.height=after.height=item.h;bctx.drawImage(item.kind==='video'?item.video:item.bitmap,0,0,item.w,item.h);actx.drawImage(before,0,0);previousBox=null;}
async function render(){const token=++renderToken,item=current;if(!item?.ready)return;if(isCrop(item)){const b=getCrop(item);actx.drawImage(before,0,0);previousBox=null;$('maskBox').hidden=true;const c=$('cropBox');c.hidden=false;Object.assign(c.style,{left:100*b.x/item.w+'%',top:100*b.y/item.h+'%',width:100*b.width/item.w+'%',height:100*b.height/item.h+'%'});$('match').textContent='Crop '+b.width+' × '+b.height;syncMethod();setView();return;}$('cropBox').hidden=true;let box=boxFor(item.base,item.w,item.h,item.settings);if(autoVideo(item)){item.matcher??=await createVideoMatcher(item.w,item.h);if(token!==renderToken||item!==current)return;const found=item.settings.gain>0?(videoModule?.matchCalibrationPreview(bctx,item.w,item.h,item.calibration)||item.matcher.find(bctx)):null;box=found?{...found,gain:found.gain*item.settings.gain}:{...box,gain:0};$('match').textContent=found?'Auto match '+found.score.toFixed(2):'Preview uncertain · export checks clip';}const mask=await alphaFor(box.size);if(token!==renderToken||item!==current)return;if(previousBox){const {x,y,size}=previousBox;actx.putImageData(bctx.getImageData(x,y,size,size),x,y);}const patch=bctx.getImageData(box.x,box.y,box.size,box.size);invertPixels(patch.data,mask,box.gain);if(autoVideo(item)&&box.score>.975&&item.settings.gain===1)constrainFlatEdge(patch.data,mask);actx.putImageData(patch,box.x,box.y);previousBox=box;const elem=$('maskBox');elem.hidden=!$('showBox').checked||box.gain===0;Object.assign(elem.style,{left:box.x/item.w*100+'%',top:box.y/item.h*100+'%',width:box.size/item.w*100+'%',height:box.size/item.h*100+'%'});setView();drawLoupe(box);}
function drawLoupe(box){
 if(!loupeOpen||!current?.ready||isCrop(current))return;
 const pad=Math.max(4,Math.round(box.size*.45)),size=Math.min(Math.min(current.w,current.h),box.size+2*pad);
 const x=Math.max(0,Math.min(current.w-size,box.x-pad)),y=Math.max(0,Math.min(current.h-size,box.y-pad));
 for(const [id,source] of [['loupeBefore',before],['loupeAfter',after]]){const c=$(id);c.width=c.height=200;const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(source,x,y,size,size,0,0,200,200);}
}
$('zoomToggle').onclick=()=>{loupeOpen=!loupeOpen;$('loupe').hidden=!loupeOpen;$('zoomToggle').setAttribute('aria-expanded',String(loupeOpen));$('zoomToggle').textContent=loupeOpen?'Close detail':'Inspect corner';if(current?.ready)drawLoupe(previousBox||boxFor(current.base,current.w,current.h,current.settings));};
function rerender(){refreshBatchResults();clearTimeout(timer);timer=setTimeout(()=>render().catch(e=>status(e.message,'error')),12);}
async function prepare(item){
 if(item.ready)return;
 if(item.loadingPromise)return item.loadingPromise;
 item.loadingPromise=(async()=>{
  let bitmap=null,video=null,url=null;
  try{
   if(item.removed)throw new DOMException('File removed','AbortError');
   if(item.kind==='image'&&item.file.size>mediaLimits().imageBytes)throw new Error('Image safety limit: '+mediaLimits().imageMiB+' MB on this device. Try a smaller file or a higher-memory device.');
   if(item.kind==='video'&&item.file.size>videoLimits().inputBytes)throw new Error('Choose a video '+videoLimitText()+'.');
   if(item.kind==='image'){
    bitmap=await createImageBitmap(item.file);dimensions(bitmap.width,bitmap.height);
    if(item.removed)throw new DOMException('File removed','AbortError');
    item.bitmap=bitmap;item.w=bitmap.width;item.h=bitmap.height;bitmap=null;
   }else{
    if(!item.localCopy){item.file=await stableVideoSource(item.file,mobileDevice);item.localCopy=true;}
    video=document.createElement('video');video.preload='auto';video.muted=true;video.playsInline=true;url=URL.createObjectURL(item.file);
    await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>finish(new Error('Video preview timed out.')),18000);function finish(error){clearTimeout(timeout);video.onloadeddata=video.onerror=null;error?reject(error):resolve();}video.onloadeddata=()=>finish();video.onerror=()=>finish(new Error('Video could not be decoded by this browser.'));video.src=url;});
    dimensions(video.videoWidth,video.videoHeight);
    validateVideoLimits(item.file,video.duration);
    if(item.removed)throw new DOMException('File removed','AbortError');
    item.video=video;item.url=url;item.w=video.videoWidth;item.h=video.videoHeight;video=null;url=null;
   }
   try{const q=document.createElement('canvas');q.width=96;q.height=72;const qctx=q.getContext('2d'),size=Math.max(96/item.w,72/item.h);qctx.drawImage(item.kind==='video'?item.video:item.bitmap,(96-item.w*size)/2,(72-item.h*size)/2,item.w*size,item.h*size);item.thumb=q.toDataURL('image/jpeg',.72);}catch{}item.method='overlay';item.crop={top:0,right:0,bottom:0,left:0};item.stripMeta=false;pickPreset(item,'auto');
   if(item.kind==='image'){
    const scanCanvas=document.createElement('canvas');scanCanvas.width=item.w;scanCanvas.height=item.h;const scanCtx=scanCanvas.getContext('2d',{willReadFrequently:true});
    scanCtx.drawImage(item.bitmap,0,0,item.w,item.h);
    try{await setImageAuto(item,scanCtx);}catch{pickPreset(item,'auto');item.autoConfidence=null;}finally{scanCanvas.width=scanCanvas.height=1;}
   }
   if(item.removed)throw new DOMException('File removed','AbortError');item.ready=true;
  }finally{bitmap?.close();if(video){video.pause();video.removeAttribute('src');video.load();}if(url)URL.revokeObjectURL(url);}
 })();
 try{await item.loadingPromise;}finally{item.loadingPromise=null;}
}
async function select(item){
 if(aborter||item.removed)return;current?.previewController?.abort();pausePreview(current);$('progressWrap').hidden=true;$('recoverExport').hidden=true;$('recoverExport').onclick=null;let token=++loadToken;renderToken++;scanToken++;current=item;loading=true;queue();status('Reading local media…');
 $('canvasWrap').hidden=true;$('cropBox').hidden=true;$('empty').hidden=false;$('videoFrame').hidden=true;$('videoQualityWrap').hidden=true;$('qualityWrap').hidden=true;$('dimensions').textContent='Loading…';
 try{await prepare(item);if(token!==loadToken||item.removed)return;sync();drawSource(item);$('empty').hidden=true;$('canvasWrap').hidden=false;fit();if(item.kind==='video'){$('seek').max=item.video.duration||1;$('seek').value=item.video.currentTime;$('seekVal').textContent=item.video.currentTime.toFixed(2)+'s';}
 if(!isCrop(item)){loupeOpen=true;$('loupe').hidden=false;$('zoomToggle').setAttribute('aria-expanded','true');$('zoomToggle').textContent='Close detail';}if(autoVideo(item)&&item.calibration===undefined){status('Checking the overlay across the clip…');await calibratePreview(item);if(token!==loadToken||item.removed)return;}await render();if(token===loadToken){
 if(item.kind==='video'&&(typeof VideoEncoder==='undefined'||typeof VideoDecoder==='undefined'))status('Video preview is available. MP4 export requires WebCodecs in a compatible desktop browser.','warn');
 else if(item.kind==='video'&&(navigator.deviceMemory&&navigator.deviceMemory<=4)&&item.file.size>100*1048576)status('Large video on this device. Fast or Quick encoding reduces memory and processing time; keep the tab open.','warn');
 else if(isCrop(item))status('Shaded area is discarded on export.');
 else if(autoVideo(item))status('Preview and export use the same stable overlay check. Uncertain frames remain unchanged; deep repair adds a second-mark scan.');
 else if(item.preset==='auto')status(imageAutoMessage(item),item.autoConfidence?'':'warn');
 else status('Review the correction before downloading.');
 $('studio').scrollIntoView({behavior:'smooth',block:'start'});
 }}
 catch(e){if(token!==loadToken)return;item.ready=false;status(e.message||String(e),'error');$('canvasWrap').hidden=true;$('empty').hidden=false;$('dimensions').textContent='Unable to open file';$('exportName').textContent='File unavailable';$('exportDetails').textContent='Remove this file and choose a supported one.';}
 finally{if(token===loadToken){loading=false;queue();}}
}
async function addFiles(files){if(aborter)return;if(items.length>=queueLimit()){status(items.some(deepActive)?'Deep repair accepts one video. Turn off deep repair to add another.':'Two-file limit reached. Clear the queue to add more media.','warn');return;}const kindOf=f=>/^video\//.test(f.type)||/\.(mp4|webm|mov)$/i.test(f.name)?'video':'image';const valid=[...files].filter(f=>(/^image\/(png|jpeg|webp)$|^video\/(mp4|webm|quicktime)$/.test(f.type)||/\.(png|jpe?g|webp|mp4|webm|mov)$/i.test(f.name))&&kindOf(f)===currentMode);if(!valid.length){status(currentMode==='video'?'Choose MP4, WebM or MOV in Video Remover.':'Choose PNG, JPEG or WebP in Image Remover.','error');return;}
 const slots=queueLimit()-items.length;const fresh=valid.slice(0,slots).map(file=>({file,name:file.name,kind:/^video\//.test(file.type)||/\.(mp4|webm|mov)$/i.test(file.name)?'video':'image'}));items.push(...fresh);await select(fresh[0]);if(valid.length>slots)status('Added '+slots+' file(s). Maximum two media files per batch.','warn');}
function cleanItem(i){i.previewController?.abort();i.calibration=undefined;i.cachedOutput=null;pausePreview(i);i.removed=true;i.bitmap?.close();if(i.video){i.video.pause();i.video.onseeked=null;i.video.removeAttribute('src');i.video.load();}if(i.url)URL.revokeObjectURL(i.url);i.ready=false;}
function clear(){$('batchResults').replaceChildren();$('batchResults').hidden=true;$('progressWrap').hidden=true;$('recoverExport').hidden=true;$('recoverExport').onclick=null;pausePreview(current);loadToken++;renderToken++;scanToken++;clearTimeout(timer);loading=false;for(const i of items)cleanItem(i);items=[];current=null;before.width=after.width=1;$('files').value='';$('canvasWrap').hidden=true;$('cropBox').hidden=true;$('empty').hidden=false;$('videoFrame').hidden=true;$('videoQualityWrap').hidden=true;$('qualityWrap').hidden=true;$('dimensions').textContent='No file selected';$('exportName').textContent='No media selected';$('workspaceFile').textContent='No file selected';$('workspaceDims').textContent='';$('exportDetails').textContent='Ready when you are.';$('match').textContent='Ready';status('Choose a file to begin.');queue();}
function nameFor(item,mime){return item.name.replace(/\.[^.]+$/,'')+'-cleaned.'+ext[mime];}
async function exportImage(item,mime,quality){
 await prepare(item);const c=document.createElement('canvas'),crop=isCrop(item)?getCrop(item):null;c.width=crop?.width||item.w;c.height=crop?.height||item.h;const ctx=c.getContext('2d',{willReadFrequently:true});if(crop)ctx.drawImage(item.bitmap,crop.x,crop.y,crop.width,crop.height,0,0,crop.width,crop.height);else{ctx.drawImage(item.bitmap,0,0);await processRegion(ctx,boxFor(item.base,item.w,item.h,item.settings));}
 const blob=await new Promise(r=>c.toBlob(r,mime,quality));if(!blob||blob.type!==mime)throw new Error('Browser cannot export this image format. Try PNG.');c.width=1;return blob;
}
async function maybeStrip(item,blob,mime,signal){
 if(!item.stripMeta)return blob;
 const {cleanMetadata}=await import('./metadata.js?v=75');
 // This is the newly encoded editor MP4, not an unrestricted upload to the
 // standalone metadata tool. Its encoder already enforced the same cap.
 const options=item.kind==='video'&&mime==='video/mp4'?{videoMaxBytes:videoLimits().outputBytes,signal}:{signal};
 return (await cleanMetadata(new File([blob],nameFor(item,mime),{type:mime}),options)).blob;
}
function showProgress(p,phase){
 exportPct=Math.max(exportPct,Math.min(1,p));exportPhase=phase;
 const percent=Math.round(exportPct*100);
 $('progress').value=exportPct;$('progressPercent').textContent=percent+'%';
 $('progressPhase').textContent=phase;$('progress').setAttribute('aria-valuetext',phase+' · '+percent+'%');
 const elapsed=Math.floor((performance.now()-exportStarted)/1000);
 $('progressTime').textContent=elapsed>=1?'Elapsed '+Math.floor(elapsed/60)+':'+String(elapsed%60).padStart(2,'0'):'';
 status(phase+' · '+percent+'%');
}
async function holdScreen(){try{if(!aborter||document.hidden||!navigator.wakeLock||wakeLock)return;const lock=await navigator.wakeLock.request('screen');if(!aborter){await lock.release();return;}wakeLock=lock;lock.addEventListener('release',()=>{if(wakeLock===lock)wakeLock=null;});}catch{}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&aborter)holdScreen();});
function busy(flag){if(flag){$('recoverExport').hidden=true;$('recoverExport').onclick=null;pausePreview(current);renderToken++;clearTimeout(timer);aborter=new AbortController();exportStarted=performance.now();exportPct=0;exportPhase='';$('progressWrap').hidden=false;$('progress').value=0;$('progressWrap').dataset.state='working';$('cancel').hidden=false;showProgress(0,'Preparing');holdScreen();}else{aborter=null;$('cancel').hidden=true;wakeLock?.release().catch(()=>{});wakeLock=null;}queue();}
function exportFailure(e,batch=false){
 const cancelled=e.name==='AbortError'||aborter?.signal.aborted;
 const message=cancelled?(batch?'Batch cancelled.':'Export cancelled.')+(e.encodedVideoRetained?' The completed MP4 is retained; retry or turn off metadata cleanup to download it.':''):e.message||String(e);
 $('progressWrap').dataset.state=cancelled?'cancelled':'error';
 $('progressPhase').textContent=cancelled?'Cancelled':e.encodedBlob?'Metadata cleanup failed':'Export failed';
 $('progressTime').textContent=cancelled?(e.encodedVideoRetained?message:''):message+(!e.encodedBlob&&mobileDevice&&!/network error|local video|selected video|read the selected|requested module|does not provide an export|failed to fetch dynamically imported module|Editor update could not load/i.test(message)?' · Keep the page open and try Fast encoding.':'');
 status(message,cancelled?'':'error');
}
function completeExport(message){
 showProgress(1,'Ready to download');$('progressWrap').dataset.state='complete';status(message);maybeOfferSponsor();
}
// Cache only the most recent completed result per queued file, keyed by all
// output-affecting settings. Re-downloading or packaging it never re-encodes.
function outputMime(item){return item.kind==='video'?'video/mp4':item.format||'image/png';}
function outputKey(item,stripMeta=item.stripMeta){return JSON.stringify([outputMime(item),item.preset,item.base,item.method,item.crop,item.settings,stripMeta,item.videoQuality||defaultVideoQuality,item.quality??95,deepActive(item)]);}
function cachedOutput(item){return item.cachedOutput?.key===outputKey(item)?item.cachedOutput.blob:null;}
function namedResults(list){
 const seen=new Set();
 return list.map((i,index)=>{let name=nameFor(i,outputMime(i));if(seen.has(name))name=(index+1)+'-'+name;seen.add(name);return {item:i,name,blob:cachedOutput(i)};});
}
function refreshBatchResults(){
 const panel=$('batchResults');if(!panel)return;panel.replaceChildren();
 const ready=items.length>1?namedResults(items).filter(f=>f.blob):[];
 panel.hidden=!ready.length;
 for(const f of ready){
  const button=document.createElement('button');button.type='button';button.className='btn outline full';
  button.textContent='Download '+f.name;button.title=f.name;button.disabled=!!aborter;
  button.addEventListener('click',()=>download(f.blob,f.name));
  panel.append(button);
 }
}
async function makeOutput(item,mime,signal,update){
 await prepare(item);
 const key=outputKey(item),cached=cachedOutput(item);
 if(cached){update(.97,'Using completed export');return cached;}
 // A completed unstripped video can be reused when only the metadata step
 // failed, or when the user subsequently enables cleanup. Keep at most one
 // completed full output per item; settings changes invalidate reuse.
 const finishedVideo=item.kind==='video'&&item.stripMeta&&item.cachedOutput?.key===outputKey(item,false)?item.cachedOutput.blob:null;
 item.cachedOutput=null;
 let blob;
 if(finishedVideo){blob=finishedVideo;update(.97,'Using completed video');}
 else if(item.kind==='image')blob=await exportImage(item,mime,(item.quality??95)/100);
 else{
  const {renderVideo}=await loadVideoModule();
  blob=await renderVideo(item.file,boxFor(item.base,item.w,item.h,item.settings),{width:item.w,height:item.h,quality:item.videoQuality||defaultVideoQuality,autoMatch:autoVideo(item),calibration:item.calibration,deepOverlap:deepActive(item),crop:isCrop(item)?getCrop(item):null,signal,onProgress:update});
 }
 if(signal.aborted)throw new DOMException('Cancelled','AbortError');
 if(item.stripMeta)update(.98,'Cleaning metadata');
 try{blob=await maybeStrip(item,blob,mime,signal);}catch(error){
  // The encoder succeeded. Keep that unchanged file separate from a clean
  // result so no failure (or partial plan) can claim metadata was removed.
  if(item.kind==='video')item.cachedOutput={key:outputKey(item,false),blob};
  if(error.name==='AbortError'||signal.aborted){
   const cancelled=new DOMException('Metadata cleanup cancelled','AbortError');
   if(item.kind==='video')cancelled.encodedVideoRetained=true;
   throw cancelled;
  }
  const failure=new Error('Metadata cleanup failed: '+(error.message||String(error))+(item.kind==='video'?' The completed MP4 is still available without metadata cleanup.':''));
  if(item.kind==='video')failure.encodedBlob=blob;
  throw failure;
 }
 if(signal.aborted)throw new DOMException('Cancelled','AbortError');
 item.cachedOutput={key,blob};return blob;
}
function offerRecovery(error,item,mime){
 if(!error.encodedBlob||aborter?.signal.aborted)return;
 const retry=$('recoverExport');retry.hidden=false;
 retry.onclick=()=>{download(error.encodedBlob,nameFor(item,mime).replace('.mp4','-metadata-unchanged.mp4'));retry.hidden=true;retry.onclick=null;status('Downloaded completed MP4 without metadata cleanup.','warn');};
}
async function doExport(){
 if(!current?.ready||aborter||loading)return;
 if(items.length===2)return batch('individual');
 const item=current,mime=outputMime(item);busy(true);
 try{
  const blob=await makeOutput(item,mime,aborter.signal,showProgress);
  showProgress(.99,'Preparing download');download(blob,nameFor(item,mime));completeExport('Export ready · '+(blob.size/1048576).toFixed(2)+' MB.');
 }catch(e){offerRecovery(e,item,mime);exportFailure(e);}finally{busy(false);}
}
async function batch(mode='zip'){
 if(aborter||loading||items.length<2)return;
 if(items.some(deepActive)){status('Deep repair accepts one video only. Remove the other video before exporting.','warn');return;}
 const list=[...items];let processing=null;busy(true);
 try{
  for(let index=0;index<list.length;index++){
   if(aborter.signal.aborted)throw new DOMException('Cancelled','AbortError');
   processing=list[index];await prepare(processing);const mime=outputMime(processing);
   const update=(p,phase)=>showProgress((index+p)/list.length*.94,'File '+(index+1)+' of '+list.length+' · '+phase);
   update(0,'Preparing');await makeOutput(processing,mime,aborter.signal,update);update(1,'Complete');
  }
  if(aborter.signal.aborted)throw new DOMException('Cancelled','AbortError');
  const outputs=namedResults(list);if(outputs.some(f=>!f.blob))throw new Error('One output is missing. Please retry.');
  if(mode==='individual'){
   const kind=list[0].kind==='video'?'MP4s':'images';
   showProgress(.99,'Preparing '+list.length+' '+kind);
   for(const f of outputs)download(f.blob,f.name);
   completeExport(list.length+' '+kind+' ready. Use the individual download buttons if your browser blocks multiple downloads.');
  }else{
   showProgress(.95,'Packaging two files');const zip=await zipFiles(outputs,aborter.signal);
   if(aborter.signal.aborted)throw new DOMException('Cancelled','AbortError');
   download(zip,'gemini-veo-media.zip');completeExport('Two-file ZIP ready.');
  }
 }catch(e){if(processing)offerRecovery(e,processing,outputMime(processing));exportFailure(e,true);}finally{busy(false);}
}
async function scan(){
 const item=current,scanId=++scanToken;if(!item?.ready||aborter||loading)return;
 item.method='overlay';loading=true;enable();status('Checking compatible visible overlay…');
 try{
  if(item.kind==='video'){pickPreset(item,'auto');sync();await calibratePreview(item);if(item!==current||scanId!==scanToken)return;await render();status('Automatic detection checks each frame and skips uncertain matches.');}
  else{await setImageAuto(item,bctx);if(item!==current||scanId!==scanToken)return;sync();await render();status(imageAutoMessage(item),item.autoConfidence?'':'warn');}
 }catch(e){if(item===current)status(e.message||String(e),'error');}
 finally{if(item===current){loading=false;enable();}}
}
async function demo(){
 if(aborter||items.length>=queueLimit())return;
 try{if(document.body.classList.contains('video-page')){const response=await fetch(new URL('../assets/sample-video.mp4',import.meta.url));if(!response.ok)throw new Error('Sample unavailable');const blob=await response.blob();await addFiles([new File([blob],'Sample-video-artificial-overlay.mp4',{type:'video/mp4'})]);if(current?.name==='Sample-video-artificial-overlay.mp4'&&current.ready){pickPreset(current,'videoCorner');sync();enable();await render();}$('studio').scrollIntoView({behavior:'smooth'});status('Sample clip: NASA / Don Pettit photograph with a known synthetic corner mark; fixed preset selected for this demonstration.');return;}const img=new Image();img.src=new URL('../assets/sample-photo.jpg',import.meta.url);await img.decode();
 const c=document.createElement('canvas');c.width=1200;c.height=800;const ctx=c.getContext('2d');ctx.drawImage(img,0,0,c.width,c.height);
 const box=presetFor('classic',c.width,c.height),alpha=await alphaFor(box.size),pixel=ctx.getImageData(box.x,box.y,box.size,box.size);blendPixels(pixel.data,alpha,1);ctx.putImageData(pixel,box.x,box.y);
 const blob=await new Promise(r=>c.toBlob(r));await addFiles([new File([blob],'Sample-photo-artificial-overlay.png',{type:'image/png'})]);$('studio').scrollIntoView({behavior:'smooth'});if(current?.name==='Sample-photo-artificial-overlay.png'&&current.ready){
  if(!current.autoConfidence){pickPreset(current,'classic');sync();enable();await render();}
  status('Sample photo: NASA / Don Pettit. Synthetic test sparkle; known reference geometry available for this demonstration.');
 }
 }catch(e){status('Could not load the sample. Choose your own media.','error');}
}
$('files').addEventListener('change',e=>{addFiles(e.target.files);e.target.value='';});const drop=$('drop');for(const e of ['dragenter','dragover'])drop.addEventListener(e,event=>{event.preventDefault();drop.classList.add('drag');});for(const e of ['dragleave','drop'])drop.addEventListener(e,event=>{event.preventDefault();drop.classList.remove('drag');});drop.addEventListener('drop',e=>addFiles(e.dataTransfer.files));
$('emptyUpload').onclick=()=>$('files').click();const previewDrop=$('previewDrop');for(const e of ['dragenter','dragover'])previewDrop.addEventListener(e,event=>{event.preventDefault();if(!aborter&&items.length<queueLimit())previewDrop.classList.add('drag');});for(const e of ['dragleave','drop'])previewDrop.addEventListener(e,event=>{event.preventDefault();previewDrop.classList.remove('drag');});previewDrop.addEventListener('drop',e=>addFiles(e.dataTransfer.files));const hubDrop=document.querySelector('.desk-card');for(const e of ['dragenter','dragover'])hubDrop.addEventListener(e,event=>{event.preventDefault();hubDrop.classList.add('drag');});for(const e of ['dragleave','drop'])hubDrop.addEventListener(e,event=>{event.preventDefault();hubDrop.classList.remove('drag');});hubDrop.addEventListener('drop',e=>addFiles(e.dataTransfer.files));$('clear').onclick=()=>{clear();$('advancedSettings').open=false;};$('demo').onclick=demo;$('heroDemo').onclick=demo;$('detect').onclick=scan;$('export').onclick=doExport;$('batch').onclick=()=>batch('zip');$('cancel').onclick=()=>aborter?.abort();$('reset').onclick=()=>{if(!current)return;scanToken++;current.crop={top:0,right:0,bottom:0,left:0};if(current.preset==='auto'&&current.kind==='image'){scan();return;}pickPreset(current,current.preset);sync();rerender();};$('preset').onchange=()=>{if(!current)return;scanToken++;if($('preset').value==='auto'&&current.kind==='image'){scan();return;}pickPreset(current,$('preset').value);sync();enable();rerender();};for(const id of ['gain','size','offsetX','offsetY'])$(id).oninput=()=>{labels();if(!current)return;scanToken++;current.settings={gain:Number($('gain').value)/100,scale:Number($('size').value)/100,dx:Number($('offsetX').value),dy:Number($('offsetY').value)};enable();rerender();};$('showBox').onchange=rerender;$('quality').oninput=()=>{if(current)current.quality=Number($('quality').value);labels();};$('videoQuality').onchange=()=>{if(current){current.videoQuality=$('videoQuality').value;syncMethod();}};$('deepRepair').onchange=()=>{if(!current||aborter)return;if(items.length!==1||!deepSupported(current)){$('deepRepair').checked=false;return;}current.deepOverlap=$('deepRepair').checked;queue();status(current.deepOverlap?'Deep repair enabled. The original will be analyzed across the full timeline before export.':'Normal processing enabled. You may select up to two videos.');};$('format').onchange=()=>{if(current)current.format=$('format').value;$('qualityWrap').hidden=!['image/jpeg','image/webp'].includes($('format').value);};
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;setView();});$('split').oninput=setView;const move=e=>{const r=stage.getBoundingClientRect();$('split').value=String(Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)));setView();};stage.onpointerdown=e=>{if(view!=='compare')return;drag=true;stage.setPointerCapture(e.pointerId);move(e);};stage.onpointermove=e=>{if(drag)move(e);};stage.onpointerup=stage.onpointercancel=()=>{drag=false;};
$('seek').oninput=()=>{const i=current;if(!i?.video||aborter)return;pausePreview(i);$('seekVal').textContent=Number($('seek').value).toFixed(2)+'s';i.video.currentTime=Number($('seek').value);i.video.onseeked=()=>{if(i===current){drawSource(i);rerender();}};};window.addEventListener('resize',fit);document.addEventListener('paste',e=>{const files=[...e.clipboardData.files];if(files.length)addFiles(files);});enable();labels();setView();initSponsor();

$('editMethod').onchange=()=>{if(!current||aborter)return;scanToken++;current.method=$('editMethod').value;sync();enable();rerender();status(isCrop(current)?'Shaded area will be discarded; dimensions shown for export.':'Inspect the overlay before exporting.');};
$('stripMeta').onchange=()=>{if(current)current.stripMeta=$('stripMeta').checked;};
for(const n of cropNames)$('crop'+n).oninput=()=>{if(!current)return;current.crop[n.toLowerCase()]=Number($('crop'+n).value);syncMethod();rerender();};
$('cropCorner').onclick=()=>{if(!current)return;current.crop={top:0,left:0,right:12,bottom:12};sync();rerender();};

function switchEditorMode(next){
 if(next===currentMode)return;
 if(aborter){if(location.hash!=='#'+currentMode)location.hash=currentMode;status('Wait for the current export or cancel it before switching.','warn');return;}
 current?.previewController?.abort();pausePreview(current);const old=currentMode;modeQueues[old]={items,current};loadToken++;renderToken++;scanToken++;clearTimeout(timer);
 currentMode=next;const target=modeQueues[next];items=target.items;current=target.current;loading=false;
 if(!items.length){clear();return;}
 const item=items.includes(current)?current:items[0];select(item);
}
document.addEventListener('clearlayer:mode',e=>switchEditorMode(e.detail.mode));
$('closeWorkspace').onclick=()=>{if(!current||aborter)return;const item=current;if(items.length===1){clear();return;}items=items.filter(x=>x!==item);cleanItem(item);select(items[0]);};
function pausePreview(item){
 if(!item?.video)return;item.playing=false;item.video.pause();if(item.frameCallback&&item.video.cancelVideoFrameCallback)item.video.cancelVideoFrameCallback(item.frameCallback);if(item.playTimer)clearTimeout(item.playTimer);
 if(item===current&&$('playPreview'))$('playPreview').textContent='▶ Play';
}
$('playPreview').onclick=async()=>{
 const i=current;if(!i?.video||aborter||loading)return;
 if(i.playing){pausePreview(i);return;}
 i.playing=true;$('playPreview').textContent='Ⅱ Pause';if(i.video.ended)i.video.currentTime=0;
 try{await i.video.play();}catch(e){pausePreview(i);status('Video preview playback could not start. Scrub the timeline instead.','warn');return;}
 const tick=async()=>{if(i!==current||!i.playing||i.video.ended||aborter){pausePreview(i);return;}
 try{drawSource(i);$('seek').value=i.video.currentTime;$('seekVal').textContent=i.video.currentTime.toFixed(2)+'s';await render();}catch(e){pausePreview(i);status(e.message,'error');return;}
 if(i===current&&i.playing){if(i.video.requestVideoFrameCallback)i.frameCallback=i.video.requestVideoFrameCallback(tick);else i.playTimer=setTimeout(tick,100);}
 };
 if(i.video.requestVideoFrameCallback)i.frameCallback=i.video.requestVideoFrameCallback(tick);else i.playTimer=setTimeout(tick,100);
};

// Remove stale ready links whenever a setting changes; the cache keys also
// prevent reusing any output made with different settings.
for(const event of ['input','change'])document.addEventListener(event,e=>{
 if(['preset','gain','size','offsetX','offsetY','editMethod','format','quality','videoQuality','stripMeta',...cropNames.map(n=>'crop'+n)].includes(e.target.id))refreshBatchResults();
});
