// Independent local gradient regression for known translucent white overlays.
// Measures correspondence across the contour, estimates opacity from multiple
// directions and rejects uncertain patches. Not an identity/provenance detector.
// The reference contour is identical for every frame: compile its sample
// coordinates and sector once instead of rebuilding them for each video frame.
const geometryCache=new WeakMap();
function geometry(alpha,size){
 let cached=geometryCache.get(alpha);if(cached)return cached;
 const step=Math.max(1,Math.round(size/48)),d=Math.max(1,Math.round(size/24)),points=[];

 for(let y=d;y<size-d;y+=step)for(let x=d;x<size-d;x+=step){
  const i=y*size+x;
  for(const k of [d,d*size]){
   const a=alpha[i-k],b=alpha[i+k],delta=b-a;if(Math.abs(delta)<.17)continue;
   const sector=Math.floor(((Math.atan2(y-(size-1)/2,x-(size-1)/2)+Math.PI)/(Math.PI*2))*8)%8;
   points.push({lo:i-k,hi:i+k,delta,base:a<b?i-k:i+k,min:Math.min(a,b),sector});
  }
 }
 geometryCache.set(alpha,points);return points;
}
export function fitKnownPatch(rgba,alpha,size,options={}){
 if(size<12||rgba.length!==size*size*4||alpha.length!==size*size)return null;
 const samples=[],sectors=new Array(8).fill(0),points=geometry(alpha,size);
 const validWidth=options.validWidth??size,validHeight=options.validHeight??size,clipped=validWidth!==size||validHeight!==size;
 const l=i=>Math.min(rgba[i*4],rgba[i*4+1],rgba[i*4+2]);
 for(const p of points){
  if(clipped&&(p.lo%size>=validWidth||p.hi%size>=validWidth||Math.floor(p.lo/size)>=validHeight||Math.floor(p.hi/size)>=validHeight))continue;
  const raw=(l(p.hi)-l(p.lo))/p.delta/Math.max(24,255-l(p.base));
  const t=raw/(1+p.min*raw);if(Number.isFinite(t))samples.push({t,sector:p.sector});
 }
 if(samples.length<18)return null;
 const sorted=samples.map(p=>p.t).sort((a,b)=>a-b),gain=sorted[Math.floor(sorted.length*.5)];
 if(gain<(options.minGain??.18)||gain>1.45)return null;
 const tolerance=Math.max(.12,gain*.39);
 let inliers=0;for(const p of samples)if(Math.abs(p.t-gain)<=tolerance){inliers++;sectors[p.sector]++;}
 const agreement=inliers/samples.length,coverage=sectors.filter(n=>n>0).length;
 if(agreement<(options.minAgreement??.84)||coverage<(options.minCoverage??6))return null;
 // Require independent normalized-gradient consistency across the contour.
 return {gain:Math.min(1.5,gain),score:agreement,coverage,samples:samples.length};
}
