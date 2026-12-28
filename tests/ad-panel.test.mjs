import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';
const script=fs.readFileSync(new URL('../src/ad-panel.js',import.meta.url),'utf8');const token='a'.repeat(32);
function setup({standalone=false,hash='#'+token,off=false}={}){
 const handlers={},messages=[],tags=[];const parent={postMessage:(m,to)=>messages.push([m,to])};
 const window={parent,addEventListener:(n,fn)=>handlers[n]=fn};if(standalone)window.parent=window;
 const href='https://example.test/ad-panel.html'+(off?'?ads=off':'')+hash;
 const location=new URL(href);const document={createElement:()=>({dataset:{},handlers:{},addEventListener(n,fn){this.handlers[n]=fn}}),head:{querySelector:()=>({nextSibling:null}),insertBefore:tag=>tags.push(tag)},getElementById:()=>({textContent:''})};
 vm.runInNewContext(script,{window,location,document,URL});
 return {tags,messages,send:(event={})=>handlers.message?.({source:parent,origin:'https://example.test',data:{type:'clearlayer-ad-panel-start',token},...event})};
}
test('standalone, invalid nonce and ads=off never request a provider tag',()=>{for(const opts of [{standalone:true},{hash:'#bad'},{off:true}]){const s=setup(opts);s.send();assert.equal(s.tags.length,0)}});
test('only the actual expected-origin parent with token can enable exactly one provider tag',()=>{const s=setup();s.send({origin:'https://evil.test'});s.send({source:{}});s.send({data:{type:'clearlayer-ad-panel-start',token:'invalid'}});assert.equal(s.tags.length,0);s.send();s.send();assert.equal(s.tags.length,1);const t=s.tags[0];assert.equal(t.dataset.zone,'12564262');assert.equal(t.src,'https://nap5k.com/tag.min.js');t.handlers.load();assert.equal(s.messages[0][0].state,'loaded');assert.equal(s.messages[0][1],'https://example.test')});
