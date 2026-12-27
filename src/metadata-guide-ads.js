// ClearLayer: consent-aware Monetag In-Page Push. Editors never execute the provider tag in their own document.
export const AD_ZONE = '12564262';
export const AD_SCRIPT = 'https://nap5k.com/tag.min.js';
export const CHOICE_KEY = 'clearlayer.metadata.ads.v2';
export const GUIDE_FILES = ['metadata.html','video-export-troubleshooting.html','remove-photo-location-metadata.html','image-format-guide.html','gemini-nano-banana-watermark-guide.html','google-flow-veo-video-guide.html','batch-media-editing-guide.html','clearlayer-video-performance.html','compare-local-watermark-metadata-removers.html'];
const EDITOR_FILES = ['index.html','video.html',''];
const CONSENT_MS = 180 * 86400000;
// India's main DPDP consent provisions are scheduled to commence 2027-05-13.
const INDIA_AUTOMATIC_UNTIL = Date.parse('2027-05-13T00:00:00+05:30');
export function allowAutomatic(country, now=Date.now()) {
  return country === 'IN' && now < INDIA_AUTOMATIC_UNTIL;
}
export function readChoice(storage, now=Date.now()) {
  try {
    const value=JSON.parse(storage.getItem(CHOICE_KEY));
    if (value?.choice==='deny') return 'deny';
    if (value?.choice==='allow' && Number.isFinite(value.expires) && value.expires > now && value.expires <= now+CONSENT_MS) return 'allow';
  } catch {}
  return null;
}
export function saveChoice(storage, choice, now=Date.now()) {
  try { storage.setItem(CHOICE_KEY, JSON.stringify({choice,expires:now+CONSENT_MS})); return true; } catch { return false; }
}
function canRemember(storage) { try { const key=CHOICE_KEY+'.test'; storage.setItem(key,'1'); storage.removeItem(key); return true; } catch { return false; } }
export async function detectCountry(fetcher, signal) {
  try {
    const response=await fetcher('https://api.country.is/', {method:'GET',mode:'cors',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal});
    if (!response.ok) return null;
    const {country}=await response.json();
    return typeof country==='string' && /^[A-Z]{2}$/.test(country) ? country : null;
  } catch { return null; }
}
export function makePanelToken() {
  const token = new Uint8Array(16);
  crypto.getRandomValues(token);
  return Array.from(token,b=>b.toString(16).padStart(2,'0')).join('');
}
export function initAds({doc=document,nav=navigator,loc=location,host=typeof window!=='undefined'?window:null,storage,fetcher=fetch,now=()=>Date.now(),tokenFactory=makePanelToken,schedule=setTimeout,unschedule=clearTimeout}={}) {
  const page = loc.pathname.split('/').pop();
  const filePicker=()=>!!doc.querySelector('input[type=file]');
  const rail=doc.getElementById('cl-ad-panel');
  const isolated=EDITOR_FILES.includes(page) && !!rail && filePicker();
  const guide=GUIDE_FILES.includes(page) && !filePicker() && !rail;
  if(!isolated&&!guide) return;
  const allow=doc.getElementById('cl-ads-allow'), deny=doc.getElementById('cl-ads-deny'),
    reset=doc.getElementById('cl-ads-reset'), status=doc.getElementById('cl-ads-status'),
    disclosure=doc.getElementById('cl-ad-disclosure'), container=doc.getElementById('advertising-choices');
  if(!allow || !deny || !reset || !status) return;
  if(!storage) { try { storage=host.localStorage; } catch {} }
  let loaded=false, settled=false, currentChoice=null, frame=null, frameListening=null, watchdog=null;
  const noAdsUrl=()=>new URL(loc.href).searchParams.get('ads')==='off';
  const blocked=()=>nav.globalPrivacyControl===true || noAdsUrl() || (guide&&filePicker());
  const show=(message,choices=false,canDisable=false)=>{
    status.textContent=message; status.hidden=!choices; allow.hidden=!choices; deny.hidden=!choices; reset.hidden=!canDisable;
    if(disclosure) disclosure.hidden=!choices;
    if(container) container.hidden=!(choices || (isolated && rail && !rail.hidden));
  };
  const clearFrame=()=>{
    if(watchdog!==null){unschedule(watchdog);watchdog=null;}
    if(frameListening){host?.removeEventListener('message',frameListening);frameListening=null;}
    frame?.remove();frame=null;if(rail)rail.hidden=true;
  };
  const tagError=()=>show('Advertising is currently unavailable. The free tools still work.',false,true);
  const addGuideTag=()=>{
    const tag=doc.createElement('script');tag.dataset.zone=AD_ZONE;
    tag.src=AD_SCRIPT;tag.async=true;tag.id='cl-ad-tag';
    tag.addEventListener('error',tagError,{once:true});
    tag.addEventListener('load',()=>show('Advertising code loaded. Banner availability varies.',false,true),{once:true});
    // Load the unmodified provider script as high as possible, after the page's CSP.
    const anchor=doc.head.querySelector?.('meta[name="clearlayer-ad-zone"]');
    if(anchor&&doc.head.insertBefore)doc.head.insertBefore(tag,anchor.nextSibling);
    else doc.head.appendChild(tag);
    show('Loading advertising code…',false,true);
  };
  const addIsolatedPanel=()=>{
    if(!host){tagError();return;}
    let token;try{token=tokenFactory()}catch{tagError();return;}
    if(!/^[a-f0-9]{32}$/.test(token)){tagError();return;}
    const panel=doc.createElement('iframe');
    panel.id='cl-ad-frame';
    panel.title='Sponsored content, isolated from the media editor';
    // Opaque origin. No same-origin, popups, forms, downloads or top navigation.
    panel.setAttribute('sandbox','allow-scripts');
    panel.setAttribute('referrerpolicy','no-referrer');
    panel.setAttribute('allow',"camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'; clipboard-read 'none'; clipboard-write 'none'; fullscreen 'none'; usb 'none'");
    const url=new URL('ad-panel.html',loc.href);
    url.search='';url.hash=token;panel.src=url.href;frame=panel;
    let started=false;
    frameListening=event=>{
      if(event.source!==panel.contentWindow||event.origin!=='null'||event.data?.type!=='clearlayer-ad-panel-status'||event.data?.token!==token)return;
      if(event.data.state==='loaded'){
        if(watchdog!==null){unschedule(watchdog);watchdog=null;}
        show('Advertising code loaded in a separate frame. Banner availability varies.',false,true);
      }else if(event.data.state==='error'){
        clearFrame();tagError();
      }
    };
    host.addEventListener('message',frameListening);
    panel.addEventListener('load',()=>{
      if(started||frame!==panel||blocked()||currentChoice==='deny')return;
      started=true;
      panel.contentWindow?.postMessage({type:'clearlayer-ad-panel-start',token},'*');
    });
    rail.hidden=false;rail.appendChild(panel);
    show('Loading isolated advertising panel…',false,true);
    watchdog=schedule(()=>{clearFrame();tagError();},9000);
  };
  const load=()=>{
    if(loaded || blocked() || currentChoice==='deny') return;
    loaded=true;
    if(isolated)addIsolatedPanel();else addGuideTag();
  };
  const controller=new AbortController();
  const remember=(choice)=>saveChoice(storage,choice,now());
  const decline=()=>{
    currentChoice='deny';settled=true;controller.abort();remember('deny');
    if(isolated){clearFrame();loaded=false;show('Advertising is off. Your editing session is unchanged.',true,false);}
    else if(loaded){const url=new URL(loc.href);url.searchParams.set('ads','off');loc.replace(url.href);}
    else show('Advertising cookies declined on this browser.',true,false);
  };
  deny.addEventListener('click',decline);
  reset.addEventListener('click',decline);
  allow.addEventListener('click',()=>{
    if(blocked()) return;
    currentChoice='allow';settled=true;controller.abort();remember('allow');load();
  });
  if(blocked()){
    show('Advertising is off for this page or browser.');return;
  }
  currentChoice=readChoice(storage,now());
  if(currentChoice==='deny'){show('Advertising cookies declined on this browser.',true,false);return;}
  if(currentChoice==='allow'){load();return;}
  show('Checking regional advertising requirements…');
  const timeout=schedule(()=>controller.abort(),3000);
  const ready=Promise.race([
    detectCountry(fetcher,controller.signal),
    new Promise(resolve=>controller.signal.addEventListener('abort',()=>resolve(null),{once:true}))
  ]).then(country=>{
    if(settled || blocked()) return;
    if(allowAutomatic(country,now()) && canRemember(storage)) load();
    else show('Choose whether to allow advertising cookies. You can keep using the tools either way.',true,false);
  }).finally(()=>unschedule(timeout));
  return ready;
}
if(typeof document!=='undefined') initAds();
