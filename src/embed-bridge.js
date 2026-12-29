// Only navigation/ready information is sent to the one authorized parent.
// This script never accesses file inputs, metadata, media objects or filenames.
const parentOrigin='https://gemini-veo-watermark-remover.pages.dev';
if(window.parent!==window){
 const publicGuides=new Set(['about','contact','privacy','terms-of-service','disclaimer','batch-media-editing-guide','clearlayer-video-performance','compare-local-watermark-metadata-removers','gemini-nano-banana-watermark-guide','google-flow-veo-video-guide','image-format-guide','remove-photo-location-metadata','video-export-troubleshooting']);
 function notify(){
  const route=location.pathname.replace(/\.html$/,'').replace(/\/$/,'');
  const mode=route==='/metadata-editor'||route==='/metadata'?'metadata':location.hash==='#video'||route==='/video'?'video':'image';
  window.parent.postMessage({type:'clearlayer:workspace-ready',mode},parentOrigin);
 }
 // Direct metadata navigation, rather than showing an obsolete private guide.
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[href]');if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const u=new URL(a.href,location.href);
  const guide=u.pathname.replace(/^\//,'').replace(/\.html$/,'');
  if(u.origin===location.origin&&guide==='metadata'){
   e.preventDefault();location.assign('./metadata-editor.html#file-desk');return;
  }
  if((u.origin===location.origin||u.origin===parentOrigin)&&publicGuides.has(guide)){
   e.preventDefault();window.parent.postMessage({type:'clearlayer:workspace-guide',guide},parentOrigin);
  }
 });
 window.addEventListener('hashchange',notify);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',notify,{once:true});else notify();
}
