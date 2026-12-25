// Independent edge-crop geometry. No reconstruction or upscaling.
export function cropBox(width,height,edges={},even=false){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2)throw new Error('Invalid media size.');
 const pct=k=>Math.max(0,Math.min(35,Number(edges[k])||0))/100;
 const left=Math.round(width*pct('left')),top=Math.round(height*pct('top'));
 let w=width-left-Math.round(width*pct('right')),h=height-top-Math.round(height*pct('bottom'));
 if(even){w-=w%2;h-=h%2;}
 if(w<2||h<2)throw new Error('Crop is too small.');
 return {x:left,y:top,width:w,height:h};
}

// Quick rendering intentionally caps the shorter output edge at 720px.
export function videoOutputSize(w,h,quality){
 const scale=quality==='quick'?Math.min(1,720/Math.min(w,h)):1;
 if(scale===1)return {width:w,height:h};
 return {width:Math.max(2,Math.round(w*scale/2)*2),height:Math.max(2,Math.round(h*scale/2)*2)};
}
