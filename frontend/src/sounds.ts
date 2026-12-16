import {controlHaptic} from './haptics.ts';
import {clips,cueSamples,sampleRate,paletteReady,loadPalette,type Sound} from './soundPalette.ts';
export type {Sound} from './soundPalette.ts';
export const soundGroups=[
 {name:'Controls',sounds:[['click','Button'],['pop','Switch'],['navigation','Navigate'],['open','Open'],['close','Close'],['fuel','Fuel'],['station','Station']]},
 {name:'Confirmations',sounds:[['search','Search'],['location','Location'],['save','Favourite'],['remove','Remove'],['confirmation','Record saved']]},
 {name:'Alerts & welcome',sounds:[['drop','Price drop'],['notification','Notification'],['recovery','Reconnected'],['update','App update'],['warning','Warning'],['error','Error'],['startup','Welcome']]},
] as const;
export function soundCategory(kind:Sound){return ['notification','drop','recovery','update'].includes(kind)?'notification':'interaction';}
export function cueLevel(kind:Sound,touch=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches){return ['click','pop','navigation','open','close','fuel','station'].includes(kind)?(touch?.45:.36):soundCategory(kind)==='notification'?.8:.65;}
const priority:Record<Sound,number>={click:1,pop:2,navigation:2,station:3,fuel:3,open:2,close:2,save:4,remove:4,search:4,location:4,confirmation:4,notification:5,drop:5,recovery:5,update:5,warning:5,error:6,startup:5};
export const RESUME_TIMEOUT_MS=800,MAX_CUE_AGE_MS=300;
let context:AudioContext|null=null,master:GainNode|null=null;
let graph:AudioNode[]=[],stateListener:(()=>void)|null=null,stalled=false;
let attempt:{context:AudioContext;timer:ReturnType<typeof setTimeout>}|null=null;
const buffers=new Map<typeof clips[Sound],AudioBuffer>(),cleanup=new Map<ReturnType<typeof setTimeout>,()=>void>();
let enabled=false,interactions=true,notifications=true,volume=.25,unlocked=false,startup=false,welcomed=false,queued=false,last=-1,generation=0;
type Request={kind:Sound;preview:boolean;level:number;generation:number;created:number};
let pending:Request|null=null;
let active:{source:AudioBufferSourceNode;bus:GainNode;end:number;rank:number;preview:boolean;kind:Sound;timer:ReturnType<typeof setTimeout>}|null=null;
let foreground=true,scheduledAt=0;
let diagnostics={activated:false,lastCue:'None',lastResult:'No request yet',lastFailure:'None',state:'not created',attempts:0,failures:0,recoveries:0,contexts:0,status:'Waiting for user interaction'};
const listeners=new Set<()=>void>();
export const audioSnapshot=()=>diagnostics;
export function subscribeAudio(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
function report(status:string,changes:Partial<typeof diagnostics>={}){diagnostics={...diagnostics,activated:unlocked,state:context?.state??'not created',status,...(changes.failures?{lastFailure:status,lastResult:'Audio unavailable'}:{}),...changes};for(const listener of listeners)listener();}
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
 if(enabled===on&&volume===level&&startup===welcome&&interactions===interaction&&notifications===notification)return;
 enabled=on;volume=Number.isFinite(level)?Math.max(0,Math.min(1,level)):.25;startup=welcome;interactions=interaction;notifications=notification;generation++;pending=null;
 if(on&&volume>0)void loadPalette().catch(()=>{/* Retry on the next gesture. */});
 if(!on||(active&&!active.preview&&!allowed(active.kind)))retire(true);else if(active&&!active.preview&&context)active.bus.gain.setTargetAtTime(volume*cueLevel(active.kind),context.currentTime,.02);
}
function recovered(){
 if(!attempt)return;
 abandonResume();
 report('Audio recovered',{recoveries:diagnostics.recoveries+1});
 flush();
}
/** Called only by user gestures or explicit previews, never by lifecycle events. */
function ensureAudio(){
 try{
  // If the WebView reports running but the render clock never advanced, the
  // duplicate guard would otherwise suppress every further tap.
  if(context?.state==='running'&&last>=0&&context.currentTime===last&&Date.now()-scheduledAt>RESUME_TIMEOUT_MS){
    stalled=true;
    report('Audio clock stalled; rebuilding',{failures:diagnostics.failures+1});
  }
  if(context?.state==='closed'||stalled)resetContext();
  if(!context){context=new AudioContext();master=context.createGain();master.gain.value=.8;
   const filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=4200;filter.Q.value=.5;
   const limiter=context.createDynamicsCompressor();limiter.threshold.value=-5;limiter.knee.value=6;limiter.ratio.value=12;limiter.attack.value=.003;limiter.release.value=.08;
   graph=[master,filter,limiter];master.connect(filter);filter.connect(limiter);limiter.connect(context.destination);
   const owned=context;stateListener=()=>{
    if(context!==owned)return;
    if(owned.state==='running'&&attempt){recovered();return;}
    // A suspension event can be delivered after a gesture has already begun resuming.
    if(owned.state==='closed'){abandonResume();discard();}
    else if(owned.state!=='running'&&!attempt)discard();
    report('Context state changed');
   };owned.addEventListener?.('statechange',stateListener);
   report('Audio pipeline ready',{contexts:diagnostics.contexts+1});
  }
  if(context.state==='running'){recovered();return;}
  if(attempt)return;
  const owned=context,request={context:owned,timer:setTimeout(()=>{},0)};clearTimeout(request.timer);
  request.timer=setTimeout(()=>{if(attempt!==request)return;if(owned.state==='running'){recovered();return;}attempt=null;stalled=true;discard();report('Resume timed out; next interaction rebuilds audio',{failures:diagnostics.failures+1});},RESUME_TIMEOUT_MS);attempt=request;
  report('Resuming after user interaction',{attempts:diagnostics.attempts+1});
  const fail=()=>{if(attempt!==request||context!==owned)return;abandonResume();discard();report('Resume failed; tap to retry',{failures:diagnostics.failures+1});};
  try{void owned.resume().then(()=>{if(attempt!==request||context!==owned)return;if(owned.state!=='running'){fail();return;}recovered();},fail);}catch{fail();}
 }catch{resetContext();report('Audio setup failed; tap to retry',{failures:diagnostics.failures+1});}
}
/** Only use browser activation events. In particular, touch pointerdown is too early. */
export function activateAudio(event:Event){
 if(!event.isTrusted||!foreground||!enabled)return;
 const pointer=event as PointerEvent;
 if(event.type==='pointerdown'||event.type==='pointerup'){
   if(pointer.isPrimary===false||pointer.button!==0||(event.type==='pointerdown')!==(pointer.pointerType==='mouse'))return;
 }else if(event.type==='keydown'){
   const key=event as KeyboardEvent;
   if(key.repeat||key.ctrlKey||key.metaKey||key.altKey||key.key==='Escape')return;
 }else if(event.type!=='click')return;
 const target=event.target;
 // Previews own their gesture. A welcome cue must never steal the first preview.
 if(typeof Element!=='undefined'&&target instanceof Element&&target.closest('[data-feedback-test],:disabled,[inert],[aria-disabled="true"]'))return;
 unlockSound(event.type==='click'||event.type==='keydown'&&['Enter',' '].includes((event as KeyboardEvent).key));
}
export function unlockSound(welcome=true){if(!foreground)return;unlocked=true;if(!enabled)return;ensureAudio();if(welcome&&startup&&!welcomed){welcomed=true;playSound('startup');}}
function allowed(kind:Sound){return enabled&&(soundCategory(kind)==='notification'?notifications:interactions);}
let waitingForClips=false;
function flush(){
 if(attempt||!pending)return;
 if(!paletteReady()){
   if(!waitingForClips){
     waitingForClips=true;
     void loadPalette().then(()=>{waitingForClips=false;flush();},()=>{
       waitingForClips=false;
       if(pending){pending=null;report('Local sounds unavailable. Tap to retry.',{failures:diagnostics.failures+1});}
     });
   }
   return;
 }
 const next=pending;pending=null;
 if(next&&next.generation===generation&&(next.preview||allowed(next.kind))){if(Date.now()-next.created<=MAX_CUE_AGE_MS)scheduleClip(next);else report('Expired sound discarded',{lastResult:'Expired before playback'});}
}
function enqueue(request:Request){
 if(!pending||Date.now()-pending.created>MAX_CUE_AGE_MS||request.preview||!pending.preview&&priority[request.kind]>priority[pending.kind]){
  pending=request;
  report('Waiting for audio',{lastCue:(request.preview?'Preview · ':'')+request.kind,lastResult:'Pending'});
 }
 if(queued)return;queued=true;
 queueMicrotask(()=>{queued=false;flush();});
}
export function playSound(kind:Sound){if(!foreground||!allowed(kind)||!unlocked||volume===0)return;enqueue({kind,preview:false,level:volume,generation,created:Date.now()});}
/** Explicit preview auditions muted/unapplied preferences without changing them. */
export function previewSound(kind:Sound,level:number){if(!foreground||!Number.isFinite(level)||level<=0)return;unlocked=true;ensureAudio();enqueue({kind,preview:true,level:Math.min(1,level),generation,created:Date.now()});}
function scheduleClip({kind,level,preview}:Request){
 if(!context||!master||context.state!=='running'){report('Playback unavailable; waiting for next interaction',{lastResult:'Context unavailable'});return;}
 const now=context.currentTime;
 if((now-last<.07&&(!preview||active?.preview))||(!preview&&active&&active.rank>priority[kind]&&active.end-now>.12)){
   report('Coalesced rapid feedback',{lastResult:'Suppressed duplicate or lower priority'});return;
 }
 let source:AudioBufferSourceNode|undefined,bus:GainNode|undefined;
 try{
  const clip=clips[kind];
  let buffer=buffers.get(clip);
  if(!buffer){
    const samples=cueSamples(kind);
    buffer=context.createBuffer(1,samples.length,sampleRate);
    buffer.getChannelData(0).set(samples);
    buffers.set(clip,buffer);
  }
  retire();last=now;scheduledAt=Date.now();source=context.createBufferSource();bus=context.createGain();source.buffer=buffer;bus.gain.value=level*cueLevel(kind);source.connect(bus);bus.connect(master);source.start(now);source.stop(now+buffer.duration+.01);
  const ownedSource=source,ownedBus=bus;
  // The audio clock can start later than the JS timer on a waking device.
  const release=()=>{
    clearTimeout(timer);ownedSource.onended=null;disconnect(ownedSource,ownedBus);
    if(active?.source===ownedSource)active=null;
  };
  const timer=setTimeout(release,buffer.duration*1000+1500);
  ownedSource.onended=release;
  active={source,bus,end:now+buffer.duration,rank:priority[kind],preview,kind,timer};
  report('Source scheduled',{lastResult:'Scheduled in Web Audio'});
 }catch{if(source&&bus){try{source.stop();}catch{/* Not started. */}disconnect(source,bus);}last=-1;stalled=true;report('Playback failed; tap to retry',{lastResult:'Scheduling failed',failures:diagnostics.failures+1});}
}
export function setAudioForeground(visible:boolean){
 if(visible===foreground)return;
 foreground=visible;
 if(!visible){
   unlocked=false;resetContext();
   report('Backgrounded; previous audio discarded',{lastResult:'Cleared on background'});
 }else report('Foreground; waiting for a new gesture');
}
/** Returning to the page never autoplays or bypasses browser gesture requirements. */
export function installAudioLifecycle(doc:Document=document,view:Window=window){
 const pause=()=>setAudioForeground(false);
 const visibility=()=>setAudioForeground(!doc.hidden);
 const pageshow=visibility;
 visibility();
 doc.addEventListener('visibilitychange',visibility);view.addEventListener('pagehide',pause);view.addEventListener('pageshow',pageshow);
 return()=>{doc.removeEventListener('visibilitychange',visibility);view.removeEventListener('pagehide',pause);view.removeEventListener('pageshow',pageshow);resetContext();unlocked=false;foreground=true;};
}
/** Resolve semantic feedback without changing any playback gain or preferences. */
export function interactionCue(control:Element,phase:'click'|'change'='click'):Sound|null {
 if(control.closest('[data-sound="none"],[inert]')||control.matches(':disabled,[aria-disabled="true"]'))return null;
 const semantic=control.getAttribute('data-sound');
 if(phase==='change'&&semantic==='fuel'&&control.matches('select'))return 'fuel';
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
 if(event)controlHaptic(control,event,phase);
 const cue=interactionCue(control,phase);if(!cue)return;
 if(event)soundedEvents.add(event);playSound(cue);
}
