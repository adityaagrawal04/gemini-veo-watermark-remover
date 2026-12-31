// Video-wide calibration for a fixed, translucent visible overlay.
// Every frame must independently support the calibrated shape. Only the
// estimated geometry and opacity are shared; no blind edits on a miss.
import {fitKnownLuma,fitTemporalLuma} from './patch-fit.js?v=74';
import {invertPixels} from './engine.js';
const median=a=>{const b=[...a].sort((x,y)=>x-y);return b[Math.floor(b.length/2)];};
export function cornerLuma(rgba){return Float32Array.from({length:rgba.length/4},(_,i)=>Math.min(rgba[4*i],rgba[4*i+1],rgba[4*i+2]));}
const fit=(luma,stride,box,region,opts)=>fitKnownLuma(luma,stride,box.x-region.x,box.y-region.y,box.mask,box.size,opts);
const inBounds=(b,r)=>b.x>=r.x&&b.y>=r.y&&b.x+b.size<=r.x+r.size&&b.y+b.size<=r.y+r.size;
export function calibratePersistent(samples,boxes,region){
 if(samples.length<8)return null;
 let best=null;
 for(const box of boxes){
  if(!inBounds(box,region))continue;
  const fits=samples.map(s=>fit(s.luma,region.size,box,region,{minGain:.12,minAgreement:.68,minCoverage:7})).filter(Boolean);
  const strong=fits.filter(f=>f.score>=.90);
  if(fits.length<Math.ceil(samples.length*.75)||strong.length<Math.ceil(samples.length*.30))continue;
  const gain=median(strong.map(f=>f.gain));
  const coherent=fits.filter(f=>Math.abs(f.gain-gain)<=Math.max(.12,gain*.35));
  if(coherent.length<Math.ceil(samples.length*.75))continue;
  const merit=coherent.length+strong.length*.5;
  if(!best||merit>best.merit)best={...box,gain,merit};
 }
 if(best)return best;
 // A high-texture background can obscure the contour in individual frames
 // despite the same translucent mark recurring throughout the clip. Require
 // strong temporal contour agreement, independently plausible majority fits
 // and at least two strong single-frame matches before relaxing frame checks.
 for(const box of boxes){
  if(!inBounds(box,region))continue;
  const temporal=fitTemporalLuma(samples.map(s=>s.luma),region.size,box.x-region.x,box.y-region.y,box.mask,box.size);
  if(!temporal)continue;
  const fits=samples.map(s=>fit(s.luma,region.size,box,region,{minGain:.12,minAgreement:.40,minCoverage:8})).filter(Boolean);
  const coherent=fits.filter(f=>Math.abs(f.gain-temporal.gain)<=Math.max(.12,temporal.gain*.30));
  const strong=coherent.filter(f=>f.score>=.85);
  if(coherent.length<Math.ceil(samples.length*.75)||strong.length<2)continue;
  const gain=median(strong.map(f=>f.gain)),merit=coherent.length+temporal.score;
  if(!best||merit>best.merit)best={...box,gain,merit,temporal:true};
 }
 return best;
}
export function matchPersistent(luma,profile,region){
 if(!profile)return null;
 const f=fit(luma,region.size,profile,region,{minGain:Math.max(.09,profile.gain*(profile.temporal?.65:.55)),minAgreement:profile.temporal?.35:.45,minCoverage:profile.temporal?8:7});
 if(!f||f.gain>profile.gain*1.45)return null;
 return {...profile,score:f.score};
}
// Apply a known mask to the bounded corner buffer (no full-frame readback).
export function correctCorner(rgba,region,box,gain=box.gain){
 if(!inBounds(box,region))return;
 const s=box.size,x=box.x-region.x,y=box.y-region.y,stride=region.size;
 const patch=new Uint8ClampedArray(s*s*4);
 for(let j=0;j<s;j++){const at=((y+j)*stride+x)*4;patch.set(rgba.subarray(at,at+s*4),j*s*4);}
 invertPixels(patch,box.mask,gain);
 for(let j=0;j<s;j++){const at=((y+j)*stride+x)*4;rgba.set(patch.subarray(j*s*4,(j+1)*s*4),at);}
}
// Some generated clips carry a second, slightly displaced opening mark.
// Accept a second shape only if three distinct consecutive opening samples
// independently agree at one geometry after the first correction.
export function calibrateOpeningDuplicate(opening,profile,region){
 if(!profile||opening.length<3)return null;
 const lumas=opening.slice(0,3).map(s=>{
  const a=new Uint8ClampedArray(s.rgba);correctCorner(a,region,profile);return cornerLuma(a);
 });
 const step=Math.max(1,Math.round(profile.size/24)),limit=Math.floor(profile.size*.27/step)*step;
 let best=null;
 for(let dy=-limit;dy<=limit;dy+=step)for(let dx=-limit;dx<=limit;dx+=step){
  if(Math.hypot(dx,dy)<profile.size*.07)continue;
  const b={...profile,x:profile.x+dx,y:profile.y+dy};
  if(!inBounds(b,region))continue;
  const fits=lumas.map(l=>fit(l,region.size,b,region,{minGain:.16,minAgreement:.62,minCoverage:7}));
  if(fits.some(f=>!f))continue;
  const merit=fits.reduce((s,f)=>s+f.score,0)/fits.length;
  if(!best||merit>best.merit)best={...b,gain:median(fits.map(f=>f.gain)),merit};
 }
 return best;
}
export function matchOpeningDuplicate(luma,profile,region){
 if(!profile)return null;
 const f=fit(luma,region.size,profile,region,{minGain:.065,minAgreement:.49,minCoverage:7});
 if(!f||f.gain>Math.max(.2,profile.gain*1.6))return null;
 return {...profile,gain:f.gain,score:f.score};
}

