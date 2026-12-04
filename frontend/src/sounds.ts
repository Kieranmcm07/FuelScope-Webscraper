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
let context:AudioContext|null=null,master:GainNode|null=null,resuming:Promise<void>|null=null;
const buffers=new Map<Sound,AudioBuffer>();
let enabled=false,interactions=true,notifications=true,volume=.25,unlocked=false,startup=false,welcomed=false,queued=false,last=-1,generation=0;
type Request={kind:Sound;preview:boolean;level:number;generation:number};
let pending:Request|null=null;
let active:{source:AudioBufferSourceNode;bus:GainNode;end:number;rank:number;preview:boolean;kind:Sound;timer:ReturnType<typeof setTimeout>}|null=null;
function retire(){if(!active||!context)return;const old=active;active=null;clearTimeout(old.timer);const now=context.currentTime;old.bus.gain.cancelScheduledValues(now);old.bus.gain.setTargetAtTime(0,now,.006);try{old.source.stop(now+.035);}catch{/* Already ended. */}setTimeout(()=>{old.source.disconnect();old.bus.disconnect();},55);}
export function configureSound(on:boolean,level:number,welcome=false,interaction=true,notification=true){
 enabled=on;volume=Number.isFinite(level)?Math.max(0,Math.min(1,level)):.25;startup=welcome;interactions=interaction;notifications=notification;generation++;pending=null;
 if(!on||!interaction||!notification)retire();else if(active&&!active.preview&&context)active.bus.gain.setTargetAtTime(volume*cueLevel(active.kind),context.currentTime,.02);
}
function ensureAudio(){
 try{if(!context){context=new AudioContext();master=context.createGain();master.gain.value=.8;
  const filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=4200;filter.Q.value=.5;
  const limiter=context.createDynamicsCompressor();limiter.threshold.value=-5;limiter.knee.value=6;limiter.ratio.value=12;limiter.attack.value=.003;limiter.release.value=.08;
  master.connect(filter);filter.connect(limiter);limiter.connect(context.destination);
 }
 if(context.state!=='running'&&!resuming){resuming=context.resume().catch(()=>{}).finally(()=>{resuming=null;});}
 }catch{/* Browsers may deny audio; never block navigation. */}
}
export function unlockSound(){unlocked=true;if(!enabled)return;ensureAudio();if(startup&&!welcomed){welcomed=true;playSound('startup');}}
function allowed(kind:Sound){return enabled&&(soundCategory(kind)==='notification'?notifications:interactions);}
function enqueue(request:Request){if(!pending||request.preview||!pending.preview&&priority[request.kind]>priority[pending.kind])pending=request;if(queued)return;queued=true;
 queueMicrotask(async()=>{if(resuming)await resuming;queued=false;const next=pending;pending=null;if(next&&next.generation===generation&&(next.preview||allowed(next.kind)))synthesise(next);});
}
export function playSound(kind:Sound){if(!allowed(kind)||!unlocked||volume===0)return;enqueue({kind,preview:false,level:volume,generation});}
/** Explicit preview is the only way to audition muted/unapplied preferences. */
export function previewSound(kind:Sound,level:number){if(!Number.isFinite(level)||level<=0)return;unlocked=true;ensureAudio();enqueue({kind,preview:true,level:Math.min(1,level),generation});}
function synthesise({kind,level,preview}:Request){
 if(!context||!master||context.state!=='running')return;
 const now=context.currentTime;if(now-last<.07||!preview&&active&&active.rank>priority[kind]&&active.end-now>.12)return;
 let buffer=buffers.get(kind);if(!buffer){const samples=renderCue(kind,context.sampleRate);buffer=context.createBuffer(1,samples.length,context.sampleRate);buffer.getChannelData(0).set(samples);buffers.set(kind,buffer);}
 retire();last=now;const source=context.createBufferSource(),bus=context.createGain();source.buffer=buffer;bus.gain.value=level*cueLevel(kind);source.connect(bus);bus.connect(master);source.start(now);source.stop(now+buffer.duration+.01);
 const timer=setTimeout(()=>{source.disconnect();bus.disconnect();if(active?.source===source)active=null;},buffer.duration*1000+60);active={source,bus,end:now+buffer.duration,rank:priority[kind],preview,kind,timer};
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
