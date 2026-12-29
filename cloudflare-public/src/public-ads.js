// Monetag In-Page Push, provider-issued script for zone 12591321.
// Only the public information origin loads this module. Never access or transfer media.
const KEY='clearlayer.public-ad-consent.v1',OFF='clearlayer.ads.off',MAX=180*86400000;
// Automatic India delivery stops when current consent configuration expires.
const INDIA_AUTOMATIC_UNTIL=Date.parse('2027-05-13T00:00:00+05:30');
const choice=document.getElementById('advertising-choices'),allow=document.getElementById('cl-ads-allow'),deny=document.getElementById('cl-ads-deny'),reset=document.getElementById('cl-ads-reset');
let off=new URL(location.href).searchParams.get('ads')==='off';try{if(off)sessionStorage.setItem(OFF,'1');else off=sessionStorage.getItem(OFF)==='1';}catch{}
const gpc=navigator.globalPrivacyControl===true;let loaded=false;
const production=location.hostname==='gemini-veo-watermark-remover.pages.dev';
function preference(){let raw=null;try{raw=localStorage.getItem(KEY);}catch{}if(!raw)try{raw=sessionStorage.getItem(KEY);}catch{}try{const p=JSON.parse(raw||'null');return p?.decision==='reject'?'reject':p?.decision==='allow'&&Date.now()-p.time<MAX?'allow':null;}catch{return null;}}
function save(decision){const value=JSON.stringify({decision,time:Date.now()});try{localStorage.setItem(KEY,value);return true;}catch{}try{sessionStorage.setItem(KEY,value);return true;}catch{return false;}}
function show(){if(choice){choice.hidden=false;choice.scrollIntoView({behavior:'smooth',block:'nearest'});}}
function load(){if(!production||loaded||off||gpc||preference()==='reject'||document.querySelector('input[type=file]'))return;loaded=true;if(choice)choice.hidden=true;const s=document.createElement('script');s.dataset.zone='12591321';s.src='https://nap5k.com/tag.min.js';(document.body||document.documentElement).appendChild(s);}
if(reset)reset.onclick=show;if(allow&&(off||gpc))allow.disabled=true;if(allow)allow.onclick=()=>{if(off||gpc)return;save('allow');load();};if(deny)deny.onclick=()=>{const persisted=save('reject');if(choice)choice.hidden=true;if(loaded){if(persisted)location.reload();else{const u=new URL(location.href);u.searchParams.set('ads','off');location.replace(u.href);}}};
async function init(){if(!production||off||gpc||preference()==='reject'||(location.pathname==='/'&&location.hash==='#video'))return;if(preference()==='allow'){load();return;}try{const response=await fetch('https://api.country.is/',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(3500)});if(response.ok&&(await response.json()).country==='IN'&&Date.now()<INDIA_AUTOMATIC_UNTIL){load();return;}}catch{}if(choice)choice.hidden=false;}
init();
