export type Sound='click'|'pop'|'confirmation'|'save'|'notification'|'error'|'open'|'close'|'search'|'location'|'drop';
const priority:Record<Sound,number>={click:1,pop:2,open:3,close:3,save:4,search:4,location:4,confirmation:4,notification:5,drop:5,error:6};
let context:AudioContext|null=null,enabled=false,volume=.25,unlocked=false,pending:Sound|null=null,queued=false,last=-1;
export function configureSound(on:boolean,level:number){enabled=on;volume=Math.max(0,Math.min(1,level));}
export function unlockSound(){unlocked=true;if(!enabled)return;try{context??=new AudioContext();if(context.state==='suspended')void context.resume().catch(()=>{});}catch{/* Audio remains optional. */}}
export function playSound(kind:Sound){
 if(!enabled||!unlocked||volume===0)return;
 if(!pending||priority[kind]>priority[pending])pending=kind;
 if(queued)return;queued=true;
 queueMicrotask(()=>{queued=false;const sound=pending;pending=null;if(sound)synthesise(sound);});
}
// Original layered, damped resonances: tactile clicks, glass chimes and soft sweeps.
// [start Hz, finish Hz, delay, decay, relative level, oscillator shape]
type Voice=[number,number,number,number,number,OscillatorType];
const score:Record<Sound,Voice[]>={
 click:[[155,80,0,.055,.7,'sine'],[2100,850,0,.024,.16,'triangle']],
 pop:[[420,180,0,.09,.6,'sine'],[1260,630,.012,.06,.13,'sine']],
 open:[[220,440,0,.14,.32,'sine'],[660,880,.035,.18,.16,'sine']],
 close:[[440,220,0,.12,.30,'sine'],[880,440,.025,.13,.12,'sine']],
 confirmation:[[523,523,0,.18,.34,'sine'],[784,784,.055,.24,.25,'sine'],[1318,1318,.10,.30,.12,'sine']],
 search:[[330,660,0,.14,.28,'triangle'],[990,990,.11,.24,.22,'sine']],
 location:[[440,880,0,.18,.23,'sine'],[1320,1320,.14,.28,.18,'sine'],[1760,1760,.22,.22,.09,'sine']],
 save:[[260,520,0,.10,.35,'sine'],[1040,1040,.065,.22,.21,'sine'],[1560,1560,.09,.15,.08,'sine']],
 notification:[[587,587,0,.30,.25,'sine'],[880,880,.08,.35,.19,'sine'],[1174,1174,.15,.30,.10,'sine']],
 drop:[[1046,784,0,.13,.23,'sine'],[784,659,.08,.18,.23,'sine'],[523,523,.18,.32,.30,'sine']],
 error:[[392,294,0,.16,.28,'sine'],[294,196,.10,.23,.25,'triangle']],
};
function synthesise(kind:Sound){
 if(!enabled||!context||context.state!=='running')return;
 const now=context.currentTime;if(now-last<.045)return;last=now;
 score[kind].forEach(([from,to,delay,decay,level,shape])=>{
  const oscillator=context!.createOscillator(),gain=context!.createGain(),filter=context!.createBiquadFilter(),start=now+delay;
  oscillator.type=shape;oscillator.frequency.setValueAtTime(from,start);oscillator.frequency.exponentialRampToValueAtTime(to,start+decay);
  filter.type='lowpass';filter.frequency.value=2600;
  gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume*level*.25),start+.006);gain.gain.exponentialRampToValueAtTime(.0001,start+decay);
  oscillator.connect(filter);filter.connect(gain);gain.connect(context!.destination);oscillator.start(start);oscillator.stop(start+decay+.02);
  oscillator.onended=()=>{oscillator.disconnect();filter.disconnect();gain.disconnect();};
 });
}
export function interactionSound(target:EventTarget|null){
 if(!(target instanceof Element))return;
 const control=target.closest('button,a,summary');if(!control||control.getAttribute('aria-disabled')==='true'||control.hasAttribute('disabled'))return;
 const semantic=control.getAttribute('data-sound');playSound(semantic&&semantic in priority?semantic as Sound:control.closest('nav')?'open':'click');
}
