// Independent local gradient regression for known translucent white overlays.
// Measures correspondence across the contour, estimates opacity from multiple
// directions and rejects uncertain patches. Not an identity/provenance detector.
export function fitKnownPatch(rgba,alpha,size){
 if(size<12||rgba.length!==size*size*4||alpha.length!==size*size)return null;
 const step=Math.max(1,Math.round(size/48)),d=Math.max(1,Math.round(size/24)),samples=[],sectors=new Array(8).fill(0);
 const l=i=>Math.min(rgba[i*4],rgba[i*4+1],rgba[i*4+2]);
 for(let y=d;y<size-d;y+=step)for(let x=d;x<size-d;x+=step){
  const i=y*size+x;
  for(const k of [d,d*size]){
   const a=alpha[i-k],b=alpha[i+k],delta=b-a;if(Math.abs(delta)<.17)continue;
   const bg=a<b?l(i-k):l(i+k);
   // Normalize measured brightness by local available headroom.
   const raw=(l(i+k)-l(i-k))/delta/Math.max(24,255-bg);
   const t=raw/(1+Math.min(a,b)*raw);
   if(!Number.isFinite(t))continue;
   const sector=Math.floor(((Math.atan2(y-(size-1)/2,x-(size-1)/2)+Math.PI)/(Math.PI*2))*8)%8;
   samples.push({t,sector});
  }
 }
 if(samples.length<18)return null;
 const sorted=samples.map(p=>p.t).sort((a,b)=>a-b),gain=sorted[Math.floor(sorted.length*.5)];
 if(gain<.18||gain>1.45)return null;
 const tolerance=Math.max(.12,gain*.39);
 let inliers=0;for(const p of samples)if(Math.abs(p.t-gain)<=tolerance){inliers++;sectors[p.sector]++;}
 const agreement=inliers/samples.length,coverage=sectors.filter(n=>n>0).length;
 if(agreement<.84||coverage<6)return null;
 // Require independent normalized-gradient consistency across the contour.
 return {gain:Math.min(1.5,gain),score:agreement,coverage,samples:samples.length};
}
