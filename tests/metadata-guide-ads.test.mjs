import test from 'node:test'; import assert from 'node:assert/strict';
import {initAds,AD_ZONE,AD_SCRIPT,GUIDE_FILES,CHOICE_KEY,allowAutomatic,readChoice,saveChoice} from '../src/metadata-guide-ads.js';
const T=Date.parse('2026-12-26T00:00:00+05:30');
function editorSetup(opts={}){
  const appended=[],history=[],frameMessages=[],elements=new Map(),stored=new Map(),listeners=new Map(),timers=new Map();
  let serial=0,lookups=0;
  const make=()=>({hidden:true,dataset:{},attrs:{},listeners:{},addEventListener(n,fn){this.listeners[n]=fn},click(){this.listeners.click?.()},setAttribute(k,v){this.attrs[k]=v},remove(){this.removed=true},contentWindow:{postMessage:(m,to)=>frameMessages.push([m,to])}});
  for(const name of ['allow','deny','reset','status'])elements.set('cl-ads-'+name,make());elements.set('cl-ad-disclosure',make());elements.set('advertising-choices',make());
  const rail={hidden:true,appendChild(el){appended.push(el)}},head={appended:[],appendChild(el){this.appended.push(el)}};
  elements.set('cl-ad-panel',rail);
  const doc={getElementById:id=>elements.get(id),querySelector:()=>opts.guide?!opts.file?null:{}:opts.noPicker?null:{},createElement:make,head};
  const href='https://example.test'+(opts.path??'/index.html')+(opts.off?'?ads=off':'');
  const loc={pathname:new URL(href).pathname,href,replace(url){history.push(url)}};
  const storage={getItem:k=>stored.get(k)??null,setItem(k,v){if(opts.storageBlocked)throw Error('blocked');stored.set(k,v)},removeItem:k=>stored.delete(k)};
  if(opts.choice)saveChoice(storage,opts.choice,T);
  const host={sessionStorage:{getItem:()=>opts.sessionOff?'1':null},addEventListener:(n,fn)=>listeners.set(n,fn),removeEventListener:n=>listeners.delete(n)};
  const token='a'.repeat(32);
  const ready=initAds({doc,host,nav:{globalPrivacyControl:!!opts.gpc},loc,storage,fetcher:async(_url,request)=>{lookups++;assert.equal(request.credentials,'omit');assert.equal(request.referrerPolicy,'no-referrer');if(opts.error)throw Error('offline');return{ok:true,json:async()=>({country:'country' in opts?opts.country:'IN'})}},now:()=>opts.now??T,tokenFactory:()=>token,schedule:fn=>{const id=++serial;timers.set(id,fn);return id;},unschedule:id=>timers.delete(id)});
  function send(state,{origin='null',tokenOverride=token,source=appended[0]?.contentWindow}={}){
    listeners.get('message')?.({origin,source,data:{type:'clearlayer-ad-panel-status',token:tokenOverride,state}})
  }
  return {ready,appended,head,rail,history,frameMessages,lookups:()=>lookups,send,allow:elements.get('cl-ads-allow'),deny:elements.get('cl-ads-deny'),reset:elements.get('cl-ads-reset'),status:elements.get('cl-ads-status'),disclosure:elements.get('cl-ad-disclosure'),container:elements.get('advertising-choices'),storage,token};
}

