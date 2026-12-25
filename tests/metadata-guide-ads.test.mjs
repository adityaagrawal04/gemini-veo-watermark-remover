import test from 'node:test'; import assert from 'node:assert/strict';
import {initAds,CHOICE_KEY,allowAutomatic,readChoice,saveChoice} from '../src/metadata-guide-ads.js';
const T=Date.parse('2026-12-26T00:00:00+05:30');
function setup(country='IN',opts={}){
  const history=[], appended=[], elements=new Map(), stored=new Map(); let count=0;
  const make=()=>({hidden:true,dataset:{},listeners:{},addEventListener(n,fn){this.listeners[n]=fn},click(){this.listeners.click?.()}});
  for(const name of ['allow','deny','reset','status'])elements.set('cl-ads-'+name,make());
  const storage={getItem:k=>stored.get(k)??null,setItem(k,v){if(opts.storageBlocked)throw Error('blocked'); stored.set(k,v)},removeItem:k=>stored.delete(k)};
  if(opts.choice) saveChoice(storage,opts.choice,T);
  const doc={getElementById:id=>elements.get(id),querySelector:()=>opts.file?{}:null,createElement:make,head:{appendChild(el){appended.push(el)}}};
  const href='https://example.test'+(opts.path??'/metadata.html')+(opts.off?'?ads=off':'');
  const loc={pathname:new URL(href).pathname,href,replace(url){history.push(url)}};
  const nav={globalPrivacyControl:!!opts.gpc};
  const fetcher=async(url,init)=>{count++;assert.equal(url,'https://api.country.is/');assert.equal(init.credentials,'omit');assert.equal(init.referrerPolicy,'no-referrer');if(opts.error)throw Error('offline');return {ok:true,json:async()=>({country})}};
  const ready=initAds({doc,nav,loc,storage,fetcher,now:()=>opts.now??T});
  return {ready,appended,history,storage,lookup:()=>count,allow:elements.get('cl-ads-allow'),deny:elements.get('cl-ads-deny'),reset:elements.get('cl-ads-reset'),status:elements.get('cl-ads-status')};
}
test('India automatically adds exactly one correct zone, no opt-in prompt',async()=>{const s=setup();await s.ready;assert.equal(s.appended.length,1);assert.equal(s.appended[0].dataset.zone,'12564262');assert.equal(s.appended[0].src,'https://nap5k.com/tag.min.js');assert.equal(s.allow.hidden,true);assert.equal(s.reset.hidden,false);s.allow.click();assert.equal(s.appended.length,1)});
test('European, US, unknown, malformed and failed country lookups need consent',async()=>{for(const [c,o] of [['DE',{}],['US',{}],[null,{}],['ind',{}],['IN',{error:true}],['IN',{storageBlocked:true}]]){const s=setup(c,o);await s.ready;assert.equal(s.appended.length,0);assert.equal(s.allow.hidden,false);s.allow.click();assert.equal(s.appended.length,1)}});
test('GPC, query opt-out, wrong page or file picker never loads or looks up',async()=>{for(const o of [{gpc:true},{off:true},{path:'/video.html'},{file:true}]){const s=setup('IN',o);await s.ready;s.allow.click();assert.equal(s.appended.length,0);assert.equal(s.lookup(),0)}});
test('saved choice persists without new country lookup, denial honored',async()=>{const a=setup('DE',{choice:'allow'}),d=setup('IN',{choice:'deny'});await a.ready;await d.ready;assert.equal(a.appended.length,1);assert.equal(d.appended.length,0);assert.equal(a.lookup(),0);assert.equal(d.lookup(),0)});
test('withdrawal persists and only reloads with ads off by user action',async()=>{const s=setup();await s.ready;s.reset.click();assert.equal(readChoice(s.storage,T),'deny');assert.equal(new URL(s.history[0]).searchParams.get('ads'),'off');assert.equal(s.history.length,1)});
test('reject on consent screen does not load or reload',async()=>{const s=setup('DE');await s.ready;s.deny.click();assert.equal(s.appended.length,0);assert.equal(s.history.length,0);assert.equal(readChoice(s.storage,T),'deny')});
test('India rule automatically shuts off at DPDP consent commencement',async()=>{const t=Date.parse('2027-05-13T00:00:00+05:30');assert.equal(allowAutomatic('IN',t),false);const s=setup('IN',{now:t});await s.ready;assert.equal(s.appended.length,0);assert.equal(s.allow.hidden,false)});
test('acceptance expires and refusal stays until changed',()=>{const s=setup('DE',{choice:'allow'});assert.equal(readChoice(s.storage,T+181*86400000),null);saveChoice(s.storage,'deny',T);assert.equal(readChoice(s.storage,T+181*86400000),'deny')});
