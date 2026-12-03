/** One visible/online refresh clock shared by search, details and the UK board. */
export type RefreshEnvironment={window:Pick<Window,'addEventListener'|'removeEventListener'>;document:Pick<Document,'hidden'|'addEventListener'|'removeEventListener'>;online:()=>boolean;now:()=>number;setInterval:typeof setInterval;clearInterval:typeof clearInterval};
export function createRefreshClock(env:RefreshEnvironment){
 const listeners=new Set<()=>void>();let timer:ReturnType<typeof setInterval>|undefined,last=-Infinity;
 const tick=()=>{if(env.document.hidden||!env.online()||env.now()-last<250)return;last=env.now();for(const listener of listeners)listener();};
 return (listener:()=>void)=>{listeners.add(listener);if(listeners.size===1){timer=env.setInterval(tick,60000);env.document.addEventListener('visibilitychange',tick);env.window.addEventListener('online',tick);}
  return()=>{listeners.delete(listener);if(!listeners.size){env.clearInterval(timer);timer=undefined;env.document.removeEventListener('visibilitychange',tick);env.window.removeEventListener('online',tick);last=-Infinity;}};
 };
}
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
}ine,now:()=>Date.now(),setInterval,clearInterval});return subscribe(listener);}

/** Reuse unchanged records so polls don't invalidate every memoised row/marker. */
export function reuseRecords<T extends {id:string}>(previous:T[]|undefined,next:T[]):T[]{
 if(!previous)return next;const byId=new Map(previous.map(item=>[item.id,item]));
 const result=next.map(item=>{const old=byId.get(item.id);return old&&JSON.stringify(old)===JSON.stringify(item)?old:item;});
 return result.length===previous.length&&result.every((item,i)=>item===previous[i])?previous:result;
}
export function olderSnapshot(previous:string|null|undefined,next:string|null|undefined){return !!previous&&(!next||Date.parse(next)<Date.parse(previous));}
/** Keep previous map results on screen during a viewport-only request, never across fuels. */
export function compatibleViewport(a:string,b:string){
 if(a===b)return true;if(!a.startsWith('/browse?')||!b.startsWith('/browse?'))return false;
 return new URLSearchParams(a.split('?')[1]).get('fuel')===new URLSearchParams(b.split('?')[1]).get('fuel');
}
