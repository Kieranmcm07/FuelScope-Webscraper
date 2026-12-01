export type Sound='click'|'pop'|'confirmation'|'save'|'notification'|'error'|'open'|'close';
const priority:Record<Sound,number>={click:1,pop:2,open:3,close:3,save:4,confirmation:4,notification:5,error:6};
let context:AudioContext|null=null,enabled=false,volume=.25,unlocked=false,pending:Sound|null=null,queued=false,last=-1;
export function configureSound(on:boolean,level:number){enabled=on;volume=Math.max(0,Math.min(1,level));}
export function unlockSound(){unlocked=true;if(!enabled)return;try{context??=new AudioContext();if(context.state==='suspended')void context.resume().catch(()=>{});}catch{/* Optional audio may be unavailable. */}}
export function playSound(kind:Sound){
 if(!enabled||!unlocked||volume===0)return;
 if(!pending||priority[kind]>priority[pending])pending=kind;
 if(queued)return;queued=true;
 queueMicrotask(()=>{queued=false;const sound=pending;pending=null;if(sound)synthesise(sound);});
}
function synthesise(kind:Sound){
 if(!enabled||!context||context.state!=='running')return;
 const now=context.currentTime;if(now-last<.045)return;last=now;
 const voices:Record<Sound,number[]>={click:[900,580],pop:[480,760],confirmation:[523,659,784],save:[440,660],notification:[659,988,784],error:[330,247,196],open:[360,520],close:[520,360]};
 const short=kind==='click'||kind==='pop',duration=short?.045:.12,spacing=short?.018:.065;
 voices[kind].forEach((hz,index)=>{
  const oscillator=context!.createOscillator(),gain=context!.createGain(),filter=context!.createBiquadFilter(),start=now+index*spacing;
  oscillator.type=kind==='pop'?'triangle':'sine';oscillator.frequency.setValueAtTime(hz,start);oscillator.frequency.exponentialRampToValueAtTime(hz*.96,start+duration);
  filter.type='lowpass';filter.frequency.value=1800;gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume*(short?.065:.09)),start+.007);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
  oscillator.connect(filter);filter.connect(gain);gain.connect(context!.destination);oscillator.start(start);oscillator.stop(start+duration+.02);oscillator.onended=()=>{oscillator.disconnect();filter.disconnect();gain.disconnect();};
 });
}
export function interactionSound(target:EventTarget|null){
 if(!(target instanceof Element))return;
 const control=target.closest('button,a,summary');if(!control||control.getAttribute('aria-disabled')==='true'||control.hasAttribute('disabled'))return;
 const semantic=control.getAttribute('data-sound');playSound(semantic&&semantic in priority?semantic as Sound:'click');
}
