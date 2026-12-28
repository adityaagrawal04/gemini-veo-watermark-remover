// Optional second, more exhaustive pass. No frame is changed merely because
// the previous frame was marked: a second visible contour must recur.
import {fitKnownLuma} from './patch-fit.js?v=68';
const compact=b=>b?{x:b.x,y:b.y,size:b.size,gain:b.gain,score:b.score}:null;
function same(a,b){return a&&b&&Math.abs(a.size-b.size)<=Math.max(2,a.size*.18)&&Math.hypot(a.x+a.size/2-b.x-b.size/2,a.y+a.size/2-b.y-b.size/2)<=Math.max(3,a.size*.16);}
export function findSecondaryNear(luma,primary,region,masks,previous=null){
 const fit=(b,weak=false)=>{
  if(b.x<region.x||b.y<region.y||b.x+b.size>region.x+region.size||b.y+b.size>region.y+region.size)return null;
  const mask=masks.get(b.size);if(!mask)return null;
  const d=Math.hypot(b.x+b.size/2-primary.x-primary.size/2,b.y+b.size/2-primary.y-primary.size/2);
  if(d<primary.size*.07||d>primary.size*.64)return null;
  const f=fitKnownLuma(luma,region.size,b.x-region.x,b.y-region.y,mask,b.size,{minGain:weak?.065:.16,minAgreement:weak?.49:.62,minCoverage:7});
  return f?{...b,gain:f.gain,score:f.score,strong:f.score>=.62&&f.gain>=.16}:null;
 };
 // Recheck the prior geometry on this frame, including a fading second mark.
 if(previous){const tracked=fit(previous,true);if(tracked&&tracked.gain<=Math.max(.2,previous.gain*1.6))return tracked;}
 const step=Math.max(1,Math.round(primary.size/24)),radius=Math.floor(primary.size*.38/step)*step;
 let best=null;
 for(const [size] of masks){
  const cx=Math.round(primary.x+(primary.size-size)/2),cy=Math.round(primary.y+(primary.size-size)/2);
  for(let dy=-radius;dy<=radius;dy+=step)for(let dx=-radius;dx<=radius;dx+=step){
   const f=fit({x:cx+dx,y:cy+dy,size});
   if(f&&(!best||f.score>best.score))best=f;
  }
 }
 return best;
}
// Retain only small edit descriptors and a bounded number of nearby
// corrected corner references, never full decoded frames for a whole video.
export function createDeepPlan(maxReferenceBytes=12*1024*1024){
 const rows=[],runs=[],confirmed=[];let active=null,pending=null,lastClear=null,bytes=0;
 function hold(ref){
  if(!ref||bytes+ref.rgba.byteLength>maxReferenceBytes)return null;
  bytes+=ref.rgba.byteLength;return {timestamp:ref.timestamp,rgba:new Uint8ClampedArray(ref.rgba)};
 }
 function close(){
  if(!active)return;
  let count=0,ok=false;
  for(const row of active.rows){count=row.candidate.strong?count+1:0;if(count>=3)ok=true;}
  if(ok){
   active.before=hold(active.before);active.after=null;active.end=active.rows.at(-1).timestamp;active.clearCount=0;
   for(const row of active.rows){row.secondary=compact(row.candidate);row.run=active;confirmed.push(row);}
   pending=active;runs.push(active);
  }
  active=null;
 }
 return {
  push({timestamp,primary,candidate,rgba}){
   const row={timestamp,primary:compact(primary),secondary:null,candidate};rows.push(row);
   if(candidate&&primary){
    if(active&&!same(active.rows.at(-1).candidate,candidate))close();
    if(!active){
     pending=null;
     active={rows:[],before:lastClear&&timestamp-lastClear.timestamp<=.4?lastClear:null};
    }
    active.rows.push(row);
   }else{
    close();
    if(primary&&rgba){
     if(pending&&++pending.clearCount>=3){
      if(timestamp-pending.end<=.5)pending.after=hold({timestamp,rgba});pending=null;
     }
     lastClear={timestamp,rgba:new Uint8ClampedArray(rgba)};
    }else{pending=null;lastClear=null;}
   }
  },
  finish(){close();for(const row of rows)delete row.candidate;for(const run of runs)delete run.rows;return {rows,confirmed:confirmed.length,runs:runs.length};}
 };
}
export function nearbyReference(row){
 const candidates=[row.run?.before,row.run?.after].filter(r=>r&&Math.abs(r.timestamp-row.timestamp)<=.5);
 candidates.sort((a,b)=>Math.abs(a.timestamp-row.timestamp)-Math.abs(b.timestamp-row.timestamp));
 return candidates[0]?.rgba||null;
}
