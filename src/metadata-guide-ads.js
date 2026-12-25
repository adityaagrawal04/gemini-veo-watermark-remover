// ClearLayer: standard Monetag In-Page Push, static information guides only.
// No file data, cookies or credentials are sent to the country-only lookup.
export const AD_ZONE = '12564262';
export const CHOICE_KEY = 'clearlayer.metadata.ads.v2';
const CONSENT_MS = 180 * 86400000;
// India's main DPDP consent provisions are scheduled to commence 2027-05-13.
// At that point all locations require consent unless a reviewed rule replaces this one.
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
export function initAds({doc=document,nav=navigator,loc=location,storage,fetcher=fetch,now=()=>Date.now()}={}) {
  const guideFile = loc.pathname.split('/').pop();
  if (!['metadata.html','video-export-troubleshooting.html','remove-photo-location-metadata.html','image-format-guide.html'].includes(guideFile) || doc.querySelector('input[type=file]')) return;
  const allow=doc.getElementById('cl-ads-allow'), deny=doc.getElementById('cl-ads-deny'),
    reset=doc.getElementById('cl-ads-reset'), status=doc.getElementById('cl-ads-status');
  if(!allow || !deny || !reset || !status) return;
  if(!storage) { try { storage=window.localStorage; } catch {} }
  let loaded=false, settled=false, currentChoice=null;
  const noAdsUrl=()=>new URL(loc.href).searchParams.get('ads')==='off';
  const blocked=()=>nav.globalPrivacyControl===true || noAdsUrl() || doc.querySelector('input[type=file]');
  const show=(message,choices=false,canDisable=false)=>{
    status.textContent=message; allow.hidden=!choices; deny.hidden=!choices; reset.hidden=!canDisable;
  };
  const load=()=>{
    if(loaded || blocked() || currentChoice==='deny') return;
    loaded=true;
    const tag=doc.createElement('script'); tag.dataset.zone=AD_ZONE;
    tag.src='https://nap5k.com/tag.min.js'; tag.async=true; tag.id='cl-ad-tag';
    tag.addEventListener('error',()=>show('The advertising network could not load. You can keep using the free tools.',false,true),{once:true});
    doc.head.appendChild(tag);
    show('Sponsored banners help keep ClearLayer free.',false,true);
  };
  const controller=new AbortController();
  const remember=(choice)=>saveChoice(storage,choice,now());
  const decline=()=>{
    currentChoice='deny'; settled=true; controller.abort(); remember('deny');
    if(loaded) { const url=new URL(loc.href); url.searchParams.set('ads','off'); loc.replace(url.href); }
    else show('Advertising cookies declined on this browser.',true,false);
  };
  deny.addEventListener('click',decline);
  reset.addEventListener('click',decline);
  allow.addEventListener('click',()=>{
    if(blocked()) return;
    currentChoice='allow'; settled=true; controller.abort(); remember('allow'); load();
  });
  if(blocked()){
    show('Advertising is off for this page or browser.'); return;
  }
  currentChoice=readChoice(storage,now());
  if(currentChoice==='deny'){ show('Advertising cookies declined on this browser.',true,false); return; }
  if(currentChoice==='allow'){ load(); return; }
  show('Checking regional advertising requirements…');
  const timeout=setTimeout(()=>controller.abort(),3000);
  const ready=Promise.race([
    detectCountry(fetcher,controller.signal),
    new Promise(resolve=>controller.signal.addEventListener('abort',()=>resolve(null),{once:true}))
  ]).then(country=>{
    if(settled || blocked()) return;
    if(allowAutomatic(country,now()) && canRemember(storage)) load();
    else show('Choose whether to allow advertising cookies. You can keep using the tools either way.',true,false);
  }).finally(()=>clearTimeout(timeout));
  return ready;
}
if(typeof document!=='undefined') initAds();
