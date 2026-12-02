import type {Fuel,Location,Results} from './types';
import {recordArea,type AreaRecord} from './areaRecords.ts';
export type Store=Pick<Storage,'getItem'|'setItem'>;
export type Comparison={stamp:number;price:number|null;history:AreaRecord|null};
export type Activation={key:string;accepted:boolean};
// An aborted effect (including React's development replay) never completes activation.
export function activateComparison(previous:Activation|undefined,key:string):Activation{return previous?.key===key?previous:{key,accepted:false};}
export const comparisonsKey='fuelscope-comparisons-v2',ledgerKey='fuelscope-price-events-v2';
export function comparisonScope(area:Location,radius:number,fuel:Fuel){return JSON.stringify([area.latitude,area.longitude,radius,fuel]);}
export function acceptsResult(requestKey:string,currentKey:string,fuel:Fuel,result:Results){
 return requestKey===currentKey&&result.stations.every(s=>s.fuel===fuel)&&(!result.cheapest||result.cheapest.fuel===fuel);
}
export function transitionComparison(previous:Comparison|undefined,scope:string,result:Results,quiet:boolean){
 const stamp=Date.parse(result.status.last_success||'');
 if(result.status.mode!=='live'||result.status.stale||!Number.isFinite(stamp)||previous&&stamp<=previous.stamp)return null;
 const price=result.cheapest?.price??null;
 const observation=price===null?null:recordArea(previous?.history??null,scope,price,result.count,result.status.last_success!);
 const history=observation?.record??null,monthly=observation?.monthlyLow??false;
 const changed=!quiet&&previous?.price!=null&&price!==null&&price<previous.price;
 return {next:{stamp,price,history},event:changed?{id:JSON.stringify(['area',scope,stamp,price]),monthly:!!monthly}:null};
}
export function readComparisons(store:Store):Record<string,Comparison>{
 try{const raw=JSON.parse(store.getItem(comparisonsKey)||'{}');if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};return Object.fromEntries(Object.entries(raw).filter(([,p])=>p&&typeof p==='object'&&Number.isFinite((p as Comparison).stamp)&&((p as Comparison).price===null||Number.isFinite((p as Comparison).price)))) as Record<string,Comparison>;}catch{return {};}
}
// Called inside a Web Lock. The ledger is deliberately separate from activity history.
export function claimPriceEvent(store:Store,id:string){
 try{const raw=JSON.parse(store.getItem(ledgerKey)||'[]');const ledger:string[]=Array.isArray(raw)?raw.filter(x=>typeof x==='string'):[];if(ledger.includes(id))return false;store.setItem(ledgerKey,JSON.stringify([...ledger,id].slice(-2000)));return true;}catch{return false;}
}
export function commitComparison(store:Store,scope:string,result:Results,quiet:boolean){
 const all=readComparisons(store),change=transitionComparison(all[scope],scope,result,quiet);
 if(!change)return null;
 all[scope]=change.next;
 // Bounded storage: an evicted scope starts silently, never creates a first-read alert.
 const entries=Object.entries(all).sort((a,b)=>b[1].stamp-a[1].stamp).slice(0,36);
 try{store.setItem(comparisonsKey,JSON.stringify(Object.fromEntries(entries)));}catch{return null;}
 return change.event&&claimPriceEvent(store,change.event.id)?change.event:null;
}
export function newerSnapshot(previous:{stamp:number}|undefined,stamp:string|null){const next=Date.parse(stamp||'');return Number.isFinite(next)&&(!previous||next>previous.stamp);}
