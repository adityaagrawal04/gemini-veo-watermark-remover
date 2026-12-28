// Conservative per-frame visible-overlay alignment for auto video mode.
// A match must explain both the shape and the brightness of the local patch.
// No confident candidate => no pixel changes.
import {alphaFor,clamp,presetFor} from './engine.js';
import {fitKnownLuma} from './patch-fit.js?v=68';
const L=(r,g,b)=>Math.min(r,g,b);
export function videoSearchRegion(w,h){
 const side=Math.min(w,h,Math.max(1,Math.round(Math.min(w,h)*.36),...['classic','inset','veo','videoCorner'].map(key=>{const b=presetFor(key,w,h);return Math.max(w-b.x,h-b.y);})));
 return {x:w-side,y:h-side,size:side};
}
// Shared read-only frame data: both strict and faint passes see exactly the
// same decoded pixels. Only one native corner read and one small preview per frame.
function frameData(ctx,originX,originY,region){
 let native=null,coarse=null;
 return {
  native(){if(!native){const rgba=ctx.getImageData(region.x-originX,region.y-originY,region.size,region.size).data;native=new Float32Array(region.size*region.size);for(let i=0;i<native.length;i++)native[i]=L(rgba[i*4],rgba[i*4+1],rgba[i*4+2]);}return native;},
  small(sc,n){if(!coarse){sc.drawImage(ctx.canvas,region.x-originX,region.y-originY,region.size,region.size,0,0,n,n);const rgba=sc.getImageData(0,0,n,n).data;coarse=new Float32Array(n*n);for(let i=0;i<coarse.length;i++)coarse[i]=L(rgba[i*4],rgba[i*4+1],rgba[i*4+2]);}return coarse;},
  fit(x,y,size,mask,opts){return fitKnownLuma(this.native(),region.size,x-region.x,y-region.y,mask,size,opts);},
  sub(x,y,w,h){const all=this.native(),out=new Float32Array(w*h);for(let j=0;j<h;j++){const at=(y-region.y+j)*region.size+x-region.x;out.set(all.subarray(at,at+w),j*w);}return out;}
 };
}
async function createMatcher(w,h,enhanced=false){
 const m=Math.min(w,h),region=videoSearchRegion(w,h),side=region.size;
 const small=document.createElement('canvas');const n=Math.min(side,120);small.width=small.height=n;
 const sc=small.getContext('2d',{willReadFrequently:true});
 const rx=region.x,ry=region.y,ratio=side/n;
 const reference=await alphaFor(96);
 // Exact common geometries: validate the contour at native resolution before
 // spending work on a broad search. Does not assume the watermark is present.
 const known=await Promise.all(['classic','inset','veo','videoCorner'].map(async key=>{const b=presetFor(key,w,h);return {...b,mask:await alphaFor(b.size)};}));
 function checkKnown(frame,box){const f=frame.fit(box.x,box.y,box.size,box.mask,enhanced?{minGain:.07,minAgreement:.90}:{});
  if(!f||f.score<.88)return null;const {mask,...b}=box;return {...b,gain:f.gain,score:f.score};
 }
 function knownMatch(frame){
  // Revalidate the previous known location on EVERY frame. If it moves or
  // loses confidence, immediately fall back to the complete candidate search.
  const tracked=previous?.key?known.find(b=>b.key===previous.key):null;
  const track=tracked?checkKnown(frame,tracked):null;
  if(track&&track.score>=.94)return track;
  let best=track;for(const box of known){if(box===tracked)continue;const match=checkKnown(frame,box);if(match&&(!best||match.score>best.score))best=match;}
  return best;
 }

 function grid(count){
  const points=[];let avg=0;
  for(let j=0;j<count;j++)for(let i=0;i<count;i++){
   const u=(i+.5)/count,v=(j+.5)/count;
   const a=reference[Math.min(95,Math.floor(v*96))*96+Math.min(95,Math.floor(u*96))];
   points.push({u,v,a});avg+=a;
  }
  avg/=points.length;let aa=0,xx=0,yy=0,ax=0,ay=0;
  for(const p of points){p.x=p.u-.5;p.y=p.v-.5;xx+=p.x*p.x;yy+=p.y*p.y;ax+=(p.a-avg)*p.x;ay+=(p.a-avg)*p.y;}
  for(const p of points){p.d=p.a-avg-(enhanced?ax/xx*p.x+ay/yy*p.y:0);aa+=p.d*p.d;}
  const enhancedDev=Float64Array.from(points,p=>p.a-avg-(ax/xx*p.x+ay/yy*p.y));let enhancedAA=0;for(const d of enhancedDev)enhancedAA+=d*d;
  return {points,avg,aa,xx,yy,cache:new Map(),deviations:Float64Array.from(points,p=>p.d),xs:Float64Array.from(points,p=>p.x),ys:Float64Array.from(points,p=>p.y),enhancedDev,enhancedAA};
 }
 const coarse=grid(7),fine=grid(13),detail=grid(31);
 // A directional edge check is less sensitive to uneven backgrounds than
 // whole-patch luminance correlation. Every ray crosses the expected contour.
 function edgePairs(count){
  const pairs=[];
  for(let i=0;i<count;i++){
   const a=(i+.5)*Math.PI*2/count,dx=Math.cos(a),dy=Math.sin(a);
   const alphaAt=r=>reference[Math.max(0,Math.min(95,Math.floor((.5+dy*r)*96)))*96+Math.max(0,Math.min(95,Math.floor((.5+dx*r)*96)))];
   let r=.03;while(r<.51&&alphaAt(r)>.24)r+=.005;
   const inner=Math.max(.01,r-.05),outer=Math.min(.56,r+.05);
   const da=alphaAt(inner)-(outer>.5&&Math.abs(dx)>Math.abs(dy)?0:alphaAt(Math.min(.499,outer)));
   if(da<.22)continue;
   pairs.push({ix:.5+dx*inner,iy:.5+dy*inner,ox:.5+dx*outer,oy:.5+dy*outer,da});
  }
  return pairs;
 }
 const edgesCoarse=edgePairs(12),edgesFine=edgePairs(28);const edgeOffsets=new WeakMap();
 const edgeScratch=[];
 function edgeEvaluate(data,width,height,x,y,size,pairs,limit){
  if(x<0||y<0||x+size>width||y+size>height)return null;
  let count=0,sum=0,sq=0;
  const gains=edgeScratch;gains.length=0;let cache=edgeOffsets.get(pairs);if(!cache){cache=new Map();edgeOffsets.set(pairs,cache);}
  const key=width*65536+size;let compiled=cache.get(key);
  if(!compiled){compiled=pairs.map(p=>{const ix=Math.floor(p.ix*size),iy=Math.floor(p.iy*size),ox=Math.floor(p.ox*size),oy=Math.floor(p.oy*size);return {inside:iy*width+ix,outside:oy*width+ox,minX:Math.min(ix,ox),minY:Math.min(iy,oy),maxX:Math.max(ix,ox),maxY:Math.max(iy,oy),da:p.da};});if(cache.size>=96)cache.delete(cache.keys().next().value);cache.set(key,compiled);}
  const base=y*width+x;let tooLow=0,tooHigh=0;
  for(const p of compiled){
   if(x+p.minX<0||y+p.minY<0||x+p.maxX>=width||y+p.maxY>=height)continue;
   const inside=data[base+p.inside],outside=data[base+p.outside],d=inside-outside;
   const g=d/Math.max(5,(255-outside)*p.da);gains.push(g);if(g<(enhanced?.09:.13))tooLow++;if(g>1.5)tooHigh++;
   if(tooLow>Math.floor(pairs.length/2)||tooHigh>=pairs.length-Math.floor(pairs.length/2))return null;
  }
  if(gains.length<pairs.length*.9||tooLow>Math.floor(gains.length/2)||tooHigh>=gains.length-Math.floor(gains.length/2))return null;
  gains.sort((a,b)=>a-b);
  const gain=gains[Math.floor(gains.length/2)];
  if(gain<(enhanced?.09:.13)||gain>1.5)return null;
  const tol=Math.max(enhanced?.065:.10,gain*.27);
  for(const g of gains)if(Math.abs(g-gain)<=tol){count++;sum+=g;sq+=g*g;}
  if(count<gains.length*limit)return null;
  const score=(count/gains.length)*.85+.15*(1-Math.min(1,Math.sqrt(Math.max(0,sq/count-(sum/count)**2))/tol));
  return {x,y,size,gain,score};
 }
 const minSize=Math.max(6,Math.round(m*.035)),maxSize=Math.min(side,Math.round(m*.105));
 let previous=null;
 function evaluate(data,width,height,x,y,size,g){
  if(x<0||y<0||x+size>width||y+size>height)return null;
  let sum=0,sq=0,cross=0,sx=0,sy=0;
  const cacheKey=width*65536+size;let offsets=g.cache.get(cacheKey);
  if(!offsets){offsets=Int32Array.from(g.points,p=>Math.floor(p.v*size)*width+Math.floor(p.u*size));if(g.cache.size>=96)g.cache.delete(g.cache.keys().next().value);g.cache.set(cacheKey,offsets);}
  const base=y*width+x,dev=g.deviations,xs=g.xs,ys=g.ys;
  if(enhanced){for(let i=0;i<offsets.length;i++){const l=data[base+offsets[i]];sum+=l;sq+=l*l;cross+=dev[i]*l;sx+=xs[i]*l;sy+=ys[i]*l;}}
  else{for(let i=0;i<offsets.length;i++){const l=data[base+offsets[i]];sum+=l;sq+=l*l;cross+=dev[i]*l;}}
  const count=g.points.length,variance=sq-sum*sum/count-(enhanced?sx*sx/g.xx+sy*sy/g.yy:0);
  if(variance<(enhanced?24:36)||cross<=0)return null;
  const slope=cross/g.aa,background=sum/count-g.avg*slope;
  const gain=slope/Math.max(8,255-background),score=cross/Math.sqrt(g.aa*variance);
  if(!Number.isFinite(gain)||gain<(enhanced?.085:.10)||gain>1.65||background<-10||background>248||slope<(enhanced?6:9))return null;
  return {x,y,size,gain,score};
 }
 // Run the full coarse search once for both strict and gradient-adjusted
 // passes. Candidate order, sample coordinates, thresholds and scores match
 // the independent scans; no frame or candidate geometry is skipped.
 function fullCoarsePair(data,width,height,g){
  let strict=null,soft=null;
  const count=g.points.length,dev=g.deviations,ed=g.enhancedDev,xs=g.xs,ys=g.ys;
  function candidate(x,y,size,sum,sq,cross,sx,sy,softPass){
   const aa=softPass?g.enhancedAA:g.aa,variance=sq-sum*sum/count-(softPass?sx*sx/g.xx+sy*sy/g.yy:0);
   if(variance<(softPass?24:36)||cross<=0)return null;
   const slope=cross/aa,background=sum/count-g.avg*slope;
   const gain=slope/Math.max(8,255-background),score=cross/Math.sqrt(aa*variance);
   if(!Number.isFinite(gain)||gain<(softPass?.085:.10)||gain>1.65||background<-10||background>248||slope<(softPass?6:9))return null;
   return {x,y,size,gain,score};
  }
  for(let size=Math.max(5,Math.round(minSize/ratio));size<=Math.round(maxSize/ratio);size+=2){
   const offsets=Int32Array.from(g.points,p=>Math.floor(p.v*size)*width+Math.floor(p.u*size));
   for(let y=0;y<=height-size;y+=2)for(let x=0;x<=width-size;x+=2){
    let sum=0,sq=0,cross=0,adjusted=0,sx=0,sy=0,base=y*width+x;
    for(let i=0;i<offsets.length;i++){const l=data[base+offsets[i]];sum+=l;sq+=l*l;cross+=dev[i]*l;adjusted+=ed[i]*l;sx+=xs[i]*l;sy+=ys[i]*l;}
    strict=bestOf(strict,candidate(x,y,size,sum,sq,cross,sx,sy,false));
    soft=bestOf(soft,candidate(x,y,size,sum,sq,adjusted,sx,sy,true));
   }
  }
  return {strict,soft};
 }
 function bestOf(now,c){return c&&(!now||c.score>now.score)?c:now;}
 const nativeMasks=new Map();
 function nativeMask(size){
  let mask=nativeMasks.get(size);if(mask)return mask;mask=new Float32Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const u=Math.max(0,Math.min(95,(x+.5)*96/size-.5)),v=Math.max(0,Math.min(95,(y+.5)*96/size-.5)),i=Math.floor(u),j=Math.floor(v),tx=u-i,ty=v-j;
   const a=(ix,iy)=>reference[Math.min(95,iy)*96+Math.min(95,ix)];mask[y*size+x]=(a(i,j)*(1-tx)+a(i+1,j)*tx)*(1-ty)+(a(i,j+1)*(1-tx)+a(i+1,j+1)*tx)*ty;
  }nativeMasks.set(size,mask);if(nativeMasks.size>24)nativeMasks.delete(nativeMasks.keys().next().value);return mask;
 }
 function nativeRescue(frame,seed,tracked=false){
  if(!seed)return null;let best=null,rank=-Infinity;
  // Nearby candidate geometry is tested against actual pixels on EVERY frame.
  // No correction is propagated to a scene without independent contour evidence.
  const tryBox=(x,y,size)=>{
   if(size<minSize||size>maxSize||x<rx||y<ry||x>=w||y>=h)return;
   const validWidth=Math.min(size,w-x),validHeight=Math.min(size,h-y);
   if(validWidth<size*.76||validHeight<size*.76)return;
   const f=frame.fit(x,y,size,nativeMask(size),{minGain:.065,minAgreement:.60,minCoverage:tracked?7:8,validWidth,validHeight});
   if(!f||f.score<(tracked?.70:.68)||Math.abs(f.gain-seed.gain)>Math.max(.09,seed.gain*.50))return;
   const merit=f.score-.002*(Math.abs(x-seed.x)+Math.abs(y-seed.y)+Math.abs(size-seed.size));
   if(merit>rank){rank=merit;best={x,y,size,gain:f.gain,score:f.score};}
  };
  if(tracked){
   tryBox(seed.x,seed.y,seed.size);
   if(best&&best.score>=.91)return best;
   for(const [dx,dy,ds] of [[-1,0,0],[1,0,0],[0,-1,0],[0,1,0],[0,0,-1],[0,0,1]])tryBox(seed.x+dx,seed.y+dy,seed.size+ds);
   if(best&&best.score>=.83)return best;
  }
  const delta=tracked?4:6;
  for(let ds=-2;ds<=2;ds+=2)for(let dy=-delta;dy<=delta;dy+=2)for(let dx=-delta;dx<=delta;dx+=2)tryBox(seed.x+dx,seed.y+dy,seed.size+ds);
  if(best){const b=best;for(let ds=-1;ds<=1;ds++)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)tryBox(b.x+dx,b.y+dy,b.size+ds);}
  return best;
 }
 function find(ctx,originX=0,originY=0,shared=null){
  const frame=shared||frameData(ctx,originX,originY,region);
  const exact=knownMatch(frame);if(exact&&exact.score>=.94){previous=exact;return exact;}
  if(enhanced&&previous){const tracked=nativeRescue(frame,previous,true);if(tracked){previous=tracked;return tracked;}}
  // Draw only one small corner preview, not the entire full-resolution canvas.
  const lum=frame.small(sc,n);
  let candidate=null;
  if(previous){
   const x=Math.round((previous.x-rx)/ratio),y=Math.round((previous.y-ry)/ratio),s=Math.round(previous.size/ratio);
   for(let ds=-1;ds<=1;ds++)for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++)candidate=bestOf(candidate,evaluate(lum,n,n,x+dx,y+dy,s+ds,coarse));
  }
  if(!candidate||candidate.score<.91){
   candidate=null;
   if(enhanced&&frame.fullCoarse)candidate=frame.fullCoarse.soft;
   else if(!enhanced&&shared){frame.fullCoarse=fullCoarsePair(lum,n,n,coarse);candidate=frame.fullCoarse.strict;}
   else for(let s=Math.max(5,Math.round(minSize/ratio));s<=Math.round(maxSize/ratio);s+=2){
    for(let y=0;y<=n-s;y+=2)for(let x=0;x<=n-s;x+=2)candidate=bestOf(candidate,evaluate(lum,n,n,x,y,s,coarse));
   }
  }
  
  if(!candidate||candidate.score<.80){
   candidate=null;
   for(let s=Math.max(5,Math.round(minSize/ratio));s<=Math.round(maxSize/ratio);s+=2)
    for(let y=0;y<=n-s;y+=2)for(let x=0;x<=n-s;x+=2)candidate=bestOf(candidate,edgeEvaluate(lum,n,n,x,y,s,edgesCoarse,.78));
  }
  if(!candidate){previous=exact;return exact;}
  const coarseSeed={x:Math.round(rx+candidate.x*ratio),y:Math.round(ry+candidate.y*ratio),size:Math.round(candidate.size*ratio),gain:candidate.gain,score:candidate.score};
  const fallback=()=>{const found=enhanced&&coarseSeed.score>=.79?nativeRescue(frame,coarseSeed):null;previous=found||exact;return previous;};
  const x0=Math.round(rx+candidate.x*ratio),y0=Math.round(ry+candidate.y*ratio),s0=Math.round(candidate.size*ratio),pad=Math.ceil(ratio*4);
  const bx=Math.max(rx,x0-pad),by=Math.max(ry,y0-pad),bw=Math.min(w-bx,s0+2*pad+Math.ceil(ratio*3)),bh=Math.min(h-by,s0+2*pad+Math.ceil(ratio*3));
  const flum=frame.sub(bx,by,bw,bh);
  let best=null;
  const xx=x0-bx,yy=y0-by,step=Math.max(1,Math.round(ratio/2)),delta=Math.ceil(ratio*2);
  for(let s=Math.max(minSize,s0-delta);s<=Math.min(maxSize,s0+delta);s+=step)
   for(let y=Math.max(0,yy-delta);y<=yy+delta;y+=step)
    for(let x=Math.max(0,xx-delta);x<=xx+delta;x+=step)best=bestOf(best,evaluate(flum,bw,bh,x,y,s,fine));
  if(best){
   const old=best;
   for(let s=old.size-step;s<=old.size+step;s++)
    for(let y=old.y-step;y<=old.y+step;y++)
     for(let x=old.x-step;x<=old.x+step;x++)best=bestOf(best,evaluate(flum,bw,bh,x,y,s,fine));
  }
  if(!best||best.score<(enhanced?.90:.94)){
   // Conservative fallback: require consistent color contrast along most
   // of the actual star contour, not just a bright area or the prior location.
   best=null;
   for(let s=Math.max(minSize,s0-delta);s<=Math.min(maxSize,s0+delta);s+=step)
    for(let y=Math.max(0,yy-delta);y<=yy+delta;y+=step)
     for(let x=Math.max(0,xx-delta);x<=xx+delta;x+=step)best=bestOf(best,edgeEvaluate(flum,bw,bh,x,y,s,edgesFine,.82));
   if(!best||best.score<.82)return fallback();
   let seed=best;
   for(let s=seed.size-step;s<=seed.size+step;s++)
    for(let y=seed.y-step;y<=seed.y+step;y++)
     for(let x=seed.x-step;x<=seed.x+step;x++)best=bestOf(best,edgeEvaluate(flum,bw,bh,x,y,s,edgesFine,.82));
   previous={x:bx+best.x,y:by+best.y,size:best.size,gain:clamp(best.gain,0,1.5),score:best.score};if(exact&&exact.score>previous.score)previous=exact;return previous;
  }
  const seed=best;best=null;
  for(let s=seed.size-2;s<=seed.size+2;s++)
   for(let y=seed.y-2;y<=seed.y+2;y++)
    for(let x=seed.x-2;x<=seed.x+2;x++)best=bestOf(best,evaluate(flum,bw,bh,x,y,s,detail));
  if(!best)return fallback();
  if(best.score<.94){
   if(!enhanced){previous=exact;return exact;}
   const contour=edgeEvaluate(flum,bw,bh,best.x,best.y,best.size,edgesFine,.84);
   if(best.score<.90||!contour||contour.score<.85||Math.abs(contour.gain-best.gain)>Math.max(.08,best.gain*.40))return fallback();
  }
  previous={x:bx+best.x,y:by+best.y,size:best.size,gain:clamp(best.gain,0,1.5),score:best.score};if(exact&&exact.score>previous.score)previous=exact;return previous;
 }
 return {find,seed:b=>{previous=b;},track(ctx,x,y,seed,shared=null){
  const frame=shared||frameData(ctx,x,y,region);
  const tracked=nativeRescue(frame,seed,true);return tracked&&tracked.score>=.78?tracked:null;
 }};
}
// Preserve the original strict detector; the more expensive faint/moving
// contour path runs only on misses, and never overwrites a strict match.
export async function createVideoMatcher(w,h,options={}){
 const base=await createMatcher(w,h,false);if(options.rescue===false)return base;const rescue=await createMatcher(w,h,true);
 let last=null,misses=0,trackedRun=false;const region=videoSearchRegion(w,h);
 return {find(ctx,x=0,y=0){
  const frame=frameData(ctx,x,y,region);
  if(trackedRun&&last&&misses===0){const tracked=rescue.track(ctx,x,y,last,frame);if(tracked){last=tracked;base.seed(tracked);return tracked;}}
  const strict=base.find(ctx,x,y,frame);
  if(strict){last=strict;misses=0;trackedRun=false;return strict;}
  rescue.seed(misses<=3?last:null);const found=rescue.find(ctx,x,y,frame);
  if(found){last=found;misses=0;trackedRun=true;base.seed(found);return found;}
  if(++misses>3){last=null;trackedRun=false;}
  return null;
 }};
}

