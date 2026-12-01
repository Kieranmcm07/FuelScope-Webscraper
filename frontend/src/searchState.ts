import type { Fuel, Location, Viewport } from './types';
export type Filters={fuel:Fuel;radius:number;sort:'price'|'distance'};
export const ukViewport:Viewport={south:49,west:-9,north:61,east:3,zoom:5};
export function readFilters():Filters {
  try {const f=JSON.parse(localStorage.getItem('fuelscope-filters')||'{}');return {fuel:['E10','E5','B7_STANDARD'].includes(f.fuel)?f.fuel:'E10',radius:[1,3,5,10,25,50].includes(f.radius)?f.radius:5,sort:f.sort==='distance'?'distance':'price'};}catch{return {fuel:'E10',radius:5,sort:'price'};}
}
export function stationRequest(location:Location|null,filters:Filters,ids:string|null,viewport:Viewport) {
  const params=new URLSearchParams({fuel:filters.fuel});
  if(!location&&ids===null){for(const [k,v] of Object.entries(viewport))params.set(k,String(v));return '/browse?'+params;}
  if(location){params.set('lat',String(location.latitude));params.set('lon',String(location.longitude));}
  params.set('radius',String(filters.radius));params.set('sort',location?filters.sort:'price');
  if(ids!==null)params.set('ids',ids);
  return '/stations?'+params;
}
