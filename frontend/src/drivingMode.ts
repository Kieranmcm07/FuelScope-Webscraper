import type {Fuel,Results,Station} from './types';
import {smartSavings} from './smartSavings.ts';
export type DrivingSort='price'|'distance'|'best';
export type DrivingPreferences={sort:DrivingSort;radius:number};
export function readDrivingPreferences():DrivingPreferences{try{const p=JSON.parse(localStorage.getItem('fuelscope-driving-preferences')||'{}');return {sort:['price','distance','best'].includes(p.sort)?p.sort:'best',radius:[1,3,5,10,25,50].includes(p.radius)?p.radius:3};}catch{return {sort:'best',radius:3};}}
export function saveDrivingPreferences(p:DrivingPreferences){try{localStorage.setItem('fuelscope-driving-preferences',JSON.stringify(p));}catch{/* Session selection still works. */}}
const distance=(s:Station)=>s.distance!==null&&Number.isFinite(s.distance)&&s.distance>=0?s.distance:Infinity;
export function drivingStations(data:Results|null,fuel:Fuel,hasArea:boolean,sort:DrivingSort='price',litres=50,mpg?:number){
 if(!hasArea||data?.status.mode!=='live'||!data.status.last_success)return [];
 const rows=data.stations.filter(s=>s.fuel===fuel&&Number.isFinite(s.price)&&s.price>0);
 const trusted=rows.filter(s=>!s.price_warning);
 const nearest=[...trusted].sort((a,b)=>distance(a)-distance(b)||a.price-b.price||a.id.localeCompare(b.id))[0];
 const score=(s:Station)=>{if(!nearest||!Number.isFinite(distance(s))||!Number.isFinite(distance(nearest)))return -Infinity;const r=smartSavings({mpg:mpg??0,litres,price:s.price,referencePrice:nearest.price,journey:'round-trip',distance:s.distance,referenceDistance:nearest.distance});return r? r.net>1?r.net:0:-Infinity;};
 const best=sort==='best'&&!data.listing_limited&&!!mpg&&mpg>0&&mpg<=200;
 return rows.sort((a,b)=>(sort==='best'?Number(!!a.price_warning)-Number(!!b.price_warning):0)||(best?score(b)-score(a)||distance(a)-distance(b)||a.price-b.price:sort==='distance'||sort==='best'&&!data.listing_limited?distance(a)-distance(b)||a.price-b.price:a.price-b.price||distance(a)-distance(b))||a.id.localeCompare(b.id)).slice(0,4);
}
export function sameDrivingArea(a:string,b:string){const strip=(s:string)=>{const u=new URL(s,'https://local.invalid');u.searchParams.delete('sort');return u.pathname+'?'+u.searchParams.toString();};return strip(a)===strip(b);}
export function drivingQuery(base:string,previous:{key:string;result:{listing_limited?:boolean}}|null){return previous&&!previous.result.listing_limited&&sameDrivingArea(base,previous.key)?previous.key:base;}
