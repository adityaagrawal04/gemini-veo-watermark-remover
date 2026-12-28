// Adaptive device budgets: navigator.deviceMemory is rounded/coarse, not free RAM.
// Unknown devices use conservative defaults; a cap is a safety budget, not a promise.
export const MIB=1024*1024;
export function videoLimits(nav=globalThis.navigator||{}) {
 const mobile=!!(nav.userAgentData?.mobile||/Android|iPhone|iPad|Mobile/i.test(nav.userAgent||''));
 const memory=Number(nav.deviceMemory)||0;
 let mib,seconds,output;
 if(mobile){
  if(memory && memory<=2){mib=180;seconds=180;output=240;}
  else if(memory>=8){mib=600;seconds=360;output=600;}
  else if(memory>=4){mib=350;seconds=240;output=400;}
  else {mib=250;seconds=180;output=300;}
 }else{
  if(memory>=8){mib=1024;seconds=600;output=1024;}
  else if(memory>=4){mib=500;seconds=360;output=600;}
  else if(memory && memory<=2){mib=250;seconds=180;output=300;}
  else {mib=350;seconds=240;output=400;}
 }
 return {inputBytes:mib*MIB,outputBytes:output*MIB,seconds,mib};
}
export function videoLimitText(limits=videoLimits()){
 return 'up to '+limits.mib+' MB / '+Math.floor(limits.seconds/60)+' min on this device';
}
export function validateVideoLimits(file,duration,limits=videoLimits()){
 if(!Number.isFinite(duration)||duration<=0||duration>limits.seconds||file.size>limits.inputBytes)
  throw new Error('Video safety limit: '+videoLimitText(limits)+'. Trim or compress larger clips, or use a higher-memory device.');
}
