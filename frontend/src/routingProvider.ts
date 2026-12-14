// Future server-side boundary only. No hosted adapter, keys or automatic requests.
import type {Geometry,Point} from './routeGeometry';
export type RouteProvider={directions:(origin:Point,destination:Point,signal:AbortSignal)=>Promise<Geometry>};
export type RoutingConfig={enabled:false}|{enabled:true;provider:RouteProvider;timeoutMs:number};

export async function configuredRoute(origin:Point,destination:Point,config:RoutingConfig={enabled:false}){
  if(!config.enabled)throw Error('Automatic routing is disabled.');
  if(!Number.isInteger(config.timeoutMs)||config.timeoutMs<1||config.timeoutMs>30000||
     typeof config.provider?.directions!=='function')throw Error('Invalid routing configuration.');
  const ctrl=new AbortController();
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{
    const timeout=new Promise<never>((_,reject)=>{
      timer=setTimeout(()=>{reject(Error('Routing timed out.'));ctrl.abort();},config.timeoutMs);
    });
    const route=await Promise.race([config.provider.directions(origin,destination,ctrl.signal),timeout]);
    if(route.source!=='provider'||!Number.isFinite(route.miles)||route.miles<=0||route.miles>5000||
      route.points.length<2||route.points.length>10000||route.points.length!==route.progress.length||
      route.progress[0]!==0||route.progress.at(-1)!==route.miles||
      route.points.some((p,i)=>!(p.latitude>=49&&p.latitude<=61&&p.longitude>=-9&&p.longitude<=3&&
        route.progress[i]>=0&&route.progress[i]<=route.miles&&(!i||route.progress[i]>=route.progress[i-1]))))
      throw Error('Invalid route response.');
    return route;
  }catch(error){
    if((error as {status?:number})?.status===429)throw Error('Routing quota reached. Use manual mileage.');
    throw error;
  }finally{clearTimeout(timer);}
}

/** Only for validated, like-for-like provider itineraries with the same endpoints. */
export function routedExtraMiles(original:Geometry,via:Geometry){
  const same=(a:Point,b:Point)=>a.latitude===b.latitude&&a.longitude===b.longitude;
  if(original.source!=='provider'||via.source!=='provider'||original.sparse||via.sparse||
     !same(original.points[0],via.points[0])||!same(original.points.at(-1)!,via.points.at(-1)!))return null;
  const extra=via.miles-original.miles;
  return extra>=0&&extra<=1000?extra:null;
}
