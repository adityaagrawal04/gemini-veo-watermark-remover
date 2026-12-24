import {test} from 'node:test';import assert from 'node:assert/strict';
import {invertPixels,blendPixels,presetFor,boxFor} from '../src/engine.js';
test('alpha round-trip approximately recovers translucent pixels',()=>{const original=new Uint8ClampedArray([30,80,130,255,120,160,200,255,10,15,25,255]);const a=new Float32Array([.3,.55,0]);const copy=original.slice();blendPixels(copy,a);invertPixels(copy,a);copy.forEach((v,i)=>assert.ok(Math.abs(v-original[i])<=2));});
test('no mask keeps image unchanged',()=>{const p=new Uint8ClampedArray([255,14,78,127]);invertPixels(p,new Float32Array([.7]),0);assert.deepEqual([...p],[255,14,78,127]);});
test('high alpha and invalid values stay clamped',()=>{const p=new Uint8ClampedArray([0,255,128,255]);invertPixels(p,new Float32Array([1]),1.5);assert.deepEqual([...p],[0,255,0,255]);});
test('geometry clamps masks inside small and large images',()=>{for(const wh of [[40,30],[720,1280],[3000,2000]])for(const k of ['classic','inset','veo','videoCorner']){const [w,h]=wh,b=boxFor(presetFor(k,w,h),w,h,{scale:1.8,dx:100000,dy:-100000,gain:1});assert.ok(b.x>=0&&b.y>=0&&b.x+b.size<=w&&b.y+b.size<=h);}});
