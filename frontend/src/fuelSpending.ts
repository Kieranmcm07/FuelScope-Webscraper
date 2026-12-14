import type {Refuel} from './personalData';
import {IMPERIAL_GALLON_LITRES as GALLON} from './smartSavings.ts';
export const paidPence=(r:Refuel)=>r.totalPence??Math.round(r.litres*r.price);
export function purchaseValues(litres:string,price:string,total:string){
  const provided=[litres,price,total].filter(v=>v!=='').length;
  if(provided<2)return null;
  let l=Number(litres),p=Number(price),t=Number(total);
  if([litres,price,total].some(v=>v!==''&&(!Number.isFinite(Number(v))||Number(v)<=0)))return null;
  if(litres==='')l=t*100/p;
  if(price==='')p=t*100/l;
  if(total==='')t=l*p/100;
  // Allow receipt rounding to the nearest penny, never silently replace an input.
  if(l<.1||l>200||p<.01||p>10000||t>20000||Math.abs(Math.round(l*p)-Math.round(t*100))>1)return null;
  return {litres:l,price:p,totalPence:Math.round(t*100)};
}
export function validDay(day:string){return /^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day;}
export function periodRange(period:string,today:string):[string,string]{
  const now=new Date(today+'T12:00:00Z'),year=now.getUTCFullYear(),month=now.getUTCMonth();
  const day=(d:Date)=>d.toISOString().slice(0,10);
  if(period==='week'){now.setUTCDate(now.getUTCDate()-(now.getUTCDay()+6)%7);return [day(now),today];}
  if(period==='month')return [today.slice(0,7)+'-01',today];
  if(period==='previous')return [day(new Date(Date.UTC(year,month-1,1))),day(new Date(Date.UTC(year,month,0)))];
  if(period==='quarter')return [day(new Date(Date.UTC(year,month-2,1))),today];
  if(period==='lastYear')return [(year-1)+'-01-01',(year-1)+'-12-31'];
  if(period==='year')return [year+'-01-01',today];
  return ['0001-01-01',today];
}
export function spendingSummary(records:Refuel[],start:string,end:string,vehicleId=''){
  const selected=records.filter(r=>r.completed.slice(0,10)>=start&&r.completed.slice(0,10)<=end&&(!vehicleId||r.vehicleId===vehicleId)).sort((a,b)=>b.completed.localeCompare(a.completed)||a.id.localeCompare(b.id));
  const pence=selected.reduce((n,r)=>n+paidPence(r),0),litres=selected.reduce((n,r)=>n+r.litres,0);
  const compared=selected.filter(r=>!r.manual);
  const pump=compared.reduce((n,r)=>n+r.litres*(r.referencePrice-r.price)/100,0);
  const travel=compared.reduce((n,r)=>n+r.travelCost,0);
  const dateAt=(index:number)=>Date.parse(selected[index].completed.slice(0,10));
  const averageGap=selected.length>1?(dateAt(0)-dateAt(selected.length-1))/86400000/(selected.length-1):null;
  return {averageGap,records:selected,pence,litres,count:selected.length,averageCost:selected.length?pence/100/selected.length:null,weightedPrice:litres?pence/litres:null,
    lowest:selected.length?Math.min(...selected.map(r=>r.price)):null,highest:selected.length?Math.max(...selected.map(r=>r.price)):null,
    pump,travel,savings:pump-travel,compared:compared.length};
}
export type EconomyPoint={id:string;completed:string;vehicleId:string;mpg:number;miles:number;litres:number;pence:number};
export function recordedEconomy(records:Refuel[]):EconomyPoint[]{
  const points:EconomyPoint[]=[];
  for(const vehicleId of new Set(records.map(r=>r.vehicleId).filter((v):v is string=>!!v))){
    const rows=records.filter(r=>r.vehicleId===vehicleId).sort((a,b)=>a.completed.localeCompare(b.completed));
    const counts=new Map<string,number>();for(const row of rows){const day=row.completed.slice(0,10);counts.set(day,(counts.get(day)??0)+1);}
    let baseline:Refuel|null=null,used=0,cost=0,lastOdo:number|undefined;
    for(const r of rows){
      // Date-only entries cannot establish the sequence of two fills on one day.
      if((counts.get(r.completed.slice(0,10))??0)>1){baseline=null;used=0;cost=0;lastOdo=undefined;continue;}
      const invalid= r.odometer!==undefined&&lastOdo!==undefined&&r.odometer<=lastOdo;
      if(invalid||baseline&&baseline.fuel!==r.fuel){baseline=null;used=0;cost=0;}
      if(r.odometer!==undefined)lastOdo=r.odometer;
      if(baseline){used+=r.litres;cost+=paidPence(r);}
      if(r.fullTank){
        if(baseline&&r.odometer!==undefined&&used>0){const miles=r.odometer-baseline.odometer!,mpg=miles/used*GALLON;if(miles>0&&mpg>=1&&mpg<=200)points.push({id:r.id,completed:r.completed,vehicleId,mpg,miles,litres:used,pence:cost});}
        baseline=r.odometer!==undefined?r:null;used=0;cost=0;
      }
    }
  }
  return points.sort((a,b)=>a.completed.localeCompare(b.completed));
}
export function budgetStatus(records:Refuel[],today:string,budgetPence:number){
  const rows=records.filter(r=>r.completed.startsWith(today.slice(0,7))&&r.completed.slice(0,10)<=today),spent=rows.reduce((n,r)=>n+paidPence(r),0),day=Number(today.slice(8,10));
  const days=new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7)),0)).getUTCDate();
  const coverage=new Set(rows.map(r=>r.completed.slice(0,10)));
  const earliest=rows.map(r=>Number(r.completed.slice(8,10))).sort((a,b)=>a-b)[0];
  return {spent,remaining:budgetPence-spent,percentage:budgetPence>0?spent/budgetPence*100:0,
    projection:day>=14&&coverage.size>=3&&earliest<=7&&rows.some(r=>Number(r.completed.slice(8,10))>=day-7)?Math.round(spent/day*days):null};
}
