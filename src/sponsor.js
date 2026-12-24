import {sponsorConfig} from './ads-config.js';
function link(){
 if(!sponsorConfig.enabled)return null;
 try{const u=new URL(sponsorConfig.directLink);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}
}
export function initSponsor(){
 const destination=link(),slot=document.getElementById('sponsorSlot'),dialog=document.getElementById('sponsorDialog');
 if(!destination||!slot||!dialog)return;
 const anchors=[slot.querySelector('a'),dialog.querySelector('a')];for(const a of anchors){a.href=destination;a.setAttribute('aria-label',sponsorConfig.label);}
 slot.hidden=false;const notice=document.getElementById('adNotice');if(notice)notice.textContent='Media stays local. Optional sponsor links open external sites.';
}
export function maybeOfferSponsor(){
 const destination=link(),dialog=document.getElementById('sponsorDialog');if(!destination||!dialog)return;
 try{const last=Number(sessionStorage.getItem('clSponsorLast')||0);if(Date.now()-last<sponsorConfig.cooldownMinutes*60000)return;sessionStorage.setItem('clSponsorLast',String(Date.now()));}catch{}
 if(!dialog.open)dialog.showModal();
}
