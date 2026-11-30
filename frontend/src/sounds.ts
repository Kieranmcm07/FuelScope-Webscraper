export type Sound = 'click'|'confirmation'|'save'|'notification'|'error';
let context:AudioContext|null=null;
let enabled=false, volume=.25, unlocked=false, last=0;
export function configureSound(on:boolean,level:number) {enabled=on;volume=Math.max(0,Math.min(1,level));}
export function unlockSound() {
  unlocked=true;
  if (!enabled) return;
  try {context??=new AudioContext(); if(context.state==='suspended')void context.resume().catch(()=>{});}catch{/* Optional audio may be unavailable. */}
}
// Original short sine tones. No remote assets, audio tracking or refresh/movement sounds.
export function playSound(kind:Sound) {
  if(!enabled||!unlocked||volume===0||!context||context.state!=='running')return;
  const now=context.currentTime;if(now-last<.065)return;last=now;
  const notes:Record<Sound,number[]>={click:[620],confirmation:[620,830],save:[520,780],notification:[660,880,660],error:[260,210]};
  for(const [i,hz] of notes[kind].entries()) {
    const osc=context.createOscillator(),gain=context.createGain(),start=now+i*.075;
    osc.type='sine';osc.frequency.value=hz;gain.gain.setValueAtTime(0,start);
    gain.gain.linearRampToValueAtTime(volume*.12,start+.008);gain.gain.exponentialRampToValueAtTime(.0001,start+.09);
    osc.connect(gain);gain.connect(context.destination);osc.start(start);osc.stop(start+.1);osc.onended=()=>{osc.disconnect();gain.disconnect();};
  }
}
