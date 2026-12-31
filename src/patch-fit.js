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
// Keep the exact contour, median and acceptance criteria, but avoid sorting
// hundreds of sample objects on each candidate and repeated canvas readbacks.
const scratchCache=new WeakMap();
function sampleScratch(alpha,points){
 let a=scratchCache.get(alpha);if(!a){a={values:new Float64Array(points.length),bins:new Uint8Array(points.length),ordered:new Float64Array(points.length)};scratchCache.set(alpha,a);}return a;
}
function selectMedian(a,n){
 const k=Math.floor(n/2);let lo=0,hi=n-1;
 while(lo<hi){
  const pivot=a[(lo+hi)>>1];let i=lo,j=hi;
  while(i<=j){while(a[i]<pivot)i++;while(a[j]>pivot)j--;if(i<=j){const t=a[i];a[i++]=a[j];a[j--]=t;}}
  if(k<=j)hi=j;else if(k>=i)lo=i;else break;
 }
 return a[k];
}
function fitSamples(alpha,size,options,l){
 const points=geometry(alpha,size),{values,bins,ordered}=sampleScratch(alpha,points);
 const validWidth=options.validWidth??size,validHeight=options.validHeight??size,clipped=validWidth!==size||validHeight!==size;
 const minGain=options.minGain??.18;let count=0,low=0,high=0;
 for(const p of points){
  if(clipped&&(p.lo%size>=validWidth||p.hi%size>=validWidth||Math.floor(p.lo/size)>=validHeight||Math.floor(p.hi/size)>=validHeight))continue;
  const raw=(l(p.hi)-l(p.lo))/p.delta/Math.max(24,255-l(p.base));
  const t=raw/(1+p.min*raw);if(Number.isFinite(t)){values[count]=ordered[count]=t;bins[count++]=p.sector;if(t<minGain)low++;if(t>1.45)high++;}
 }
 if(count<18||low>Math.floor(count/2)||high>=count-Math.floor(count/2))return null;
 const gain=selectMedian(ordered,count);
 if(gain<minGain||gain>1.45)return null;
 const tolerance=Math.max(.12,gain*.39);
 let inliers=0,sectors=0;for(let i=0;i<count;i++)if(Math.abs(values[i]-gain)<=tolerance){inliers++;sectors|=1<<bins[i];}
 let coverage=0;for(let bits=sectors;bits;bits&=bits-1)coverage++;
 const agreement=inliers/count;
 if(agreement<(options.minAgreement??.84)||coverage<(options.minCoverage??6))return null;
 return {gain:Math.min(1.5,gain),score:agreement,coverage,samples:count};
}
export function fitKnownPatch(rgba,alpha,size,options={}){
 if(size<12||rgba.length!==size*size*4||alpha.length!==size*size)return null;
 return fitSamples(alpha,size,options,i=>Math.min(rgba[i*4],rgba[i*4+1],rgba[i*4+2]));
}
// Use one full corner luminance array throughout a frame, including all native
// rescue candidates. Clipped samples are still handled by fitSamples.
export function fitKnownLuma(luma,stride,x,y,alpha,size,options={}){
 if(size<12||alpha.length!==size*size)return null;
 const start=y*stride+x;
 return fitSamples(alpha,size,options,i=>luma[start+Math.floor(i/size)*stride+i%size]);
}

// Median contour evidence across independently decoded samples suppresses
// transient texture edges. This is only used for a fixed known geometry.
export function fitTemporalLuma(lumas,stride,x,y,alpha,size){
 if(lumas.length<8||size<12)return null;
 const points=geometry(alpha,size),values=[],bins=[],start=y*stride+x;
 const offset=i=>start+Math.floor(i/size)*stride+i%size;
 for(const p of points){
  const lo=offset(p.lo),hi=offset(p.hi),base=offset(p.base),votes=[];
  for(const l of lumas){const raw=(l[hi]-l[lo])/p.delta/Math.max(24,255-l[base]);const t=raw/(1+p.min*raw);if(Number.isFinite(t))votes.push(t);}
  if(votes.length<lumas.length*.8)continue;
  votes.sort((a,b)=>a-b);values.push(votes[Math.floor(votes.length/2)]);bins.push(p.sector);
 }
 if(values.length<18)return null;
 const sorted=values.slice().sort((a,b)=>a-b),gain=sorted[Math.floor(sorted.length/2)];
 if(gain<.12||gain>1.45)return null;
 const tolerance=Math.max(.12,gain*.39);let inliers=0,sectors=0;
 for(let i=0;i<values.length;i++)if(Math.abs(values[i]-gain)<=tolerance){inliers++;sectors|=1<<bins[i];}
 let coverage=0;for(let bits=sectors;bits;bits&=bits-1)coverage++;
 const score=inliers/values.length;
 return score>=.86&&coverage===8?{gain,score,coverage}:null;
}
