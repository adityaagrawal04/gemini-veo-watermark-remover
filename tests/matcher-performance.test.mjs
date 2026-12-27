import test from 'node:test';
import assert from 'node:assert/strict';
import {fitKnownPatch,fitKnownLuma} from '../src/patch-fit.js';
const min=(r,g,b)=>Math.min(r,g,b);
function alphaMask(s){return Float32Array.from({length:s*s},(_,i)=>Math.max(0,1-(Math.abs(i%s-s/2)+Math.abs(Math.floor(i/s)-s/2))/(s*.4)));}
function fixture(s,gain,pattern=0){
 const a=alphaMask(s),rgb=new Uint8ClampedArray(s*s*4);
 for(let i=0;i<a.length;i++){let x=i%s,y=Math.floor(i/s);const base=pattern?42+Math.round(12*Math.sin(x*.5+y*.3)):52;
 for(let c=0;c<3;c++)rgb[4*i+c]=Math.round((base+c*4)*(1-a[i]*gain)+255*a[i]*gain);rgb[4*i+3]=255;}
 return{a,rgb};
}
test('shared corner luminance is equivalent to isolated patches, including clipped edges',()=>{
 for(const size of [24,48,72,96])for(const gain of [0,.08,.25,.8,1])for(const pattern of [0,1]){
 const {a,rgb}=fixture(size,gain,pattern),stride=size+13,luma=new Float32Array(stride*(size+7));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){let i=(y*size+x)*4;luma[(y+3)*stride+x+5]=min(rgb[i],rgb[i+1],rgb[i+2]);}
 for(const options of [{},{minGain:.065,minAgreement:.60,minCoverage:7,validWidth:size-2,validHeight:size-2}]){
 const newResult=fitKnownLuma(luma,stride,5,3,a,size,options);
 assert.deepEqual(newResult,fitKnownPatch(rgb,a,size,options));
 }
 }
});
test('uniform unmarked patch is left unchanged',()=>{
 const {a,rgb}=fixture(72,0);
 assert.equal(fitKnownPatch(rgb,a,72),null);
});
