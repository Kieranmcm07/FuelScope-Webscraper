import type {Fuel,Results} from './types';
export function drivingStations(data:Results|null,fuel:Fuel,hasArea:boolean){
 if(!hasArea||data?.status.mode!=='live'||!data.status.last_success)return [];
 return data.stations.filter(s=>s.fuel===fuel&&Number.isFinite(s.price)&&s.price>0).sort((a,b)=>a.price-b.price||(a.distance??Infinity)-(b.distance??Infinity)||a.id.localeCompare(b.id)).slice(0,4);
}
