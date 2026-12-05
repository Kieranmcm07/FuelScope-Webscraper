type MotionEntry={id:number;time:string;kind:string;detail:string};
type Snapshot={enabled:boolean;installed:boolean;pointer:string;entries:MotionEntry[]};
let snapshot:Snapshot={enabled:false,installed:false,pointer:'not received',entries:[]},sequence=0;
const listeners=new Set<()=>void>();
function publish(next:Snapshot){snapshot=next;for(const notify of listeners)notify();}
export const motionSnapshot=()=>snapshot;
export function subscribeMotion(notify:()=>void){listeners.add(notify);return()=>{listeners.delete(notify);};}
export function enableMotionDiagnostics(enabled:boolean){
 publish({...snapshot,enabled});
 try{sessionStorage.setItem('fuelscope-motion-diagnostics',enabled?'on':'off');}catch{/* Session tracing still works. */}
}
export function initialiseMotionDiagnostics(){
 try{enableMotionDiagnostics(new URLSearchParams(location.search).get('debug')==='motion'||sessionStorage.getItem('fuelscope-motion-diagnostics')==='on');}catch{/* No browser storage. */}
}
export function motionInstalled(installed:boolean){publish({...snapshot,installed});}
export function clearMotionDiagnostics(){publish({...snapshot,entries:[]});}
export function motionLog(kind:string,detail:string,pointer?:string){
 if(!snapshot.enabled)return;
 publish({...snapshot,pointer:pointer??snapshot.pointer,entries:[...snapshot.entries,{id:++sequence,time:new Date().toLocaleTimeString('en-GB'),kind,detail}].slice(-80)});
}
/** No labels, form contents, coordinates, URLs or network transmission. */
export function describeControl(element:Element|null){return element?.tagName?.toLowerCase()??'none';}
export function observeAnimation(animation:Animation,element:Element,label:string){
 if(!snapshot.enabled)return()=>{};
 let frame=0,next=0,started:number|undefined,finished=false,stopped=false;
 motionLog('start',`${label}; state=${animation.playState}; connected=${element.isConnected}`);
 const sample=(time:number)=>{
  if(stopped||!snapshot.enabled)return;
  started??=time;
  if(time-started>=next){
   const style=getComputedStyle(element),rect=element.getBoundingClientRect();
   motionLog('frame',`${label}; t=${Math.round(Number(animation.currentTime)||0)}ms; state=${animation.playState}; connected=${element.isConnected}; transform=${style.transform}; scale=${style.scale}; box=${rect.width.toFixed(1)}x${rect.height.toFixed(1)}`);
   next+=100;
  }
  if(next<=300&&!finished)frame=requestAnimationFrame(sample);
 };
 const finish=()=>{finished=true;cancelAnimationFrame(frame);motionLog('finish',label);};
 const cancel=()=>{cancelAnimationFrame(frame);motionLog(finished?'released':'cancel',label);};
 animation.addEventListener('finish',finish);animation.addEventListener('cancel',cancel);
 frame=requestAnimationFrame(sample);
 return()=>{stopped=true;cancelAnimationFrame(frame);animation.removeEventListener('finish',finish);animation.removeEventListener('cancel',cancel);};
}

export function runMotionTest(element:Element,reduced:boolean){
 if(reduced){motionLog('suppressed','Standalone test: motion preference');return()=>{};}
 if(!element.animate){motionLog('unsupported','Standalone test: Web Animations unavailable');return()=>{};}
 try{
  const animation=element.animate([{transform:'translateX(0) rotate(0)'},{transform:'translateX(20px) rotate(12deg)',offset:.5},{transform:'translateX(0) rotate(0)'}],{duration:800,easing:'ease-in-out'});
  const stop=observeAnimation(animation,element,'standalone transform test');
  return()=>{motionLog('cancel-request',`Standalone cleanup; previous state=${animation.playState}`);animation.cancel();stop();};
 }catch{motionLog('error','Standalone animation call failed');return()=>{};}
}
