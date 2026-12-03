export const messageDuration={success:3000,info:4000,warning:5500,error:7500};
type Timers={now:()=>number;set:(fn:()=>void,ms:number)=>unknown;clear:(id:unknown)=>void};
export function createDismissTimer(duration:number,beginExit:()=>void,finish:()=>void,t:Timers,exitMs=180){
 let remaining=duration,started=0,timer:unknown,exiting=false,disposed=false;const paused=new Set<string>();
 const clear=()=>{t.clear(timer);timer=undefined;};
 const dismiss=()=>{if(disposed||exiting)return;exiting=true;clear();beginExit();timer=t.set(()=>{if(!disposed)finish();},exitMs);};
 const resume=(reason:string)=>{paused.delete(reason);if(disposed||exiting||paused.size||timer!==undefined)return;started=t.now();timer=t.set(dismiss,remaining);};
 const pause=(reason:string)=>{if(disposed||exiting)return;if(!paused.size&&timer!==undefined){remaining=Math.max(0,remaining-(t.now()-started));clear();}paused.add(reason);};
 resume('initial');return {pause,resume,dismiss,dispose:()=>{disposed=true;clear();}};
}
