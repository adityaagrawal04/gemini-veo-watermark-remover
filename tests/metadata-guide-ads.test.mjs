import test from 'node:test'; import assert from 'node:assert/strict';
import {initAds,AD_ZONE,AD_SCRIPT,GUIDE_FILES,CHOICE_KEY,allowAutomatic,readChoice,saveChoice} from '../src/metadata-guide-ads.js';
const T=Date.parse('2026-12-26T00:00:00+05:30');
function setup(country='IN',opts={}){
  const history=[], appended=[], elements=new Map(), stored=new Map(); let count=0;
  const make=()=>({hidden:true,dataset:{},listeners:{},addEventListener(n,fn){this.listeners[n]=fn},click(){this.listeners.click?.()}});
  for(const name of ['allow','deny','reset','status'])elements.set('cl-ads-'+name,make());elements.set('cl-ad-disclosure',make());elements.set('advertising-choices',make());
  const storage={getItem:k=>stored.get(k)??null,setItem(k,v){if(opts.storageBlocked)throw Error('blocked'); stored.set(k,v)},removeItem:k=>stored.delete(k)};
  if(opts.choice) saveChoice(storage,opts.choice,T);
  const doc={getElementById:id=>elements.get(id),querySelector:()=>opts.file?{}:null,createElement:make,head:{appendChild(el){appended.push(el)}}};
  const href='https://example.test'+(opts.path??'/metadata.html')+(opts.off?'?ads=off':'');
  const loc={pathname:new URL(href).pathname,href,replace(url){history.push(url)}};
  const nav={globalPrivacyControl:!!opts.gpc};
  const fetcher=async(url,init)=>{count++;assert.equal(url,'https://api.country.is/');assert.equal(init.credentials,'omit');assert.equal(init.referrerPolicy,'no-referrer');if(opts.error)throw Error('offline');return {ok:true,json:async()=>({country})}};
  const ready=initAds({doc,nav,loc,storage,fetcher,now:()=>opts.now??T});
  return {ready,appended,history,storage,lookup:()=>count,allow:elements.get('cl-ads-allow'),deny:elements.get('cl-ads-deny'),reset:elements.get('cl-ads-reset'),status:elements.get('cl-ads-status'),disclosure:elements.get('cl-ad-disclosure'),container:elements.get('advertising-choices')};
}
test('India automatically adds exactly one correct zone, no opt-in prompt',async()=>{const s=setup();await s.ready;assert.equal(s.appended.length,1);assert.equal(s.appended[0].dataset.zone,'12564262');assert.equal(s.appended[0].src,'https://nap5k.com/tag.min.js');assert.equal(s.allow.hidden,true);assert.equal(s.reset.hidden,false);s.allow.click();assert.equal(s.appended.length,1)});
test('European, US, unknown, malformed and failed country lookups need consent',async()=>{for(const [c,o] of [['DE',{}],['US',{}],[null,{}],['ind',{}],['IN',{error:true}],['IN',{storageBlocked:true}]]){const s=setup(c,o);await s.ready;assert.equal(s.appended.length,0);assert.equal(s.allow.hidden,false);s.allow.click();assert.equal(s.appended.length,1)}});
test('GPC, query opt-out, wrong page or file picker never loads or looks up',async()=>{for(const o of [{gpc:true},{off:true},{path:'/video.html'},{file:true}]){const s=setup('IN',o);await s.ready;s.allow.click();assert.equal(s.appended.length,0);assert.equal(s.lookup(),0)}});
test('saved choice persists without new country lookup, denial honored',async()=>{const a=setup('DE',{choice:'allow'}),d=setup('IN',{choice:'deny'});await a.ready;await d.ready;assert.equal(a.appended.length,1);assert.equal(d.appended.length,0);assert.equal(a.lookup(),0);assert.equal(d.lookup(),0)});
test('withdrawal persists and only reloads with ads off by user action',async()=>{const s=setup();await s.ready;s.reset.click();assert.equal(readChoice(s.storage,T),'deny');assert.equal(new URL(s.history[0]).searchParams.get('ads'),'off');assert.equal(s.history.length,1)});
test('reject on consent screen does not load or reload',async()=>{const s=setup('DE');await s.ready;s.deny.click();assert.equal(s.appended.length,0);assert.equal(s.history.length,0);assert.equal(readChoice(s.storage,T),'deny')});
test('India rule automatically shuts off at DPDP consent commencement',async()=>{const t=Date.parse('2027-05-13T00:00:00+05:30');assert.equal(allowAutomatic('IN',t),false);const s=setup('IN',{now:t});await s.ready;assert.equal(s.appended.length,0);assert.equal(s.allow.hidden,false)});
test('acceptance expires and refusal stays until changed',()=>{const s=setup('DE',{choice:'allow'});assert.equal(readChoice(s.storage,T+181*86400000),null);saveChoice(s.storage,'deny',T);assert.equal(readChoice(s.storage,T+181*86400000),'deny')});

