import {android,getCurrentPosition,servicesDisabled,type Fix} from './platform.ts';

type Access='Unknown'|'Ask'|'Denied'|'Precise'|'Approximate'|'Services off'|'Allowed';
type Diagnostics={access:Access;metres:number|null;elapsedMs:number|null;result:string};
let report:Diagnostics={access:'Unknown',metres:null,elapsedMs:null,result:'No request'};
const listeners=new Set<()=>void>();
export function subscribeLocation(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn);};}
export const locationReport=()=>report;
function update(value:Partial<Diagnostics>){
  report={...report,...value};
  listeners.forEach(fn=>fn());
}
export function nativeAccess({location,coarseLocation}:{location:string;coarseLocation:string}):Access{
  if(location==='granted')return 'Precise';
  if(coarseLocation==='granted')return 'Approximate';
  return coarseLocation==='denied'||coarseLocation==='prompt-with-rationale'?'Denied':'Ask';
}
export async function checkLocationAccess(){
  let access:Access='Unknown';
  try{
    if(android)access=nativeAccess(await android.locationPermissions());
    else {
      const status=await navigator.permissions?.query({name:'geolocation'});
      if(status)access=status.state==='granted'?'Allowed':status.state==='denied'?'Denied':'Ask';
    }
  }catch(e){if(servicesDisabled((e as {code?:string})?.code))access='Services off';}
  if((access==='Unknown'||access==='Ask')&&report.access==='Denied')access='Denied';
  if(access==='Unknown'&&report.access==='Approximate')access='Approximate';
  update({access});
  return access;
}

const errors={
  denied:'Location permission declined. Allow location in settings or enter a UK town or postcode.',
  services:'Location services are off. Turn on device Location or enter a UK town or postcode.',
  timeout:'Location timed out. Try again with a clearer view of the sky or enter a UK town or postcode.',
  unavailable:'Location unavailable. Check your device settings or enter a UK town or postcode.',
  inaccurate:'The reading is too old or imprecise. Try again or enter a UK town or postcode.'
};
export function suitableFix(p:Fix,now=Date.now()){
  const {accuracy,latitude,longitude}=p.coords;
  return Number.isFinite(latitude)&&Number.isFinite(longitude)&&Number.isFinite(accuracy)&&accuracy>0&&accuracy<=2000&&
    Number.isFinite(p.timestamp)&&now>=p.timestamp&&now-p.timestamp<=30000;
}

// One foreground request and at most one refinement. Never start a location watch.
export async function readPosition(current:()=>boolean,ready?:(access:Access)=>void){
  const started=Date.now();
  let access=await checkLocationAccess();
  if(!current())return;
  const finish=(result:string,p?:Fix)=>update({result,elapsedMs:Math.max(0,Date.now()-started),metres:p?Math.round(p.coords.accuracy):null});
  function fail(reason:keyof typeof errors){
    finish(reason);
    throw new Error(errors[reason]);
  }
  if(access==='Denied')return fail('denied');
  if(access==='Services off')return fail('services');
  if(!android&&!navigator.geolocation)return fail('unavailable');
  ready?.(access);
  let best:Fix|undefined;
  for(let attempt=0;attempt<2;attempt++){
    if(document.hidden)return fail('unavailable');
    const high=android?access!=='Approximate':attempt===1;
    let fix:Fix;
    try{
      fix=await new Promise<Fix>((ok,reject)=>getCurrentPosition(ok,reject,{enableHighAccuracy:high,timeout:high?10000:5000,maximumAge:0}));
    }catch(e){
      if(!current())return;
      const error=e as {code?:number;servicesOff?:boolean};
      if(error?.servicesOff){update({access:'Services off'});return fail('services');}
      if(error?.code===1){update({access:'Denied'});return fail('denied');}
      if(best&&suitableFix(best))break;
      if(!android&&!high&&!document.hidden)continue;
      return fail(error?.code===3?'timeout':'unavailable');
    }
    if(!current())return;
    if(android&&attempt===0&&access!=='Precise'&&access!=='Approximate')access=await checkLocationAccess();
    if(!current())return;
    if(access==='Denied')return fail('denied');
    if(access==='Services off')return fail('services');
    if(!android)update({access:'Allowed'});
    if(suitableFix(fix)&&(!best||!suitableFix(best)||fix.coords.accuracy<best.coords.accuracy))best=fix;
    if((best&&best.coords.accuracy<=250)||access==='Approximate'||document.hidden)break;
  }
  if(!best||!suitableFix(best))return fail('inaccurate');
  finish('Received',best);
  return best;
}
