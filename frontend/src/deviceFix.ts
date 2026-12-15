import type {Location} from './types';
export type DeviceFix={area:Location;time:number};
export function usableDeviceFix(fix:DeviceFix|null,now=Date.now()){return !!fix&&now>=fix.time&&now-fix.time<=30000&&Number.isFinite(fix.area.accuracy)&&fix.area.accuracy!>0&&fix.area.accuracy!<=500;}
export function changedDeviceFix(a:Location|null,b:Location){if(!a||a.source!=='device'||(b.accuracy??Infinity)<(a.accuracy??Infinity)/2)return true;const lat=(a.latitude+b.latitude)*Math.PI/360;return Math.hypot((a.latitude-b.latitude)*111320,(a.longitude-b.longitude)*111320*Math.cos(lat))>100;}
