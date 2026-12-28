import {videoLimitText} from './video-limits.js?v=55';
import {mediaLimits} from './media-limits.js?v=75';
import './appearance.js?v=63';
// An explicit ?ads=off applies to this tab; links preserve it even if storage is blocked.
const noAdsKey='clearlayer.ads.off';
let tabAdsOff=new URL(location.href).searchParams.get('ads')==='off';
try{if(tabAdsOff)sessionStorage.setItem(noAdsKey,'1');else tabAdsOff=sessionStorage.getItem(noAdsKey)==='1';}catch{}
if(tabAdsOff){
 const base=new URL('./',location.href);
 for(const a of document.querySelectorAll('a[href]')){
  const href=a.getAttribute('href');if(!href||href.startsWith('#'))continue;
  try{const url=new URL(href,location.href);if(url.origin===base.origin&&url.pathname.startsWith(base.pathname)&&(!url.pathname.split('/').pop().includes('.')||url.pathname.endsWith('.html'))){url.searchParams.set('ads','off');a.href=url.href;}}catch{}
 }
}

// Shared navigation. Only public repository information is requested; no media or file names.
const toggle=document.querySelector('.mobile-menu'),nav=document.getElementById('globalLinks');
if(toggle&&nav){toggle.onclick=()=>{const open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));nav.classList.toggle('menu-open',open);};nav.addEventListener('click',()=>{toggle.setAttribute('aria-expanded','false');nav.classList.remove('menu-open');});}
const menu=document.querySelector('.tools-menu');document.addEventListener('click',e=>{if(menu?.open&&!menu.contains(e.target))menu.open=false;});menu?.addEventListener('click',e=>{if(e.target.closest('a'))menu.open=false;});
const stars=document.getElementById('starsCount');
if(stars){try{const cached=JSON.parse(sessionStorage.getItem('cl-stars')||'null');if(cached&&Date.now()-cached.time<3600000)stars.textContent=cached.n.toLocaleString()+' stars';else fetch('https://api.github.com/repos/adityaagrawal04/gemini-veo-watermark-remover',{credentials:'omit',referrerPolicy:'no-referrer',headers:{Accept:'application/vnd.github+json'}}).then(r=>r.ok?r.json():null).then(data=>{if(Number.isInteger(data?.stargazers_count)){stars.textContent=data.stargazers_count.toLocaleString()+' stars';sessionStorage.setItem('cl-stars',JSON.stringify({n:data.stargazers_count,time:Date.now()}));}}).catch(()=>{});}catch{}}
let currentVideo=document.body.classList.contains('video-page');
let appliedMode=null;
function updateMode(){
 if(!document.body.classList.contains('watermark-page'))return;
 const hash=location.hash;if(hash==='#video')currentVideo=true;else if(hash==='#image')currentVideo=false;const video=currentVideo;
 if(appliedMode===video){if(hash==='#image'||hash==='#video')window.scrollTo({top:0,behavior:'auto'});return;}appliedMode=video;
 document.body.classList.toggle('video-page',video);document.body.classList.toggle('image-page',!video);
 const head=document.querySelector('.desk-heading');const h1=head.querySelector('h1'),lead=video?"Veo & Google Flow":"Gemini & Nano Banana",heading=video?"Video watermark remover":"Image watermark remover";if(h1.firstChild?.textContent!==lead||h1.querySelector('em')?.textContent!==heading){const tail=document.createElement('em');tail.textContent=heading;h1.replaceChildren(document.createTextNode(lead),document.createElement('br'),tail);}
 const subtitle=head.querySelector('h1 + p'),copy=video?"Keep the motion. Lose the mark. Frame-by-frame correction for compatible overlays.\nPrivate preview and local MP4 export.":"Keep the moment. Lose the mark. Reverse-alpha correction for compatible PNG, JPG and WebP images.\nOriginal dimensions when not cropping. Zero media uploads.";if(subtitle.textContent!==copy)subtitle.textContent=copy;
 document.title=video?'Free Veo & Google Flow Video Watermark Remover | ClearLayer':'Free Gemini & Nano Banana Watermark Remover | ClearLayer';
 const upload=document.getElementById('emptyUpload');if(upload){const name=upload.querySelector('span');if(name)name.textContent=video?'Choose video':'Choose image';else upload.textContent=video?'Choose video':'Choose image';}
 const helper=document.querySelector('.desk-upload p');if(helper)helper.textContent=video?'MP4, WebM, MOV · '+videoLimitText()+' · batch up to 2 files':'PNG, JPG, WebP · up to '+mediaLimits().imageMiB+' MB on this device / 40 MP · batch up to 2 files';
 const proof=document.getElementById('videoProof');if(proof){proof.hidden=!video;document.getElementById('imageProof').hidden=video;if(video&&!proof.getAttribute('src'))proof.src=proof.dataset.src;if(!video)proof.pause();}
 const desc=document.querySelector('.desk-demo .demo-title');if(desc){desc.querySelector('h2').textContent=video?'Preview a video frame':'Compare before & after';desc.querySelector('p').textContent=video?'Try a short synthetic-overlay clip, then scrub through your own video.':'Preview the correction before exporting your own image.';}
 const sample=document.getElementById('heroDemo');if(sample){const label=sample.querySelector('.sample-label');if(label)label.textContent='Try sample '+(video?'video':'image');else sample.textContent='Try sample '+(video?'video':'image');}
 const demo=document.getElementById('demo');if(demo)demo.textContent='Use a sample '+(video?'video':'image');
 const label=document.querySelector('.workspace-label div');if(label)label.innerHTML='<span class="online-dot"></span> '+(video?'VIDEO EDITOR':'IMAGE EDITOR');
 for(const a of nav.querySelectorAll('[data-nav]')){const active=a.dataset.nav===(video?'video':'image');a.classList.toggle('active',active);active?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');}
 const actual=document.getElementById('files');if(actual)actual.accept=video?'video/mp4,video/webm,video/quicktime,.mov,.mp4,.webm':'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp';
 if(hash==='#image'||hash==='#video')window.scrollTo({top:0,behavior:'auto'});document.dispatchEvent(new CustomEvent('clearlayer:mode',{detail:{mode:video?'video':'image'}}));
}
// Both editor routes use independent local queues; switching does not discard files.
if(document.body.classList.contains('watermark-page')){
 for(const a of [...document.querySelectorAll('a[href]')].filter(a=>{try{const u=new URL(a.href,location.href);return u.origin===location.origin&&u.pathname===new URL('./',location.href).pathname&&['#video','#image'].includes(u.hash);}catch{return false;}}))a.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();location.hash=a.getAttribute('href').split('#')[1];updateMode();});
 window.addEventListener('hashchange',updateMode);updateMode();
}
