import type {Fuel} from './types';

export type Vehicle = {nickname:string;makeModel:string;fuel:Fuel;tank:number;mpg:number;refill:number};
export type Refuel = {id:string;completed:string;fuel:Fuel;stationId:string;station:string;alternativeId:string;alternative:string;litres:number;price:number;referencePrice:number;travelCost:number;collected:string;retailerUpdated:string;referenceUpdated:string};
export type Quiz = {day:string;fuel:Fuel;answer:number;snapshot:string;started:string;guess?:number};
export type UKStatistics = {mode:'demo'|'live';last_success:string|null;fuels:Partial<Record<Fuel,{average:number|null;count:number}>>};
export const personalKeys = {vehicle:'fuelscope-vehicle-v1',refuels:'fuelscope-refuels-v1',quizzes:'fuelscope-quizzes-v1'};
const fuels = ['E10','E5','B7_STANDARD'];
const finite = (n:unknown,min:number,max:number): n is number => typeof n==='number' && Number.isFinite(n) && n>=min && n<=max;
const short = (s:unknown): s is string => typeof s==='string' && s.trim().length>0 && s.length<=200;
const date = (s:unknown): s is string => typeof s==='string' && Number.isFinite(Date.parse(s));
export function validVehicle(v:unknown):v is Vehicle {
  if(!v||typeof v!=='object')return false;const x=v as Vehicle;
  return short(x.nickname)&&typeof x.makeModel==='string'&&x.makeModel.length<=120&&fuels.includes(x.fuel)&&finite(x.tank,1,200)&&finite(x.mpg,1,200)&&finite(x.refill,1,x.tank);
}
export function validRefuel(v:unknown):v is Refuel {
  if(!v||typeof v!=='object')return false;const x=v as Refuel;
  return short(x.id)&&date(x.completed)&&fuels.includes(x.fuel)&&short(x.stationId)&&short(x.station)&&short(x.alternativeId)&&short(x.alternative)&&x.stationId!==x.alternativeId&&finite(x.litres,.1,200)&&finite(x.price,.01,10000)&&finite(x.referencePrice,.01,10000)&&finite(x.travelCost,0,10000)&&date(x.collected)&&date(x.retailerUpdated)&&date(x.referenceUpdated);
}
export function readLocal<T>(key:string,validate:(v:unknown)=>v is T):T|null {
  try{const value:unknown=JSON.parse(localStorage.getItem(key)||'null');return validate(value)?value:null;}catch{return null;}
}
export function writeLocal(key:string,value:unknown) {
  try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}
}
export const readVehicle=()=>readLocal(personalKeys.vehicle,validVehicle);
export function readRefuels():Refuel[]{return readLocal(personalKeys.refuels,(v):v is Refuel[]=>Array.isArray(v)&&v.length<=2000&&v.every(validRefuel))??[];}
export const refuelSaving=(r:Refuel)=>r.litres*(r.referencePrice-r.price)/100-r.travelCost;
export function putRefuel(records:Refuel[],record:Refuel) {
  if(!validRefuel(record))return {records,error:'Check the refuel details.'};
  // Same fuel, station and calendar date is one fill. Edit that entry to correct it.
  if(records.some(r=>r.id!==record.id&&r.stationId===record.stationId&&r.fuel===record.fuel&&r.completed.slice(0,10)===record.completed.slice(0,10)))return {records,error:'A refuel at this station is already recorded for that day. Edit the existing entry.'};
  if(records.length>=2000&&!records.some(r=>r.id===record.id))return {records,error:'Your log is full. Delete an old entry before adding another.'};
  return {records:[record,...records.filter(r=>r.id!==record.id)].sort((a,b)=>b.completed.localeCompare(a.completed)),error:''};
}
export const milestones=[{name:'First Fill',amount:0},{name:'Smart Saver',amount:10},{name:'Fuel Hunter',amount:25},{name:'Tank Master',amount:50},{name:'Century Saver',amount:100}];
export function savingsSummary(records:Refuel[],month:string){
  const total=records.reduce((n,r)=>n+refuelSaving(r),0);
  return {total,count:records.length,monthly:records.filter(r=>r.completed.startsWith(month)).reduce((n,r)=>n+refuelSaving(r),0),biggest:records.length?Math.max(...records.map(refuelSaving)):0,
    achieved:milestones.filter(m=>m.amount===0?records.length>0:total>=m.amount).map(m=>m.name)};
}
export function ukDay(now=Date.now()) {
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  return ['year','month','day'].map(k=>parts.find(p=>p.type===k)!.value).join('-');
}
export function beginQuiz(stats:UKStatistics|null,fuel:Fuel,now=Date.now()):Quiz|null {
  const item=stats?.fuels?.[fuel],time=Date.parse(stats?.last_success??'');
  if(stats?.mode!=='live'||!Number.isFinite(time)||now-time>15*60*1000||time>now+60000||!item||!finite(item.average,.01,10000)||!finite(item.count,1,100000))return null;
  // Match the national board's displayed, derived average. Official retailer prices are untouched.
  return {day:ukDay(now),fuel,answer:Number(item.average.toFixed(1)),snapshot:stats.last_success!,started:new Date(now).toISOString()};
}
export function validQuiz(v:unknown):v is Quiz {
  if(!v||typeof v!=='object')return false;const q=v as Quiz;
  return /^\d{4}-\d{2}-\d{2}$/.test(q.day)&&fuels.includes(q.fuel)&&finite(q.answer,.01,10000)&&date(q.snapshot)&&date(q.started)&&(q.guess===undefined||finite(q.guess,.1,10000));
}
export const readQuizzes=():Quiz[]=>readLocal(personalKeys.quizzes,(v):v is Quiz[]=>Array.isArray(v)&&v.every(validQuiz))??[];
export function putQuiz(records:Quiz[],quiz:Quiz):Quiz[]{
  if(!validQuiz(quiz))return records;
  const existing=records.find(q=>q.day===quiz.day&&q.fuel===quiz.fuel);
  // First start owns the answer; first completed guess wins, including across tabs.
  const next=existing?{...existing,...(existing.guess===undefined&&quiz.guess!==undefined?{guess:quiz.guess}:{})}:quiz;
  return [next,...records.filter(q=>q.day!==quiz.day||q.fuel!==quiz.fuel)];
}
export function quizSummary(quizzes:Quiz[]) {
  const errors=quizzes.filter(q=>q.guess!==undefined).map(q=>Math.abs(q.guess!-q.answer));
  return {count:errors.length,best:errors.length?Math.min(...errors):null,average:errors.length?errors.reduce((a,b)=>a+b,0)/errors.length:null};
}
