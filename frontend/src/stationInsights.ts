import type {Fuel} from './types';

export function stationLink(origin:string,id:string,fuel:Fuel){
  return new URL('/?'+new URLSearchParams({station:id,fuel}), origin).href;
}

export function readStationLink(query:string){
  const params=new URLSearchParams(query),id=params.get('station'),fuel=params.get('fuel');
  if(!id||id.length>200||/[\x00-\x1f,]/.test(id)||!id.trim())return null;
  if(fuel!=='E10'&&fuel!=='E5'&&fuel!=='B7_STANDARD')return null;
  return {id,fuel:fuel as Fuel};
}

export type DayPoint={date:string;price:number};
export function historyStats(points:DayPoint[], days:number, now=Date.now()){
  const rows=new Map(points.map(p=>[p.date,p.price]));
  const dates=Array.from({length:days},(_,i)=>new Date(now-(days-1-i)*86400000).toISOString().slice(0,10));
  const chart=dates.map(date=>({date,price:rows.get(date)??null}));
  const prices=chart.flatMap(p=>p.price===null?[]:[p.price]);
  return {chart,count:prices.length,low:prices.length?Math.min(...prices):null,
    high:prices.length?Math.max(...prices):null,
    change:prices.length>1?prices[prices.length-1]-prices[0]:null,
    changes:prices.filter((v,i)=>i>0&&v!==prices[i-1]).length};
}
