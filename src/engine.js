// ClearLayer: independently written implementation of inverse alpha compositing.
// Reference mask assets from Ishara Madushanka's MIT project; see THIRD-PARTY-NOTICES.md.
export const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const maskCache=new Map();
let references;
export function presetFor(key,w,h){
 const m=Math.min(w,h), imageSize=Math.max(8,Math.round(m/16)), imageMargin=Math.max(4,Math.round(m/24));
 const videoSize=Math.max(8,Math.round(m/15)), videoMargin=Math.max(4,Math.round(m/10));
 const config={
  classic:[imageSize,imageMargin,1],
  inset:[imageSize,imageMargin+Math.round(m/12),.6],
  veo:[videoSize,videoMargin+Math.round(m/30),.6],
  videoCorner:[videoSize,videoMargin,.6]
 }[key]||[imageSize,imageMargin,1];
 const [size,margin,gain]=config;
 return {size:Math.min(m,size),x:Math.max(0,w-margin-size),y:Math.max(0,h-margin-size),gain,key};
}
export function boxFor(base,w,h,settings){
 const size=clamp(Math.round(base.size*settings.scale),1,Math.min(w,h));
 return {size,x:clamp(Math.round(base.x+settings.dx),0,w-size),y:clamp(Math.round(base.y+settings.dy),0,h-size),gain:settings.gain};
}
export async function loadMasks(){
 if(!references)references=Promise.all([48,96].map(async size=>{
  const img=new Image();img.src=new URL('../assets/sparkle-'+size+'.png',import.meta.url);await img.decode();return img;
 }));
 return references;
}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
export async function alphaFor(size){
 if(maskCache.has(size))return maskCache.get(size);
 const refs=await loadMasks(),c=canvas(size,size),ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.imageSmoothingQuality='high';ctx.drawImage(refs[size<=48?0:1],0,0,size,size);
 const pix=ctx.getImageData(0,0,size,size).data,alpha=new Float32Array(size*size);
 for(let i=0;i<alpha.length;i++)alpha[i]=Math.max(pix[4*i],pix[4*i+1],pix[4*i+2])/255;
 if(maskCache.size>=24)maskCache.delete(maskCache.keys().next().value);
 maskCache.set(size,alpha);return alpha;
}
export function invertPixels(rgba,alpha,gain=1){
 if(rgba.length!==alpha.length*4)throw new Error('Mask size does not match target pixels.');
 for(let i=0;i<alpha.length;i++){
  const raw=alpha[i]*gain;const a=Number.isFinite(raw)?Math.min(.98,Math.max(0,raw)):0;if(a<.002)continue;
  for(let k=0;k<3;k++)rgba[i*4+k]=clamp(Math.round((rgba[i*4+k]-255*a)/(1-a)),0,255);
 }
 return rgba;
}
export function blendPixels(rgba,alpha,gain=1){
 for(let i=0;i<alpha.length;i++){
  const a=clamp(Number.isFinite(alpha[i]*gain)?alpha[i]*gain:0,0,.98);
  for(let k=0;k<3;k++)rgba[4*i+k]=Math.round(rgba[4*i+k]*(1-a)+255*a);
 }
 return rgba;
}
export async function processRegion(ctx,box){
 const alpha=await alphaFor(box.size),px=ctx.getImageData(box.x,box.y,box.size,box.size);
 invertPixels(px.data,alpha,box.gain);ctx.putImageData(px,box.x,box.y);return box;
}
// Lightweight multiscale match: whitened mask correlation using the
// local luminance correlation. It is intentionally heuristic and non-destructive.
function score(data,region,box,mask){
 const {x,y,size}=box;
 let n=0,sA=0,sL=0,sAA=0,sLL=0,sAL=0;
 const stride=Math.max(1,Math.round(size/55));
 for(let row=0;row<size;row+=stride)for(let col=0;col<size;col+=stride){
  const i=row*size+col,j=4*((y-region.y+row)*region.width+x-region.x+col),a=mask[i],l=(.2126*data[j]+.7152*data[j+1]+.0722*data[j+2])/255;
  n++;sA+=a;sL+=l;sAA+=a*a;sLL+=l*l;sAL+=a*l;
 }
 const va=sAA-sA*sA/n,vl=sLL-sL*sL/n;
 if(va<=.0001||vl<=.0001)return 0;
 return (sAL-sA*sL/n)/Math.sqrt(va*vl);
}
export async function detect(ctx,w,h,kind){
 const kinds=kind==='video'?['veo','videoCorner','classic','inset']:['classic','inset','veo','videoCorner'];
 let best={score:-1,box:presetFor(kinds[0],w,h)};
 const side=Math.min(w,h,Math.max(1,Math.ceil(Math.min(w,h)*.35)));
 const region={x:w-side,y:h-side,width:side,height:side};
 const regionData=ctx.getImageData(region.x,region.y,side,side).data;
 for(const key of kinds){
  const base=presetFor(key,w,h);
  for(const scale of [.85,1,1.15]){
   const size=clamp(Math.round(base.size*scale),1,Math.min(w,h));const mask=await alphaFor(size),step=Math.max(2,Math.round(size*.18));
   for(const dx of [-step,0,step])for(const dy of [-step,0,step]){
    const b=boxFor(base,w,h,{scale,dx,dy,gain:base.gain});
    if(b.x<region.x||b.y<region.y||b.x+b.size>w||b.y+b.size>h)continue;const s=score(regionData,region,b,mask);
    if(s>best.score)best={score:s,box:{...b,key,base,scale,dx,dy}};
   }
  }
 }
 return best;
}
