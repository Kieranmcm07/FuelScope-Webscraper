import type {Candidate,Geometry} from './routeGeometry.ts';
import {smartSavings} from './smartSavings.ts';

export function possibleStop(site:Candidate,range:number|null,extra:number|null){
  // Offset is only a lower bound on access. Never charge it as a road detour.
  return range===null||range>site.progress+Math.max(site.offset,extra??0);
}

export function routeSavings(route:Geometry,base:Candidate,stop:Candidate,valid:boolean,
  litres:number|null,mpg:number|null,extra:number|null,range:number|null){
  if(!valid||base.id===stop.id||base.price_warning||stop.price_warning||!litres)return null;
  const gross=(base.price-stop.price)*litres/100;
  const uncertain=route.sparse||stop.repeated||base.repeated||range===null||
    !possibleStop(stop,range,extra)||!possibleStop(base,range,null);
  const estimate=uncertain||!mpg||extra===null?null:smartSavings({
    journey:'detour',litres,mpg,price:stop.price,referencePrice:base.price,extraMiles:extra
  });
  return {gross,estimate,uncertain};
}

// Each lookup owns its signal, even if a transport resolves after cancellation.
export function latestOnly<T>(load:(signal:AbortSignal)=>Promise<T>,receive:(value:T)=>void,fail:()=>void){
  const ctrl=new AbortController();
  void load(ctrl.signal).then(value=>{if(!ctrl.signal.aborted)receive(value);})
    .catch(()=>{if(!ctrl.signal.aborted)fail();});
  return ()=>ctrl.abort();
}
