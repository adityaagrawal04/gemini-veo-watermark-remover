// The user-supplied Monetag In-Page Push tag is invoked only after an affirmative choice,
// and only on the metadata information page. Do not load in a document with a file picker.
const allow=document.getElementById('cl-ads-allow');
const deny=document.getElementById('cl-ads-deny');
const reset=document.getElementById('cl-ads-reset');
const status=document.getElementById('cl-ads-status');
let loaded=false;
if(allow&&deny&&reset&&status){
  const change=message=>{status.textContent=message;};
  const gpc=navigator.globalPrivacyControl===true;
  if(gpc){allow.disabled=true;change('Global Privacy Control is enabled; optional advertising is off.');}
  deny.addEventListener('click',()=>{if(!loaded)change('Advertising declined. The private editor remains available.');});
  reset.addEventListener('click',()=>location.reload());
  allow.addEventListener('click',()=>{
    if(gpc || loaded || document.querySelector('input[type=file]') || !location.pathname.endsWith('/metadata.html'))return;
    loaded=true; allow.disabled=true;deny.disabled=true;reset.hidden=false;
    change('Optional advertising enabled for this guide view.');
    (function(s){s.dataset.zone='12564262',s.src='https://nap5k.com/tag.min.js'})([document.documentElement, document.body].filter(Boolean).pop().appendChild(document.createElement('script')));
  });
}

