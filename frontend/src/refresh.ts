import type {Fuel} from './types';
﻿/** One visible/online refresh clock shared by search, details and the UK board. */
export type RefreshEnvironment={window:Pick<Window,'addEventListener'|'removeEventListener'>;document:Pick<Document,'hidden'|'addEventListener'|'removeEventListener'>;online:()=>boolean;now:()=>number;setInterval:typeof setInterval;clearInterval:typeof clearInterval};
export function createRefreshClock(env:RefreshEnvironment){
 const listeners=new Set<()=>void>();
 let timer:ReturnType<typeof setInterval>|undefined,last=-Infinity,foreground=true;
 const active=()=>foreground&&!env.document.hidden&&env.online()&&listeners.size>0;
 const tick=()=>{
   if(!active()||env.now()-last<250)return;
   last=env.now();
   for(const listener of listeners)listener();
 };
 function schedule(){
   if(active()){
     if(timer===undefined)timer=env.setInterval(tick,60000);
   }else if(timer!==undefined){
     env.clearInterval(timer);
     timer=undefined;
   }
 }
 const change=()=>{schedule();tick();};
 const subscribeClock=(listener:()=>void)=>{
   listeners.add(listener);
   if(listeners.size===1){
     schedule();
     env.document.addEventListener('visibilitychange',change);
     env.window.addEventListener('online',change);
     env.window.addEventListener('offline',change);
   }
   return()=>{
     listeners.delete(listener);
     if(!listeners.size){
       schedule();
       env.document.removeEventListener('visibilitychange',change);
       env.window.removeEventListener('online',change);
       env.window.removeEventListener('offline',change);
       last=-Infinity;
     }
   };
 };
 return Object.assign(subscribeClock,{tick,setForeground(value:boolean){foreground=value;change();}});
}
export function setRefreshForeground(active:boolean){subscribe?.setForeground(active);}
let subscribe:ReturnType<typeof createRefreshClock>|undefined;
export function subscribeRefresh(listener: () => void) {
  subscribe ??= createRefreshClock({
    window,
    document,
    online: () => navigator.onLine,
    now: () => Date.now(),
    setInterval: setInterval.bind(window),
    clearInterval: clearInterval.bind(window)
  });

  return subscribe(listener);
}

// API records are JSON values. Compare in place without allocating two strings per row.
export function sameValue(a:unknown,b:unknown):boolean{
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
 if(Array.isArray(a))return Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>sameValue(v,b[i]));
 if(Array.isArray(b))return false;
 const left=a as Record<string,unknown>,right=b as Record<string,unknown>;
 const keys=Object.keys(left);
 if(keys.length!==Object.keys(right).length)return false;
 for(const key of keys)if(!Object.prototype.hasOwnProperty.call(right,key)||!sameValue(left[key],right[key]))return false;
 return true;
}

/** Reuse unchanged records so polls don't invalidate every memoised row/marker. */
export function reuseRecords<T extends {id:string}>(previous:T[]|undefined,next:T[]):T[]{
 if(!previous)return next;
 if(previous.length===next.length&&previous.every((row,i)=>sameValue(row,next[i])))return previous;
 const byId=new Map(previous.map(item=>[item.id,item]));
 return next.map(item=>{const old=byId.get(item.id);return old&&sameValue(old,item)?old:item;});
}
export function olderSnapshot(previous:string|null|undefined,next:string|null|undefined){return !!previous&&(!next||!Number.isFinite(Date.parse(next))||Date.parse(next)<Date.parse(previous));}
/** Keep previous map results on screen during a viewport-only request, never across fuels. */
export function compatibleViewport(a:string,b:string){
 if(a===b)return true;if(!a.startsWith('/browse?')||!b.startsWith('/browse?'))return false;
 return new URLSearchParams(a.split('?')[1]).get('fuel')===new URLSearchParams(b.split('?')[1]).get('fuel');
}

// One successful response per fuel, in memory only. Never substitute another search or radius.
export function sessionSnapshots<T>(){
  const entries=new Map<Fuel,{key:string;result:T}>();
  return {
    remember(fuel:Fuel,key:string,result:T){entries.set(fuel,{key,result});},
    lookup(fuel:Fuel,key:string){
      const entry=entries.get(fuel);
      return entry?.key===key?entry:null;
    }
  };
}