// On an almost uniform surrounding field only, constrain residual edge
// overshoot from integer scaling. No texture synthesis or fill on detail.
const clearCache=new WeakMap();
export function constrainFlatEdge(pixels,alpha){
 const side=Math.round(Math.sqrt(alpha.length));if(side<8)return;
 const ref=[0,0,0];let n=0;
 // Sample a broad set of unmasked, low-alpha locations, excluding the contour.
 let clearMask=clearCache.get(alpha);
 if(!clearMask){clearMask=new Uint8Array(alpha.length);for(let i=0;i<alpha.length;i++){
  if(alpha[i]>.001)continue;const x=i%side,y=Math.floor(i/side);let near=false;
  for(let dy=-2;dy<=2&&!near;dy++)for(let dx=-2;dx<=2;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&xx<side&&yy>=0&&yy<side&&alpha[yy*side+xx]>.02){near=true;break;}}
  clearMask[i]=near?0:1;
 }clearCache.set(alpha,clearMask);}
 const clear=i=>clearMask[i]===1;
 for(let i=0;i<alpha.length;i+=3)if(clear(i)){n++;for(let k=0;k<3;k++)ref[k]+=pixels[4*i+k];}
 if(n<30)return;for(let k=0;k<3;k++)ref[k]/=n;
 let outliers=0;for(let i=0;i<alpha.length;i+=3)if(clear(i)&&ref.some((v,k)=>Math.abs(pixels[4*i+k]-v)>6))outliers++;
 if(outliers>n*.025)return;
 for(let i=0;i<alpha.length;i++){
  if(clear(i))continue;
  for(let k=0;k<3;k++)pixels[4*i+k]=Math.round(clamp(pixels[4*i+k],ref[k]-4,ref[k]+4));
 }
}