// For an independently confirmed fading duplicate, a nearby later frame
// can provide the real underlying texture. Only accept a close match on the
// surrounding, unedited pixels, and blend only a feathered glyph footprint.
export function openingReference(sample,primary,duplicate,region){
 if(!sample||!primary||!duplicate||!matchPersistent(sample.luma,primary,region))return null;
 const a=new Uint8ClampedArray(sample.rgba);correctCorner(a,region,primary);
 return matchOpeningDuplicate(cornerLuma(a),duplicate,region)?null:a;
}
export function restoreOpeningDuplicate(rgba,reference,primary,duplicate,region){
 if(!reference)return null;
 const s=duplicate.size,stride=region.size,pad=Math.max(3,Math.round(s/16)),radius=Math.max(3,Math.min(12,Math.round(s/4)));
 const ax=primary.x-region.x,ay=primary.y-region.y,bx=duplicate.x-region.x,by=duplicate.y-region.y;
 const x0=Math.min(ax,bx)-pad,y0=Math.min(ay,by)-pad,x1=Math.max(ax+primary.size,bx+s)+pad,y1=Math.max(ay+primary.size,by+s)+pad;
 const margin=Math.max(6,Math.round(s/5)),points=[];
 for(let y=Math.max(radius,y0-margin);y<Math.min(stride-radius,y1+margin);y+=2)
  for(let x=Math.max(radius,x0-margin);x<Math.min(stride-radius,x1+margin);x+=2)
   if(x<x0||x>=x1||y<y0||y>=y1)points.push([x,y]);
 if(points.length<60)return null;
 let best=null;
 for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
  let err=0;
  for(const [x,y] of points){const a=(y*stride+x)*4,b=((y+dy)*stride+x+dx)*4;for(let k=0;k<3;k++)err+=Math.abs(rgba[a+k]-reference[b+k]);}
  const score=err/(points.length*3);
  if(!best||score<best.score)best={dx,dy,score};
 }
 if(!best||best.score>7)return null;
 const feather=Math.max(3,Math.round(s/12)),solid=Math.max(1,Math.round(feather/2));
 const left=Math.max(0,bx-feather),top=Math.max(0,by-feather),right=Math.min(stride,bx+s+feather),bottom=Math.min(stride,by+s+feather);
 if(left+best.dx<0||top+best.dy<0||right+best.dx>stride||bottom+best.dy>stride)return null;
 for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
  let distance=Infinity,rx=x-bx,ry=y-by;
  for(let dy=-feather;dy<=feather;dy++)for(let dx=-feather;dx<=feather;dx++){
   const px=rx+dx,py=ry+dy;if(px<0||px>=s||py<0||py>=s||duplicate.mask[py*s+px]<.008)continue;
   distance=Math.min(distance,Math.hypot(dx,dy));
  }
  if(distance>feather)continue;
  const w=distance<=solid?1:Math.max(0,(feather-distance)/(feather-solid));
  const a=(y*stride+x)*4,b=((y+best.dy)*stride+x+best.dx)*4;
  for(let k=0;k<3;k++)rgba[a+k]=Math.round(rgba[a+k]*(1-w)+reference[b+k]*w);
 }
 return {x:left+region.x,y:top+region.y,width:right-left,height:bottom-top,score:best.score};
}
