// This trusted first-party bridge never reads, stores or transfers selected media.
// The user-activated native picker belongs to the isolated, ad-free workbench.
const panel=document.getElementById('direct-video-panel');
const frame=document.getElementById('direct-video-frame');
const triggers=[...document.querySelectorAll('[data-direct-video-picker]')];
const label=document.getElementById('primary-launch-label');
let picker=null,observer=null;
function state(ready){
 for(const el of triggers){if(ready){el.removeAttribute('aria-disabled');el.removeAttribute('tabindex');}else{el.setAttribute('aria-disabled','true');el.setAttribute('tabindex','-1');}}
 if(label)label.textContent=ready?'CHOOSE VIDEO':'LOADING VIDEO TOOL…';
}
function size(){
 if(!panel.classList.contains('is-open'))return;
 const doc=frame.contentDocument,main=doc?.querySelector('main');
 if(main)frame.style.height=Math.max(240,Math.ceil(main.getBoundingClientRect().height)+30)+'px';
}
function ready(){
 try{
  const doc=frame.contentDocument;
  if(!doc||doc.readyState!=='complete'||!frame.contentWindow.location.pathname.startsWith('/workbench/video'))return false;
  const next=doc.getElementById('files');
  if(!next||next.type!=='file'||!doc.getElementById('emptyUpload')?.onclick)return false;
  picker=next;state(true);
  observer?.disconnect();observer=new ResizeObserver(size);observer.observe(doc.querySelector('main'));
  next.addEventListener('change',()=>{size();panel.scrollIntoView({block:'start',behavior:'smooth'});});
  return true;
 }catch{return false;}
}
if(panel&&frame){
 state(false);
 frame.addEventListener('load',ready);
 ready();
 // An explicit, functional fallback is kept for failed or blocked iframe loads.
 setTimeout(()=>{if(!picker){state(true);if(label)label.textContent='OPEN VIDEO EDITOR';}},12000);
 for(const el of triggers)el.addEventListener('click',event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  if(!picker){if(el.getAttribute('aria-disabled')==='true')event.preventDefault();return;}
  if(picker.disabled){event.preventDefault();panel.classList.add('is-open');size();panel.scrollIntoView({block:'start'});return;}
  event.preventDefault();
  panel.classList.add('is-open');size();
  // Do this synchronously inside the real click to preserve browser user activation.
  try{picker.click();}catch{panel.scrollIntoView({block:'start'});}
  panel.scrollIntoView({block:'start',behavior:'instant'});
 });
}
