/** One visible/online refresh clock shared by search, details and the UK board. */
export type RefreshEnvironment={window:Pick<Window,'addEventListener'|'removeEventListener'>;document:Pick<Document,'hidden'|'addEventListener'|'removeEventListener'>;online:()=>boolean;now:()=>number;setInterval:typeof setInterval;clearInterval:typeof clearInterval};
export function createRefreshClock(env:RefreshEnvironment){
 const listeners=new Set<()=>void>();let timer:ReturnType<typeof setInterval>|undefined,last=-Infinity;
 const tick=()=>{if(env.document.hidden||!env.online()||env.now()-last<250)return;last=env.now();for(const listener of listeners)listener();};
 const subscribeClock=(listener:()=>void)=>{listeners.add(listener);if(listeners.size===1){timer=env.setInterval(tick,60000);env.document.addEventListener('visibilitychange',tick);env.window.addEventListener('online',tick);}
  return()=>{listeners.delete(listener);if(!listeners.size){env.clearInterval(timer);timer=undefined;env.document.removeEventListener('visibilitychange',tick);env.window.removeEventListener('online',tick);last=-Infinity;}};
 };
 return Object.assign(subscribeClock,{tick});
}
export function resumeRefresh(){subscribe?.tick();}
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
 if(!previous)return next;const byId=new Map(previous.map(item=>[item.id,item]));
 const result=next.map(item=>{const old=byId.get(item.id);return old&&sameValue(old,item)?old:item;});
 return result.length===previous.length&&result.every((item,i)=>item===previous[i])?previous:result;
}
export function olderSnapshot(previous:string|null|undefined,next:string|null|undefined){return !!previous&&(!next||!Number.isFinite(Date.parse(next))||Date.parse(next)<Date.parse(previous));}
/** Keep previous map results on screen during a viewport-only request, never across fuels. */
export function compatibleViewport(a:string,b:string){
 if(a===b)return true;if(!a.startsWith('/browse?')||!b.startsWith('/browse?'))return false;
 return new URLSearchParams(a.split('?')[1]).get('fuel')===new URLSearchParams(b.split('?')[1]).get('fuel');
}
