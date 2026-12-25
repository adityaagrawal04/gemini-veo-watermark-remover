import test from 'node:test';
import assert from 'node:assert/strict';
import {cropBox} from '../src/crop.js';
test('crop box preserves original dimensions at zero margins',()=>assert.deepEqual(cropBox(320,240),{x:0,y:0,width:320,height:240}));
test('crop computes explicit pixel bounds and even video dimensions',()=>{assert.deepEqual(cropBox(320,240,{top:5,left:10,right:12,bottom:10}),{x:32,y:12,width:250,height:204});assert.deepEqual(cropBox(321,241,{right:1,bottom:1},true),{x:0,y:0,width:318,height:238})});
test('invalid geometry rejected; slider values constrained',()=>{assert.throws(()=>cropBox(0,0));assert.deepEqual(cropBox(100,100,{left:-10,right:999}),{x:0,y:0,width:65,height:100})});

import {videoOutputSize} from '../src/crop.js';
test('quick output preserves aspect ratio, never upscales, and leaves other presets unchanged',()=>{assert.deepEqual(videoOutputSize(1080,1920,'quick'),{width:720,height:1280});assert.deepEqual(videoOutputSize(1920,1080,'quick'),{width:1280,height:720});assert.deepEqual(videoOutputSize(640,360,'quick'),{width:640,height:360});assert.deepEqual(videoOutputSize(1080,1920,'fast'),{width:1080,height:1920});});
