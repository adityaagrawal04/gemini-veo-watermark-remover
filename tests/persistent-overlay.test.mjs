import test from 'node:test';
import assert from 'node:assert/strict';
import {calibratePersistent,matchPersistent,calibrateOpeningDuplicate,matchOpeningDuplicate,correctCorner,cornerLuma} from '../src/persistent-overlay.js';
const region={x:0,y:0,size:96},s=48;
const mask=Float32Array.from({length:s*s},(_,i)=>{const x=Math.abs((i%s+.5)/s-.5)*2,y=Math.abs((Math.floor(i/s)+.5)/s-.5)*2;return Math.max(0,Math.min(.5,(1-Math.sqrt(x)-Math.sqrt(y))*5));});
const box={x:18,y:18,size:s,mask,gain:.6},second={...box,x:24,y:24,gain:.5};
const blank=i=>{const a=new Uint8ClampedArray(region.size**2*4);for(let j=0;j<a.length/4;j++){const v=40+i*3+Math.round(j%96*.22+Math.floor(j/96)*.1);a.set([v,v+9,v+20,255],j*4);}return a;};
function blend(a,b){for(let y=0;y<b.size;y++)for(let x=0;x<b.size;x++){const t=b.mask[y*b.size+x]*b.gain,k=4*((b.y+y)*96+b.x+x);for(let c=0;c<3;c++)a[k+c]=Math.round(a[k+c]*(1-t)+255*t);}return a;}
const entry=a=>({rgba:a,luma:cornerLuma(a)});
test('stable geometry calibrates and revalidates each frame, preserving unmarked frames',()=>{
 const samples=Array.from({length:12},(_,i)=>entry(blend(blank(i),box)));
 const p=calibratePersistent(samples,[box,{...box,x:40,y:40}],region);assert.equal(p.x,18);assert.ok(Math.abs(p.gain-.6)<.03);
 const marked=blend(blank(4),box),orig=blank(4);const match=matchPersistent(cornerLuma(marked),p,region);assert.ok(match);correctCorner(marked,region,match);
 const err=marked.reduce((v,x,i)=>v+Math.abs(x-orig[i]),0)/marked.length;assert.ok(err<.5);
 assert.equal(matchPersistent(cornerLuma(blank(4)),p,region),null);
});
test('fails closed with sparse or moving marks or entirely unmarked video',()=>{
 const plain=Array.from({length:12},(_,i)=>entry(blank(i)));
 assert.equal(calibratePersistent(plain,[box],region),null);
 const sparse=plain.map((a,i)=>i<5?entry(blend(blank(i),box)):a);
 assert.equal(calibratePersistent(sparse,[box],region),null);
});
test('second opening mark requires three consecutive independent matching frames',()=>{
 const opening=[0,1,2].map(i=>entry(blend(blend(blank(i),box),{...second,gain:.5-i*.07})));
 const p=calibrateOpeningDuplicate(opening,box,region);
 assert.ok(p);assert.equal(p.x,24);assert.equal(p.y,24);
 const marked=blend(blend(blank(0),box),second);correctCorner(marked,region,box);
 const b=matchOpeningDuplicate(cornerLuma(marked),p,region);assert.ok(b);correctCorner(marked,region,b);
 assert.equal(matchOpeningDuplicate(cornerLuma(blank(3)),p,region),null);
 assert.equal(calibrateOpeningDuplicate([entry(blend(blank(0),box)),entry(blend(blank(1),box)),entry(blend(blank(2),box))],box,region),null);
});
test('motion-matched opening repair uses only neighboring texture and rejects unrelated frames',async()=>{
 const {openingReference,restoreOpeningDuplicate}=await import('../src/persistent-overlay.js');
 const plain=blank(0),ref=openingReference(entry(blend(plain.slice(),box)),box,second,region);
 assert.ok(ref);
 const a=blend(blend(plain.slice(),box),second);correctCorner(a,region,box);
 const result=restoreOpeningDuplicate(a,ref,box,second,region);assert.ok(result);
 assert.ok(a.reduce((v,x,i)=>v+Math.abs(x-plain[i]),0)/a.length<.6);
 const different=new Uint8ClampedArray(a.length).fill(230);
 assert.equal(restoreOpeningDuplicate(a,different,box,second,region),null);
});

test('temporal contour consensus identifies a persistent mark against changing texture without accepting unmarked or sparse textures',()=>{
 const textured=i=>{const a=blank(i);if(i>=3)for(let j=0;j<a.length/4;j++){
  const x=j%96,y=Math.floor(j/96),noise=Math.round(12*Math.sin(x*.73+i*1.7)+10*Math.cos(y*.82+i*.63)+6*Math.sin((x+y)*.52+i*2.83));
  for(let c=0;c<3;c++)a[j*4+c]=Math.max(0,Math.min(255,a[j*4+c]+noise));
 }return a;};
 const samples=Array.from({length:12},(_,i)=>entry(blend(textured(i),box)));
 const p=calibratePersistent(samples,[box,{...box,x:40,y:40}],region);
 assert.ok(p);assert.equal(p.temporal,true);assert.equal(p.x,box.x);assert.ok(Math.abs(p.gain-.6)<.08);
 assert.ok(matchPersistent(cornerLuma(blend(textured(6),box)),p,region));
 assert.equal(calibratePersistent(Array.from({length:12},(_,i)=>entry(textured(i))),[box],region),null);
 assert.equal(calibratePersistent(Array.from({length:12},(_,i)=>entry(i<5?blend(textured(i),box):textured(i))),[box],region),null);
});
