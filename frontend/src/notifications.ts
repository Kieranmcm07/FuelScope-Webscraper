import type { Fuel } from './types';
export type NoticeKind='success'|'info'|'warning'|'error';
export type Notice = {id:string;title:string;message:string;created:string;read:boolean;kind?:NoticeKind;category?:'prices'|'saved'|'service'|'app';stationId?:string;fuel?:Fuel;action?:'sources'|'reload'};
export type PriceAlert = {id:string;stationId:string;stationName:string;fuel:Fuel;threshold:number;paused?:boolean;below?:boolean;lastNotifiedPrice?:number};
export function alertTransition(rule:PriceAlert,price:number) {
  if (rule.paused || !Number.isFinite(price)||price<=0) return {rule,notify:false};
  const below=price<rule.threshold;
  // Notify once on entry below the threshold, or a further fall. Unchanged prices never repeat.
  const notify=below&&(!rule.below || (rule.lastNotifiedPrice!==undefined&&price<rule.lastNotifiedPrice))&&price!==rule.lastNotifiedPrice;
  return {rule:{...rule,below,lastNotifiedPrice:notify?price:rule.lastNotifiedPrice},notify};
}
export function readAlerts():PriceAlert[] {
  try {const values=JSON.parse(localStorage.getItem('fuelscope-alerts')||'[]');return Array.isArray(values)?values.filter(r=>r&&typeof r.id==='string'&&typeof r.stationId==='string'&&typeof r.stationName==='string'&&['E10','E5','B7_STANDARD'].includes(r.fuel)&&Number.isFinite(r.threshold)&&r.threshold>0&&r.threshold<1000).slice(0,30):[];}catch{return [];}
}
export function readNotices():Notice[] {
  try {const values=JSON.parse(localStorage.getItem('fuelscope-notifications')||'[]');return Array.isArray(values)?values.filter(r=>r&&typeof r.id==='string'&&typeof r.title==='string'&&typeof r.message==='string'&&typeof r.created==='string').slice(0,50):[];}catch{return [];}
}