test('all nine information guides enable the exact zone, no file picker',async()=>{for(const page of GUIDE_FILES){const s=editorSetup({guide:true,path:'/'+page});await s.ready;assert.equal(s.appended.length,1);assert.equal(s.head.appended.length,0);assert.equal(s.appended[0].attrs.sandbox,'allow-scripts');assert.equal(new URL(s.appended[0].src).pathname,'/ad-panel.html');s.reset.click();assert.equal(s.appended[0].removed,true);assert.equal(s.history.length,0)}});
test('editor root and video load one sandboxed iframe, never the provider in the parent',async()=>{for(const path of ['/','/index.html','/video.html']){const s=editorSetup({path});await s.ready;assert.equal(s.head.appended.length,0);assert.equal(s.appended.length,1);const frame=s.appended[0];assert.equal(frame.attrs.sandbox,'allow-scripts');assert.equal(frame.attrs.referrerpolicy,'no-referrer');assert.equal(new URL(frame.src).pathname,'/ad-panel.html');assert.equal(new URL(frame.src).hash,'#'+s.token);frame.listeners.load();frame.listeners.load();assert.deepEqual(s.frameMessages,[[{type:'clearlayer-ad-panel-start',token:s.token},'*']]);assert.equal(s.reset.hidden,false);s.send('loaded',{origin:'https://example.test'});assert.match(s.status.textContent,/Loading/);s.send('loaded');assert.match(s.status.textContent,/Banner availability varies/);s.reset.click();assert.equal(frame.removed,true);assert.equal(s.rail.hidden,true);assert.equal(s.history.length,0);assert.equal(readChoice(s.storage,T),'deny');assert.match(s.status.textContent,/session is unchanged/);s.allow.click();assert.equal(s.head.appended.length,0);assert.equal(s.appended.length,2)}});
test('editor unknown and regulated country require affirmative consent; denial or GPC never creates iframe',async()=>{for(const country of ['DE','GB','US',null]){const s=editorSetup({country});await s.ready;assert.equal(s.appended.length,0);assert.equal(s.allow.hidden,false);s.deny.click();assert.equal(s.appended.length,0);assert.equal(readChoice(s.storage,T),'deny');s.allow.click();assert.equal(s.appended.length,1)}for(const o of [{gpc:true},{off:true},{choice:'deny'},{path:'/metadata-editor.html'},{noPicker:true}]){const s=editorSetup(o);await s.ready;assert.equal(s.appended.length,0);assert.equal(s.head.appended.length,0);assert.equal(s.lookups(),0)}});
test('editor child errors are reported without reload or parent script',async()=>{const s=editorSetup({choice:'allow'});await s.ready;const frame=s.appended[0];s.send('error',{tokenOverride:'invalid'});assert.equal(frame.removed,undefined);s.send('error');assert.equal(frame.removed,true);assert.equal(s.head.appended.length,0);assert.equal(s.history.length,0);assert.match(s.status.textContent,/unavailable/)});

test('all consent routes: refusal, cutoff, lookup failure, GPC and tab opt-out',async()=>{
 const guide={guide:true,path:'/metadata.html'};
 for(const opts of [{gpc:true},{off:true},{sessionOff:true},{file:true},{choice:'deny'},{path:'/about.html'}]){const s=editorSetup({...guide,...opts});await s.ready;assert.equal(s.appended.length,0);assert.equal(s.lookups(),0);}
 for(const opts of [{country:'DE'},{country:'US'},{country:null},{country:'invalid'},{error:true},{storageBlocked:true},{now:Date.parse('2027-05-13T00:00:00+05:30')}]){const s=editorSetup({...guide,...opts});await s.ready;assert.equal(s.appended.length,0);assert.equal(s.allow.hidden,false);s.allow.click();assert.equal(s.appended.length,1);assert.equal(s.head.appended.length,0);}
 const a=editorSetup({...guide,choice:'allow'});await a.ready;assert.equal(a.lookups(),0);assert.equal(a.appended.length,1);
});
test('180-day acceptance expiry; refusal retained',()=>{const s=editorSetup({choice:'allow'});assert.equal(readChoice(s.storage,T+181*86400000),null);saveChoice(s.storage,'deny',T);assert.equal(readChoice(s.storage,T+181*86400000),'deny')});
test('retired guide pages do not mount an ad panel or run any script',async()=>{
 const {readFileSync}=await import('node:fs');
 for(const page of GUIDE_FILES){const html=readFileSync(new URL('../'+page,import.meta.url),'utf8');
 assert.match(html,/http-equiv="refresh" content="0; url=https:\/\/gemini-veo-watermark-remover\.pages\.dev\//);assert.doesNotMatch(html,/<script\b|<iframe\b|id="cl-ad-panel"/i);assert.match(html,/name="referrer" content="no-referrer"/);}
});
test('no provider insertion code in parent',async()=>{const {readFileSync}=await import('node:fs');const code=readFileSync(new URL('../src/metadata-guide-ads.js',import.meta.url),'utf8');assert.doesNotMatch(code,/createElement\(['"]script['"]\)/);});
