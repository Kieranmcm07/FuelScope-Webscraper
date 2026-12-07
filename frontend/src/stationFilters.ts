import {retailerFor} from './brands.ts';
import type {Station,Results} from './types';
export type StationFilters={retailers:string[];maxPrice:string;minDistance:string;maxDistance:string;openNow:boolean;allDay:boolean;amenities:string[];savedOnly:boolean};
export const emptyStationFilters:StationFilters={retailers:[],maxPrice:'',minDistance:'',maxDistance:'',openNow:false,allDay:false,amenities:[],savedOnly:false};
const key='fuelscope-station-filters';
export function cleanStationFilters(value:unknown):StationFilters{
 const v=value&&typeof value==='object'?value as Record<string,unknown>:{};
 const strings=(x:unknown)=>Array.isArray(x)?[...new Set(x.filter((s):s is string=>typeof s==='string'&&s.length<100))].slice(0,50):[];
 const number=(x:unknown)=>typeof x==='string'&&x.trim()!==''&&Number.isFinite(Number(x))&&Number(x)>=0?x:'';
 return {retailers:strings(v.retailers),amenities:strings(v.amenities),maxPrice:number(v.maxPrice),minDistance:number(v.minDistance),maxDistance:number(v.maxDistance),openNow:v.openNow===true,allDay:v.allDay===true,savedOnly:v.savedOnly===true};
}
export function readStationFilters(){try{return cleanStationFilters(JSON.parse(localStorage.getItem(key)||'{}'));}catch{return {...emptyStationFilters};}}
export function saveStationFilters(value:StationFilters){try{localStorage.setItem(key,JSON.stringify(value));}catch{/* Session filters remain usable. */}}
export function filterCount(f:StationFilters){return Number(!!f.retailers.length)+Number(!!f.amenities.length)+Number(f.maxPrice!=='')+Number(f.minDistance!=='')+Number(f.maxDistance!=='')+Number(f.openNow)+Number(f.allDay)+Number(f.savedOnly);}
const days=['monday','tuesday','wednesday','thursday','friday','saturday','sunday'];
const london=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',weekday:'long',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const minutes=(value:string|undefined)=>{if(!value||!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value))return null;return Number(value.slice(0,2))*60+Number(value.slice(3,5));};
/** Unknown and exceptional hours are not inferred; usual schedule only. */
export function reportedOpen(station:Pick<Station,'opening_times'>,now=new Date()):boolean|null{
 const parts=Object.fromEntries(london.formatToParts(now).map(p=>[p.type,p.value])),day=parts.weekday.toLowerCase(),minute=Number(parts.hour)*60+Number(parts.minute);
 const schedule=Object.fromEntries(Object.entries(station.opening_times?.usual_days??{}).map(([name,hours])=>[name.toLowerCase(),hours]));
 const today=schedule[day],previous=schedule[days[(days.indexOf(day)+6)%7]];
 if(today?.is_24_hours===true)return true;
 const from=minutes(today?.open),to=minutes(today?.close),priorFrom=minutes(previous?.open),priorTo=minutes(previous?.close);
 if(priorFrom!==null&&priorTo!==null&&priorFrom>priorTo&&minute<priorTo)return true;
 if(from!==null&&to!==null&&from!==to){if(from<to&&minute>=from&&minute<to||from>to&&minute>=from)return true;}
 if(!today||from===null||to===null||from===to)return null;
 // An unknown previous day could still have an overnight session.
 if(minute<from&&(!previous||priorFrom===null||priorTo===null)&&!previous?.is_24_hours)return null;
 return false;
}
export function reported24Hours(station:Pick<Station,'opening_times'>){const schedule=station.opening_times?.usual_days??{};return days.every(day=>Object.entries(schedule).some(([name,hours])=>name.toLowerCase()===day&&hours?.is_24_hours===true));}
export function matchesStation(s:Station,f:StationFilters,saved:ReadonlySet<string>,now:Date){
 if(f.retailers.length&&!f.retailers.includes(retailerFor(s.brand).name))return false;
 if(f.maxPrice!==''&&s.price>Number(f.maxPrice))return false;
 if((f.minDistance!==''||f.maxDistance!=='')&&(s.distance===null||!Number.isFinite(s.distance)))return false;
 if(f.minDistance!==''&&s.distance!<Number(f.minDistance)||f.maxDistance!==''&&s.distance!>Number(f.maxDistance))return false;
 if(f.savedOnly&&!saved.has(s.id)||f.openNow&&reportedOpen(s,now)!==true||f.allDay&&!reported24Hours(s))return false;
 return f.amenities.every(a=>s.amenities.includes(a));
}
export function filteredResults(data:Results|null,f:StationFilters,saved:string[],now=new Date()):Results|null{
 if(!data||!filterCount(f))return data;
 const ids=new Set(saved),stations=data.stations.filter(s=>matchesStation(s,f,ids,now));
 return {...data,stations,count:stations.length,clusters:undefined,cheapest:[...stations].sort((a,b)=>a.price-b.price||(a.distance??Infinity)-(b.distance??Infinity)||a.id.localeCompare(b.id))[0]??null,average:stations.length?stations.reduce((sum,s)=>sum+s.price,0)/stations.length:null};
}
