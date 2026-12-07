import {renderCue,type Sound} from './soundPalette.ts';
export type {Sound} from './soundPalette.ts';
export const soundGroups=[
 {name:'Interaction',sounds:[['click','Press','Soft mechanical contact'],['navigation','Navigate','Short movement'],['open','Open panel','Rising texture'],['close','Close panel','Settling texture'],['fuel','Fuel selection','Smooth shift'],['station','Station','Focused contact']]},
 {name:'Confirmation',sounds:[['search','Search','Resolved chord'],['location','Location','Ascending confirmation'],['save','Save','Warm chime'],['remove','Remove','Descending chime'],['confirmation','Success','Soft resolution']]},
 {name:'Updates',sounds:[['drop','Price drop','Rising three-note signature'],['notification','Notification','Two-note signature'],['recovery','Collection recovery','Warm return'],['update','App update','Bright double chime'],['warning','Warning','Gentle attention'],['error','Error','Descending interval'],['startup','Startup','Optional welcome']]},
] as const;
export function soundCategory(kind:Sound){return ['notification','drop','recovery','update'].includes(kind)?'notification':'interaction';}
export function cueLevel(kind:Sound,touch=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches){return ['click','pop','navigation','open','close','fuel','station'].includes(kind)?(touch?.45:.36):soundCategory(kind)==='notification'?.8:.65;}
const priority:Record<Sound,number>={click:1,pop:2,navigation:2,station:3,fuel:3,open:2,close:2,save:4,remove:4,search:4,location:4,confirmation:4,notification:5,drop:5,recovery:5,update:5,warning:5,error:6,startup:5};
export const RESUME_TIMEOUT_MS=800,MAX_CUE_AGE_MS=300;
let context:AudioContext|null=null,master:GainNode|null=null;
let graph:AudioNode[]=[],stateListener:(()=>void)|null=null,stalled=false;
let attempt:{context:AudioContext;timer:ReturnType<typeof setTimeout>}|null=null;
const buffers=new Map<Sound,AudioBuffer>(),cleanup=new Map<ReturnType<typeof setTimeout>,()=>void>();
let enabled=false,interactions=true,notifications=true,volume=.25,unlocked=false,startup=false,welcomed=false,queued=false,last=-1,generation=0;
type Request={kind:Sound;preview:boolean;level:number;generation:number;created:number};
let pending:Request|null=null;
let active:{source:AudioBufferSourceNode;bus:GainNode;end:number;rank:number;preview:boolean;kind:Sound;timer:ReturnType<typeof setTimeout>}|null=null;
let diagnostics={state:'not created',attempts:0,failures:0,recoveries:0,contexts:0,status:'Waiting for user interaction'};
const listeners=new Set<()=>void>();
export const audioSnapshot=()=>diagnostics;
export function subscribeAudio(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
function report(status:string,changes:Partial<typeof diagnostics>={}){diagnostics={...diagnostics,state:context?.state??'not created',status,...changes};for(const listener of listeners)listener();}
function disconnect(source:AudioBufferSourceNode,bus:GainNode){try{source.disconnect();bus.disconnect();}catch{/* Already released. */}}
function retire(immediate=false){if(!active)return;const old=active;active=null;clearTimeout(old.timer);const now=context?.currentTime??0;
 try{old.bus.gain.cancelScheduledValues(now);if(!immediate)old.bus.gain.setTargetAtTime(0,now,.006);old.source.stop(immediate?now:now+.035);}catch{/* Ended or interrupted. */}
 if(immediate)disconnect(old.source,old.bus);else{const finish=()=>{cleanup.delete(timer);disconnect(old.source,old.bus);};const timer=setTimeout(finish,55);cleanup.set(timer,finish);}
}
function abandonResume(){if(attempt)clearTimeout(attempt.timer);attempt=null;}
function discard(){generation++;pending=null;last=-1;retire(true);}
function resetContext(){
 abandonResume();discard();for(const [timer,finish] of cleanup){clearTimeout(timer);finish();}cleanup.clear();buffers.clear();
 const old=context;if(old&&stateListener)old.removeEventListener?.('statechange',stateListener);stateListener=null;
 for(const node of graph)try{node.disconnect();}catch{/* Already disconnected. */}graph=[];context=null;master=null;stalled=false;
 if(old&&old.state!=='closed')try{void old.close?.().catch(()=>{});}catch{/* Best-effort disposal. */}
}
export function configureSound(on:boolean,level:number,welcome=false,interaction=true,notification=true){
 enabled=on;volume=Number.isFinite(level)?Math.max(0,Math.min(1,level)):.25;startup=welcome;interactions=interaction;notifications=notification;generation++;pending=null;
 if(!on||!interaction||!notification)retire();else if(active&&!active.preview&&context)active.bus.gain.setTargetAtTime(volume*cueLevel(active.kind),context.currentTime,.02);
}
/** Called only by user gestures or explicit previews, never by lifecycle events. */
function ensureAudio(){
 try{
  if(context?.state==='closed'||stalled)resetContext();
  if(!context){context=new AudioContext();master=context.createGain();master.gain.value=.8;
   const filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=4200;filter.Q.value=.5;
   const limiter=context.createDynamicsCompressor();limiter.threshold.value=-5;limiter.knee.value=6;limiter.ratio.value=12;limiter.attack.value=.003;limiter.release.value=.08;
   graph=[master,filter,limiter];master.connect(filter);filter.connect(limiter);limiter.connect(context.destination);
   const owned=context;stateListener=()=>{if(context!==owned)return;if(owned.state!=='running'){discard();}report('Context state changed');};owned.addEventListener?.('statechange',stateListener);
   report('Audio pipeline ready',{contexts:diagnostics.contexts+1});
  }
  if(context.state==='running'){if(attempt){abandonResume();report('Audio recovered',{recoveries:diagnostics.recoveries+1});}return;}
  if(attempt)return;
  const owned=context,request={context:owned,timer:setTimeout(()=>{},0)};clearTimeout(request.timer);
  request.timer=setTimeout(()=>{if(attempt!==request)return;attempt=null;stalled=true;discard();report('Resume timed out; next interaction rebuilds audio',{failures:diagnostics.failures+1});},RESUME_TIMEOUT_MS);attempt=request;
  report('Resuming after user interaction',{attempts:diagnostics.attempts+1});
  const fail=()=>{if(attempt!==request||context!==owned)return;abandonResume();discard();report('Resume failed; tap to retry',{failures:diagnostics.failures+1});};
  try{void owned.resume().then(()=>{if(attempt!==request||context!==owned)return;abandonResume();if(owned.state!=='running'){discard();report('Still interrupted; tap to retry',{failures:diagnostics.failures+1});return;}report('Audio recovered',{recoveries:diagnostics.recoveries+1});flush();},fail);}catch{fail();}
 }catch{resetContext();report('Audio setup failed; tap to retry',{failures:diagnostics.failures+1});}
}
export function unlockSound(){unlocked=true;if(!enabled)return;ensureAudio();if(startup&&!welcomed){welcomed=true;playSound('startup');}}
function allowed(kind:Sound){return enabled&&(soundCategory(kind)==='notification'?notifications:interactions);}
function flush(){
 if(attempt)return;const next=pending;pending=null;
 if(next&&next.generation===generation&&(next.preview||allowed(next.kind))){if(Date.now()-next.created<=MAX_CUE_AGE_MS)synthesise(next);else report('Expired sound discarded');}
}
function enqueue(request:Request){if(!pending||request.preview||!pending.preview&&priority[request.kind]>priority[pending.kind])pending=request;if(queued)return;queued=true;
 queueMicrotask(()=>{queued=false;flush();});
}
export function playSound(kind:Sound){if(!allowed(kind)||!unlocked||volume===0)return;enqueue({kind,preview:false,level:volume,generation,created:Date.now()});}
/** Explicit preview auditions muted/unapplied preferences without changing them. */
export function previewSound(kind:Sound,level:number){if(!Number.isFinite(level)||level<=0)return;unlocked=true;ensureAudio();enqueue({kind,preview:true,level:Math.min(1,level),generation,created:Date.now()});}
function synthesise({kind,level,preview}:Request){
 if(!context||!master||context.state!=='running'){report('Playback unavailable; waiting for next interaction');return;}
 const now=context.currentTime;if(now-last<.07||!preview&&active&&active.rank>priority[kind]&&active.end-now>.12)return;
 let source:AudioBufferSourceNode|undefined,bus:GainNode|undefined;
 try{
  let buffer=buffers.get(kind);if(!buffer){const samples=renderCue(kind,context.sampleRate);buffer=context.createBuffer(1,samples.length,context.sampleRate);buffer.getChannelData(0).set(samples);buffers.set(kind,buffer);}
  retire();last=now;source=context.createBufferSource();bus=context.createGain();source.buffer=buffer;bus.gain.value=level*cueLevel(kind);source.connect(bus);bus.connect(master);source.start(now);source.stop(now+buffer.duration+.01);
  const ownedSource=source,ownedBus=bus;
  const timer=setTimeout(()=>{disconnect(ownedSource,ownedBus);if(active?.source===ownedSource)active=null;},buffer.duration*1000+60);active={source,bus,end:now+buffer.duration,rank:priority[kind],preview,kind,timer};
  report(preview?'Preview played':'Sound played');
 }catch{if(source&&bus){try{source.stop();}catch{/* Not started. */}disconnect(source,bus);}last=-1;report('Playback failed; tap to retry',{failures:diagnostics.failures+1});}
}
/** Returning to the page never autoplays or bypasses browser gesture requirements. */
export function installAudioLifecycle(doc:Document=document,view:Window=window){
 const pause=()=>{unlocked=false;abandonResume();discard();report('Backgrounded; waiting for next interaction');};
 const visibility=()=>{if(doc.hidden)pause();else report('Page visible; tap to resume if needed');};
 const pageshow=()=>report('Page restored; tap to resume if needed');
 doc.addEventListener('visibilitychange',visibility);view.addEventListener('pagehide',pause);view.addEventListener('pageshow',pageshow);
 return()=>{doc.removeEventListener('visibilitychange',visibility);view.removeEventListener('pagehide',pause);view.removeEventListener('pageshow',pageshow);resetContext();unlocked=false;};
}
/** Resolve semantic feedback without changing any playback gain or preferences. */
export function interactionCue(control:Element,phase:'click'|'change'='click'):Sound|null {
 if(control.closest('[data-sound="none"],[inert]')||control.matches(':disabled,[aria-disabled="true"]'))return null;
 const semantic=control.getAttribute('data-sound');
 if(phase==='change')return control.matches('select,input[type="checkbox"],input[type="radio"]')?'pop':null;
 if(control.matches('input,select')||control.closest('.fuel-switch')&&control.getAttribute('aria-pressed')==='true')return null;
 if(control.closest('nav')&&(control.classList.contains('active')||control.hasAttribute('aria-current')))return null;
 if(semantic&&semantic in priority)return semantic as Sound;
 if(control.matches('summary'))return control.parentElement?.hasAttribute('open')?'close':'open';
 if(control.hasAttribute('aria-expanded'))return control.getAttribute('aria-expanded')==='true'?'close':'open';
 if(control.closest('nav,.more-menu'))return 'navigation';
 if(control.matches('a')&&!control.hasAttribute('href'))return null;
 return 'click';
}
const soundedEvents=new WeakSet<Event>();
export function interactionSound(target:EventTarget|null,event?:Event,phase:'click'|'change'='click'){
 if(!(target instanceof Element)||event&&soundedEvents.has(event))return;
 const control=target.closest('button,a,summary,input,select');if(!control)return;
 const cue=interactionCue(control,phase);if(!cue)return;
 if(event)soundedEvents.add(event);playSound(cue);
}
