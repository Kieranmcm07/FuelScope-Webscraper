import {renderCue,type Sound} from './soundPalette.ts';
export type {Sound} from './soundPalette.ts';
export const soundGroups=[
 {name:'Interaction',sounds:[['click','Touch','Muted mechanical contact'],['open','Open','Soft upward movement'],['close','Close','Settling tone'],['fuel','Fuel','Short tonal transition']]},
 {name:'Confirmation',sounds:[['search','Search','Resolved two-note chord'],['location','Location','Ascending confirmation'],['save','Save','Warm resonant contact'],['remove','Remove','Soft downward movement']]},
 {name:'Updates',sounds:[['drop','Price drop','A brief rising signature'],['notification','Notification','Two-note FuelScope signature'],['warning','Warning','Soft attention cue'],['error','Error','Short downward interval'],['startup','Startup','Optional opening chord']]},
] as const;
const priority:Record<Sound,number>={click:1,pop:2,fuel:3,open:2,close:2,save:4,remove:4,search:4,location:4,confirmation:4,notification:5,drop:5,warning:5,error:6,startup:5};
let context:AudioContext|null=null,master:GainNode|null=null,filter:BiquadFilterNode|null=null;
const buffers=new Map<Sound,AudioBuffer>();
let enabled=false,volume=.25,unlocked=false,startup=false,welcomed=false,pending:Sound|null=null,queued=false,last=-1;
let active:{source:AudioBufferSourceNode;bus:GainNode;end:number;rank:number;timer:ReturnType<typeof setTimeout>}|null=null;
function retire(){if(!active||!context)return;const old=active;active=null;clearTimeout(old.timer);const now=context.currentTime;old.bus.gain.cancelScheduledValues(now);old.bus.gain.setTargetAtTime(0,now,.006);try{old.source.stop(now+.035);}catch{/* Already ended. */}setTimeout(()=>{old.source.disconnect();old.bus.disconnect();},55);}
export function configureSound(on:boolean,level:number,welcome=false){enabled=on;volume=Number.isFinite(level)?Math.max(0,Math.min(1,level)):.25;startup=welcome;if(master&&context)master.gain.setTargetAtTime(on?volume*.55:0,context.currentTime,.02);if(!on){pending=null;retire();}}
export function unlockSound(){
 unlocked=true;if(!enabled)return;
 try{if(!context){context=new AudioContext();master=context.createGain();master.gain.value=volume*.55;filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=3400;filter.Q.value=.55;master.connect(filter);filter.connect(context.destination);}
 const welcome=()=>{if(enabled&&startup&&!welcomed){welcomed=true;playSound('startup');}};
 if(context.state==='suspended')void context.resume().then(welcome).catch(()=>{});else welcome();
 }catch{/* Sound never blocks the app. */}
}
export function playSound(kind:Sound){if(!enabled||!unlocked||volume===0)return;if(!pending||priority[kind]>priority[pending])pending=kind;if(queued)return;queued=true;queueMicrotask(()=>{queued=false;const next=pending;pending=null;if(next)synthesise(next);});}
function synthesise(kind:Sound){
 if(!enabled||!context||!master||context.state!=='running')return;
 const now=context.currentTime;if(now-last<.07||active&&active.rank>priority[kind]&&active.end-now>.12)return;
 let buffer=buffers.get(kind);if(!buffer){const samples=renderCue(kind,context.sampleRate);buffer=context.createBuffer(1,samples.length,context.sampleRate);buffer.getChannelData(0).set(samples);buffers.set(kind,buffer);}
 retire();last=now;const source=context.createBufferSource(),bus=context.createGain();source.buffer=buffer;bus.gain.value=1;source.connect(bus);bus.connect(master);source.start(now);source.stop(now+buffer.duration+.01);
 const timer=setTimeout(()=>{source.disconnect();bus.disconnect();if(active?.source===source)active=null;},buffer.duration*1000+60);active={source,bus,end:now+buffer.duration,rank:priority[kind],timer};
}
export function interactionSound(target:EventTarget|null){if(!(target instanceof Element))return;const control=target.closest('button,a,summary');if(!control||control.getAttribute('aria-disabled')==='true'||control.hasAttribute('disabled'))return;const semantic=control.getAttribute('data-sound');playSound(semantic&&semantic in priority?semantic as Sound:control.closest('nav')?'open':'click');}
