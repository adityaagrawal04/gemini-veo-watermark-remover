// The top-level document contains no media inputs or advertising scripts.
// Only fixed navigation and readiness signals cross the origin boundary.
const origin='https://clearlayer-studio.pages.dev';
const urls={image:'/#image',video:'/#video',metadata:'/metadata-editor.html#file-desk'};
const guides=new Set(['about','contact','privacy','terms-of-service','disclaimer','batch-media-editing-guide','clearlayer-video-performance','compare-local-watermark-metadata-removers','gemini-nano-banana-watermark-guide','google-flow-veo-video-guide','image-format-guide','remove-photo-location-metadata','video-export-troubleshooting']);
const frame=document.getElementById('workspace-frame'),status=document.getElementById('workspace-status');
const url=new URL(location.href),requested=url.searchParams.get('tool'),mode=Object.hasOwn(urls,requested)?requested:'image';
const diagnostic=url.searchParams.get('ads')==='off';
const home=document.getElementById('home-link'); if(diagnostic) home.href='/?ads=off';
let ready=false;
window.addEventListener('message',e=>{
 if(e.origin!==origin||e.source!==frame.contentWindow||!e.data||typeof e.data!=='object')return;
 if(e.data.type==='clearlayer:workspace-ready'&&Object.hasOwn(urls,e.data.mode)){
   ready=true;status.hidden=true;frame.hidden=false;
   const u=new URL(location.href);u.searchParams.set('tool',e.data.mode);
   if(u.href!==location.href)history.replaceState(null,'',u.href);
   document.title='ClearLayer · '+({image:'Image editor',video:'Video editor',metadata:'Metadata editor'}[e.data.mode]);
 }
 if(e.data.type==='clearlayer:workspace-guide'&&guides.has(e.data.guide)) {
   const u=new URL('/'+e.data.guide,location.origin);if(diagnostic)u.searchParams.set('ads','off');location.assign(u.href);
 }
});
frame.src=origin+urls[mode];
setTimeout(()=>{if(!ready)status.textContent='The editor could not be opened. Please refresh this page or check your connection.';},18000);
