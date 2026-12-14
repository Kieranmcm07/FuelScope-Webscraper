import type {Fuel,Viewport} from './types';
import {olderSnapshot} from './refresh.ts';

export type Cell={
  x:number;y:number;lat:number;lon:number;label:string;count:number;available:number;
  average:number;median:number;low:number;high:number;difference:number;unusual:number;sparse:boolean;
};
export type Grid={
  fuel:Fuel;level:number;average:number|null;count:number;minimum:number;last_success:string|null;
  mode:'demo'|'live';stale:boolean;retained:boolean;cells:Cell[];
};

export const colours=['#087247','#8ada72','#ffdc54','#ff923b','#d52c46','#939ba8'];
export const descriptions=['Much lower','Lower','Near average','Higher','Much higher','Sparse sample'];
export function thresholds(average:number){
  return [-40,-10,10,40].map(step=>(Math.round(average*10)+step)/10);
}
export function band(cell:Cell,cuts:number[]){
  if(cell.sparse||!cuts.length)return 5;
  return cuts.reduce((i,cut)=>i+Number(cell.average>=cut),0);
}
export function retained(grid:Grid,now=Date.now()){
  const date=Date.parse(grid.last_success??'');
  return grid.stale||grid.retained||!Number.isFinite(date)||date>now||now-date>660000;
}
export function costDifference(grid:Grid,cell:Cell,failed:boolean){
  return failed||retained(grid)||grid.mode!=='live'||cell.sparse||cell.unusual?null:cell.difference*.5;
}
export function gridPath(fuel:Fuel,view:Viewport){
  const params=new URLSearchParams({fuel});
  for(const [key,value] of Object.entries(view))params.set(key,String(value));
  return '/heatmap?'+params;
}

// One request owner per debounced viewport. A late response must be harmless
// even if transport cancellation arrives after the response body was read.
export function gridRequest(fuel:Fuel,load:(signal:AbortSignal)=>Promise<Grid>,
  update:(grid:Grid)=>void,failed:()=>void){
  const controller=new AbortController();
  let busy=false,stamp:string|null=null;
  async function refresh(){
    if(busy||controller.signal.aborted)return;
    busy=true;
    try{
      const data=await load(controller.signal);
      if(controller.signal.aborted)return;
      if(data.fuel!==fuel||!Array.isArray(data.cells)||data.cells.length>400||
        (data.count>0&&!Number.isFinite(data.average))||olderSnapshot(stamp,data.last_success)){
        failed();return;
      }
      stamp=data.last_success;
      update(data);
    }catch{if(!controller.signal.aborted)failed();}
    finally{busy=false;}
  }
  return {refresh,dispose:()=>controller.abort()};
}
