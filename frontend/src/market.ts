import type {Fuel} from './types';
import type {Stats} from './components/UKPriceBoard';

export type MarketGroup = {
  name:string; count:number; average:number; median:number; low:number; high:number; unusual:number;
};
export type Market = {
  median:number|null; below_average:number; first_band:number; bands:number[];
  retailers:MarketGroup[]; nations:MarketGroup[]; regions:MarketGroup[];
};
export type HistoryRange = {
  start:string; complete:boolean; observations:number; low:number|null; high:number|null;
  first:string|null; last:string|null;
};
export const fuels:Fuel[]=['E10','E5','B7_STANDARD'];
export const codes:Record<Fuel,string>={E10:'E10',E5:'E5',B7_STANDARD:'B7'};
export const price=(n:number|null|undefined)=>n==null?'—':n.toFixed(1)+'p';
export function difference(n:number){
  const rounded=Number(n.toFixed(2));
  if(rounded===0)return 'Level';
  return (rounded>0?'+':'')+rounded.toFixed(2)+'p';
}
export function sortGroups(groups:MarketGroup[],order:string){
  return [...groups].sort((a,b)=>(order==='average'?a.average-b.average:order==='count'?b.count-a.count:0)
    ||a.name.localeCompare(b.name,'en-GB'));
}
export function distribution(market:Market){
  return market.bands.map((count,index)=>{
    const from=market.first_band+2*(index-1);
    const label=index===0?'Below '+market.first_band+'p':index===market.bands.length-1?from+'p or more':from+'–<'+(from+2)+'p';
    return {count,label};
  });
}

type ChartRow={time:number}&Partial<Record<Fuel,number|null>>;
export function series(data:Stats,selected:Fuel,days:7|30,compare:boolean){
  const rows=new Map<number,ChartRow>();
  const end=Date.parse(data.last_success??'');
  const start=Date.parse(data.fuels[selected].ranges?.[days]?.start??'') || end-days*86400000;
  for(const fuel of compare?fuels:[selected]){
    for(const point of data.fuels[fuel]?.history??[]){
      const time=Date.parse(point.observed_at);
      if(!Number.isFinite(time)||time<start||time>end)continue;
      const row=rows.get(time)??{time};
      row[fuel]=point.average;
      rows.set(time,row);
    }
  }
  return [...rows.values()].sort((a,b)=>a.time-b.time);
}
