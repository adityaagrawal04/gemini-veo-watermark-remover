// Monetag Multitag, provider-issued script for zone 328755.
// Public landing pages only. Provider code runs in an opaque sandbox, not the first-party document.
const KEY='clearlayer.public-ad-consent.v1',OFF='clearlayer.ads.off',MAX=180*86400000;
// Automatic India delivery stops when current consent configuration expires.
const INDIA_AUTOMATIC_UNTIL=Date.parse('2027-05-13T00:00:00+05:30');
const choice=document.getElementById('advertising-choices'),allow=document.getElementById('cl-ads-allow'),deny=document.getElementById('cl-ads-deny'),reset=document.getElementById('cl-ads-reset');
let off=new URL(location.href).searchParams.get('ads')==='off';try{if(off)sessionStorage.setItem(OFF,'1');else off=sessionStorage.getItem(OFF)==='1';}catch{}
const gpc=navigator.globalPrivacyControl===true;let loaded=false;
const production=location.hostname==='gemini-veo-watermark-remover.pages.dev';
// Provider-issued Direct Link. This is a normal, explicitly sponsored external link, not executable ad code.
const SPONSOR_URL='https://uplcm.com/4/12600385';
function preference(){let raw=null;try{raw=localStorage.getItem(KEY);}catch{}if(!raw)try{raw=sessionStorage.getItem(KEY);}catch{}try{const p=JSON.parse(raw||'null');return p?.decision==='reject'?'reject':p?.decision==='allow'&&Date.now()-p.time<MAX?'allow':null;}catch{return null;}}
function save(decision){const value=JSON.stringify({decision,time:Date.now()});try{localStorage.setItem(KEY,value);return true;}catch{}try{sessionStorage.setItem(KEY,value);return true;}catch{return false;}}
function show(){if(choice){choice.hidden=false;choice.scrollIntoView({behavior:'smooth',block:'nearest'});}}
function sponsor(anchor,position='after'){
 if(!anchor)return;
 const panel=document.createElement('aside');panel.className='sponsor-offer';panel.setAttribute('aria-label','Sponsored offer');
 const label=document.createElement('span');label.textContent='Sponsored content';
 const link=document.createElement('a');link.href=SPONSOR_URL;link.target='_blank';link.rel='sponsored nofollow noopener noreferrer';link.referrerPolicy='no-referrer';link.textContent='Open sponsored offer ↗';link.setAttribute('aria-label','Open sponsored offer in a new tab');
 panel.append(label,link);
 if(position==='before')anchor.before(panel);else anchor.after(panel);
}
function load(){
 if(!production||loaded||off||gpc||preference()==='reject'||document.querySelector('input[type=file]')||location.pathname.startsWith('/editor/'))return;
 loaded=true;if(choice)choice.hidden=true;
 // Keep the sponsor independent of the Multitag frame, including when that frame has no fill.
 // The actual upload/export buttons do not open an ad or pass a filename to the sponsor.
 const hero=document.querySelector('.hero-cta-row');
 if(hero){
  sponsor(hero);
  sponsor(document.querySelector('.direct-video-panel iframe'),'before');
 }else if(choice){sponsor(choice,'before');}

 const bytes=new Uint8Array(16);crypto.getRandomValues(bytes);const token=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 const rail=document.createElement('aside');rail.className='public-ad-rail';rail.hidden=false;rail.setAttribute('aria-label','Sponsored content');
 const label=document.createElement('div');label.className='public-ad-label';label.textContent='Sponsored content';
 const frame=document.createElement('iframe');frame.title='Sponsored content';frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('referrerpolicy','no-referrer');frame.setAttribute('allow',"camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'; clipboard-read 'none'; clipboard-write 'none'; usb 'none'");
 frame.src='/ad-slot.html?v=3#'+token;
 rail.append(label,frame);
 const parent=choice?.parentElement||document.querySelector('main')||document.body;
 const anchor=parent.querySelector('.hero-grid')?.parentElement;
 let started=false;let watchdog;
 const cleanup=()=>{clearTimeout(watchdog);window.removeEventListener('message',report);rail.remove();};
 function report(event){
  if(event.source!==frame.contentWindow||event.origin!=='null'||event.data?.type!=='clearlayer-ad-panel-status'||event.data?.token!==token)return;
  if(event.data.state==='loaded'){clearTimeout(watchdog);rail.hidden=false;}else if(event.data.state==='error')cleanup();
 }
 window.addEventListener('message',report);
 frame.addEventListener('load',()=>{if(started||off||gpc||preference()==='reject')return;started=true;frame.contentWindow?.postMessage({type:'clearlayer-ad-panel-start',token},'*');},{once:true});
 watchdog=setTimeout(cleanup,10000);
 if(anchor&&anchor.parentElement===parent)anchor.after(rail);else if(choice&&choice.parentElement===parent)choice.before(rail);else parent.append(rail);
}

if(reset)reset.onclick=show;if(allow&&(off||gpc))allow.disabled=true;if(allow)allow.onclick=()=>{if(off||gpc)return;save('allow');load();};if(deny)deny.onclick=()=>{const persisted=save('reject');if(choice)choice.hidden=true;if(loaded){if(persisted)location.reload();else{const u=new URL(location.href);u.searchParams.set('ads','off');location.replace(u.href);}}};
async function init(){if(!production||off||gpc||preference()==='reject'||(location.pathname==='/'&&location.hash==='#video'))return;if(preference()==='allow'){load();return;}try{const response=await fetch('https://api.country.is/',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(3500)});if(response.ok&&(await response.json()).country==='IN'&&Date.now()<INDIA_AUTOMATIC_UNTIL){load();return;}}catch{}if(choice)choice.hidden=false;}
init();
