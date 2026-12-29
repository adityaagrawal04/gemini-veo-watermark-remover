import {cleanMetadata,inspectMetadata} from './metadata.js?v=75';
import {zipFiles,download} from './zip.js';
import {initSponsor} from './sponsor.js?v=31';
import {mediaLimits,metadataFileLimit,metadataLimitText} from './media-limits.js?v=75';
const $=id=>document.getElementById(id);
let queue=[],results=[],busy=false,inspecting=false;const limits=mediaLimits(),maxBatch=limits.metadataBatchBytes;
const budget={imageMaxBytes:limits.metadataImageBytes,videoMaxBytes:limits.metadataVideoBytes};
const limitCopy=metadataLimitText(limits);
for(const el of document.querySelectorAll('[data-metadata-limits]'))el.textContent=limitCopy;
const status=(text,kind='')=>{$('metaStatus').textContent=text;$('metaStatus').dataset.kind=kind;};
const formatName=f=>f.name.replace(/\.[^.]+$/,'')+'-metadata-clean'+(f.name.match(/\.[^.]+$/)?.[0]||'');
const list=s=>s?.length?s.join(', '):'None detected';
function fieldsTable(inspection){
 const table=document.createElement('table');table.className='meta-field-table';const thead=document.createElement('thead'),header=document.createElement('tr');
 for(const text of ['Metadata or media field','Handling']){const th=document.createElement('th');th.textContent=text;header.append(th);}thead.append(header);table.append(thead);
 const body=document.createElement('tbody'),rows=[...inspection.detected.map(x=>[x,'Targeted for removal']),...inspection.preserved.map(x=>[x,'Preserved'])];
 if(!rows.length)rows.push(['No targeted fields found','Unchanged']);
 for(const [field,handling] of rows){const tr=document.createElement('tr'),td=document.createElement('td'),state=document.createElement('td');td.textContent=field;const badge=document.createElement('span');badge.className='meta-field-badge '+(handling==='Preserved'?'preserved':'detected');badge.textContent=handling;state.append(badge);tr.append(td,state);body.append(tr);}table.append(body);return table;
}
function refresh(){
 document.body.classList.toggle("meta-has-files",queue.length>0); const bytes=queue.reduce((n,x)=>n+x.file.size,0);$('metaCount').textContent=queue.length+' selected · '+(bytes/1048576).toFixed(1)+' MB';$('deskCount').textContent=queue.length;$('deskPercent').textContent=Math.round(bytes/maxBatch*100)+'%';document.body.style.setProperty('--desk-fill',Math.min(360,bytes/maxBatch*360)+'deg');
 $('metaFiles').disabled=busy||inspecting||bytes>=maxBatch;$('metaFrontAdd').disabled=busy||inspecting||bytes>=maxBatch;$('metaClear').disabled=busy||inspecting;$('metaRun').disabled=busy||inspecting||!queue.some(x=>x.inspection);$('metaZip').disabled=busy||inspecting||results.length<2;
 $('metaDetected').textContent=queue.reduce((n,x)=>n+(x.inspection?.detected?.length||0),0);$('metaPreserved').textContent=queue.reduce((n,x)=>n+(x.inspection?.preserved?.length||0),0);$('metaInspected').textContent=queue.filter(x=>x.inspection).length;
 $('metaQueue').replaceChildren();
 for(const [i,x] of queue.entries()){
  const item=document.createElement('div');item.className='metadata-item';const info=document.createElement('div'),title=document.createElement('strong'),detail=document.createElement('small'),tags=document.createElement('span');title.textContent=x.file.name;detail.textContent=(x.file.size/1048576).toFixed(2)+' MB';tags.className='meta-tags';
  tags.textContent=x.error?'Inspection failed: '+x.error:x.inspection?'Detected: '+list(x.inspection.detected)+' · Preserved: '+list(x.inspection.preserved):'Inspecting metadata locally…';info.append(title,detail,tags);if(x.inspection)info.append(fieldsTable(x.inspection));
  const button=document.createElement('button');button.textContent='Remove';button.className='btn outline';button.disabled=busy||inspecting;button.onclick=()=>{queue.splice(i,1);results=[];$('metaResults').replaceChildren();refresh();};item.append(info,button);$('metaQueue').append(item);
 }
}
async function add(files){
 if(busy||inspecting)return;const valid=[...files].filter(f=>/\.(jpe?g|png|webp|mp4|mov|m4v)$/i.test(f.name));if(!valid.length){status('Choose JPEG, PNG, WebP, MP4 or MOV. WebM is watermark-editor only.','error');return;}
 let bytes=queue.reduce((n,x)=>n+x.file.size,0),skipped=files.length-valid.length;const added=[];
 for(const f of valid){if(f.size>metadataFileLimit(f,limits)||bytes+f.size>maxBatch){skipped++;continue;}const x={file:f};queue.push(x);added.push(x);bytes+=f.size;}
 if(!added.length){status('Device safety limit reached. '+limitCopy+'.','error');return;}
 inspecting=true;results=[];$('metaResults').replaceChildren();refresh();$('metadata-tool').scrollIntoView({behavior:'smooth',block:'start'});
 for(const [i,x] of added.entries()){status('Inspecting '+(i+1)+' / '+added.length+' locally…');try{x.inspection=await inspectMetadata(x.file,budget);}catch(e){x.error=e.message||String(e);}refresh();}
 inspecting=false;refresh();status('Inspection complete. Review detected fields before cleaning.'+(skipped?' '+skipped+' unsupported or oversized file(s) skipped.':''));
}
function resultItem(result){
 const item=document.createElement('div');item.className='metadata-item';const info=document.createElement('div'),title=document.createElement('strong'),details=document.createElement('small'),diff=document.createElement('span');title.textContent=result.name;details.textContent=result.error?'Not processed: '+result.error:result.removed.length?'Removed: '+list(result.removed):'No targeted metadata detected.';diff.className='meta-tags';diff.textContent=result.error?'':'Preserved: '+list(result.preserved);
 info.append(title,details,diff);item.append(info);if(result.blob){const b=document.createElement('button');b.className='btn primary';b.textContent='Download';b.onclick=()=>download(result.blob,result.name);item.append(b);}return item;
}
async function run(){
 if(busy||inspecting||!queue.length)return;busy=true;results=[];refresh();$('metaResults').replaceChildren();$('metaProgress').hidden=false;$('metaProgress').value=0;
 for(const [i,x] of queue.entries()){const file=x.file;status('Cleaning '+(i+1)+' / '+queue.length+'…');let result;try{if(x.error)throw new Error(x.error);const cleaned=await cleanMetadata(file,budget);result={name:formatName(file),...cleaned};const after=await inspectMetadata(new File([cleaned.blob],result.name,{type:cleaned.blob.type}),budget);result.preserved=after.preserved;result.removed=[...new Set([...cleaned.removed,...x.inspection.detected.filter(tag=>!after.detected.includes(tag))])];if(results.some(r=>r.name===result.name))result.name=(i+1)+'-'+result.name;results.push(result);}catch(e){result={name:file.name,error:e.message||String(e)};}$('metaResults').append(resultItem(result));$('metaProgress').value=(i+1)/queue.length;}
 busy=false;$('metaProgress').hidden=true;refresh();status(results.length+' / '+queue.length+' file(s) ready. Review the removal report.');
}
$('metaFiles').onchange=e=>{add(e.target.files);e.target.value='';};$('metaFrontAdd').onclick=()=>$('metaFiles').click();
for(const drop of [document.querySelector('.desk-card'),$('metaDrop')]){for(const type of ['dragenter','dragover'])drop.addEventListener(type,e=>{e.preventDefault();drop.classList.add('drag');});for(const type of ['dragleave','drop'])drop.addEventListener(type,e=>{e.preventDefault();drop.classList.remove('drag');});drop.addEventListener('drop',e=>add(e.dataTransfer.files));}
$('metaClear').onclick=()=>{queue=[];results=[];$('metaResults').replaceChildren();refresh();status('Queue cleared. Choose files.');};$('metaRun').onclick=run;
$('metaZip').onclick=async()=>{if(busy||results.length<2)return;busy=true;refresh();try{status('Packaging cleaned files…');download(await zipFiles(results),'gemini-veo-metadata.zip');status('ZIP ready.');}catch(e){status(e.message,'error');}finally{busy=false;refresh();}};
refresh();initSponsor();