function editorSetup(opts={}){
  const appended=[],history=[],frameMessages=[],elements=new Map(),stored=new Map(),listeners=new Map(),timers=new Map();
  let serial=0,lookups=0;
  const make=()=>({hidden:true,dataset:{},attrs:{},listeners:{},addEventListener(n,fn){this.listeners[n]=fn},click(){this.listeners.click?.()},setAttribute(k,v){this.attrs[k]=v},remove(){this.removed=true},contentWindow:{postMessage:(m,to)=>frameMessages.push([m,to])}});
  for(const name of ['allow','deny','reset','status'])elements.set('cl-ads-'+name,make());elements.set('cl-ad-disclosure',make());elements.set('advertising-choices',make());
  const rail={hidden:true,appendChild(el){appended.push(el)}},head={appended:[],appendChild(el){this.appended.push(el)}};
  elements.set('cl-ad-panel',rail);
  const doc={getElementById:id=>elements.get(id),querySelector:()=>opts.noPicker?null:{},createElement:make,head};
  const href='https://example.test'+(opts.path??'/index.html')+(opts.off?'?ads=off':'');
  const loc={pathname:new URL(href).pathname,href,replace(url){history.push(url)}};
  const storage={getItem:k=>stored.get(k)??null,setItem(k,v){if(opts.storageBlocked)throw Error('blocked');stored.set(k,v)},removeItem:k=>stored.delete(k)};
  if(opts.choice)saveChoice(storage,opts.choice,T);
  const host={addEventListener:(n,fn)=>listeners.set(n,fn),removeEventListener:n=>listeners.delete(n)};
  const token='a'.repeat(32);
  const ready=initAds({doc,host,nav:{globalPrivacyControl:!!opts.gpc},loc,storage,fetcher:async(_url,request)=>{lookups++;assert.equal(request.credentials,'omit');return{ok:true,json:async()=>({country:'country' in opts?opts.country:'IN'})}},now:()=>T,tokenFactory:()=>token,schedule:fn=>{const id=++serial;timers.set(id,fn);return id;},unschedule:id=>timers.delete(id)});
  function send(state,{origin='null',tokenOverride=token,source=appended[0]?.contentWindow}={}){
    listeners.get('message')?.({origin,source,data:{type:'clearlayer-ad-panel-status',token:tokenOverride,state}})
  }
  return {ready,appended,head,rail,history,frameMessages,lookups:()=>lookups,send,allow:elements.get('cl-ads-allow'),deny:elements.get('cl-ads-deny'),reset:elements.get('cl-ads-reset'),status:elements.get('cl-ads-status'),disclosure:elements.get('cl-ad-disclosure'),container:elements.get('advertising-choices'),storage,token};
}

test('all seven information guides enable the exact zone, no file picker',async()=>{for(const page of GUIDE_FILES){const s=setup('IN',{path:'/'+page});await s.ready;assert.equal(s.appended.length,1);assert.equal(s.appended[0].dataset.zone,AD_ZONE);assert.equal(s.appended[0].src,AD_SCRIPT)}});
test('editor root and video load one sandboxed iframe, never the provider in the parent',async()=>{for(const path of ['/','/index.html','/video.html']){const s=editorSetup({path});await s.ready;assert.equal(s.head.appended.length,0);assert.equal(s.appended.length,1);const frame=s.appended[0];assert.equal(frame.attrs.sandbox,'allow-scripts');assert.equal(frame.attrs.referrerpolicy,'no-referrer');assert.equal(new URL(frame.src).pathname,'/ad-panel.html');assert.equal(new URL(frame.src).hash,'#'+s.token);frame.listeners.load();frame.listeners.load();assert.deepEqual(s.frameMessages,[[{type:'clearlayer-ad-panel-start',token:s.token},'*']]);assert.equal(s.reset.hidden,false);s.send('loaded',{origin:'https://example.test'});assert.match(s.status.textContent,/Loading/);s.send('loaded');assert.match(s.status.textContent,/Banner availability varies/);s.reset.click();assert.equal(frame.removed,true);assert.equal(s.rail.hidden,true);assert.equal(s.history.length,0);assert.equal(readChoice(s.storage,T),'deny');assert.match(s.status.textContent,/session is unchanged/);s.allow.click();assert.equal(s.head.appended.length,0);assert.equal(s.appended.length,2)}});
test('editor unknown and regulated country require affirmative consent; denial or GPC never creates iframe',async()=>{for(const country of ['DE','GB','US',null]){const s=editorSetup({country});await s.ready;assert.equal(s.appended.length,0);assert.equal(s.allow.hidden,false);s.deny.click();assert.equal(s.appended.length,0);assert.equal(readChoice(s.storage,T),'deny');s.allow.click();assert.equal(s.appended.length,1)}for(const o of [{gpc:true},{off:true},{choice:'deny'},{path:'/metadata-editor.html'},{noPicker:true}]){const s=editorSetup(o);await s.ready;assert.equal(s.appended.length,0);assert.equal(s.head.appended.length,0);assert.equal(s.lookups(),0)}});
test('editor child errors are reported without reload or parent script',async()=>{const s=editorSetup({choice:'allow'});await s.ready;const frame=s.appended[0];s.send('error',{tokenOverride:'invalid'});assert.equal(frame.removed,undefined);s.send('error');assert.equal(frame.removed,true);assert.equal(s.head.appended.length,0);assert.equal(s.history.length,0);assert.match(s.status.textContent,/unavailable/)});

test('live ad area is minimal; privacy explanation appears before consent',async()=>{const i=editorSetup({country:'IN'}),g=setup('IN'),e=editorSetup({country:'DE'}),u=setup('US');await Promise.all([i.ready,g.ready,e.ready,u.ready]);assert.equal(i.container.hidden,false);assert.equal(i.disclosure.hidden,true);assert.equal(i.status.hidden,true);assert.equal(g.container.hidden,true);for(const s of [e,u]){assert.equal(s.container.hidden,false);assert.equal(s.disclosure.hidden,false);assert.equal(s.status.hidden,false);s.allow.click();assert.equal(s.disclosure.hidden,true);assert.equal(s.status.hidden,true)}assert.equal(e.container.hidden,false);assert.equal(u.container.hidden,true);});
