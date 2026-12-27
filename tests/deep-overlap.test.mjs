import test from 'node:test';import assert from 'node:assert/strict';
import {findSecondaryNear,createDeepPlan,nearbyReference} from '../src/deep-overlap.js';
import {correctCorner,cornerLuma} from '../src/persistent-overlay.js';
const region={x:0,y:0,size:96},s=48;
const mask=Float32Array.from({length:s*s},(_,i)=>{const x=Math.abs((i%s+.5)/s-.5)*2,y=Math.abs((Math.floor(i/s)+.5)/s-.5)*2;return Math.max(0,Math.min(.5,(1-Math.sqrt(x)-Math.sqrt(y))*5));});
const main={x:18,y:18,size:s,mask,gain:.6,score:.99},second={...main,x:24,y:24,gain:.5};
const blank=i=>{const a=new Uint8ClampedArray(region.size**2*4);for(let j=0;j<a.length/4;j++){const v=40+i+Math.round(j%96*.22+Math.floor(j/96)*.1);a.set([v,v+9,v+20,255],j*4);}return a;};
function blend(a,b){for(let y=0;y<b.size;y++)for(let x=0;x<b.size;x++){const t=b.mask[y*b.size+x]*b.gain,k=4*((b.y+y)*96+b.x+x);for(let c=0;c<3;c++)a[k+c]=Math.round(a[k+c]*(1-t)+255*t);}return a;}
function run(secondAt){const tracker=createDeepPlan(),masks=new Map([[s,mask]]);let previous=null;
 for(let i=0;i<24;i++){const a=blend(blank(i),main);const g=secondAt(i);if(g)blend(a,{...second,gain:g});correctCorner(a,region,main);const c=findSecondaryNear(cornerLuma(a),main,region,masks,previous);previous=c;tracker.push({timestamp:i/24,primary:main,candidate:c,rgba:a});}return tracker.finish();}
test('mid-clip reconfirmed duplicate is detected beyond the opening and only in its visible run',()=>{
 const p=run(i=>i>=8&&i<=13?.5-(i-8)*.055:0);
 assert.deepEqual(p.rows.flatMap((r,i)=>r.secondary?[i]:[]),[8,9,10,11,12,13]);assert.equal(p.runs,1);assert.ok(nearbyReference(p.rows[8]));
});
test('single-frame false alarm and clean single overlay are left alone by the second pass',()=>{
 assert.equal(run(i=>i===10?.5:0).confirmed,0);assert.equal(run(()=>0).confirmed,0);
});
test('deep plan cannot spend beyond the reference-memory budget',()=>{
 const t=createDeepPlan(0),rgba=blank(0);
 t.push({timestamp:0,primary:main,candidate:null,rgba});
 for(let i=1;i<=3;i++)t.push({timestamp:i/24,primary:main,candidate:{...second,strong:true},rgba});
 for(let i=4;i<=6;i++)t.push({timestamp:i/24,primary:main,candidate:null,rgba});
 const p=t.finish();assert.equal(p.confirmed,3);assert.equal(nearbyReference(p.rows[2]),null);
});
