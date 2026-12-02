export type Sound='click'|'pop'|'fuel'|'confirmation'|'save'|'remove'|'notification'|'error'|'open'|'close'|'search'|'location'|'drop'|'startup';
export const soundGroups=[
 {name:'Touch & movement',sounds:[['click','Tactile','A soft mechanical contact'],['open','Navigate','A brushed tonal sweep'],['close','Return','A gentle settling tone'],['fuel','Fuel selection','A liquid tonal shift']]},
 {name:'Little rewards',sounds:[['search','Found it','A resolving glass chord'],['location','Located','An ascending beacon'],['save','Bookmark','A delicate harmonic bloom'],['remove','Unsave','A warm descending release']]},
 {name:'Stay informed',sounds:[['drop','Price drop','FuelScope’s positive three-note motif'],['notification','Notification','A clear, rounded signature'],['error','Try again','A muted downward interval'],['startup','Welcome','An optional opening signature']]},
] as const;
const priority:Record<Sound,number>={click:1,pop:2,fuel:3,open:2,close:2,save:4,remove:4,search:4,location:4,confirmation:4,notification:5,drop:5,error:6,startup:5};
// Original score: frequency, destination, onset, decay, level. Harmonic layers and
// filtered transients provide the timbre; no recordings or external audio assets.
type Note=[number,number,number,number,number];
const score:Record<Sound,Note[]>={
 click:[[135,73,0,.075,.5],[1040,760,.003,.048,.12]],
 pop:[[370,294,0,.12,.34],[740,588,.012,.10,.1]],
 fuel:[[294,392,0,.14,.32],[588,784,.025,.19,.12],[1176,1568,.04,.12,.035]],
 open:[[196,294,0,.18,.25],[588,880,.025,.21,.085]],
 close:[[294,196,0,.17,.22],[880,588,.018,.19,.07]],
 search:[[440,440,0,.18,.22],[587.33,587.33,.065,.25,.27],[880,880,.10,.3,.09]],
 location:[[293.66,440,0,.2,.22],[587.33,587.33,.09,.3,.24],[1174.66,1174.66,.16,.32,.07]],
 save:[[587.33,587.33,0,.22,.24],[880,880,.045,.3,.14],[1479.98,1479.98,.085,.35,.06]],
 remove:[[587.33,440,0,.15,.20],[293.66,293.66,.055,.23,.20]],
 confirmation:[[440,440,0,.16,.2],[587.33,587.33,.06,.24,.23],[880,880,.1,.24,.08]],
 drop:[[587.33,587.33,0,.23,.23],[739.99,739.99,.105,.24,.20],[880,880,.21,.38,.22]],
 notification:[[440,440,0,.23,.23],[587.33,587.33,.11,.33,.25],[1174.66,1174.66,.11,.36,.05]],
 error:[[349.23,329.63,0,.19,.21],[261.63,246.94,.085,.24,.19]],
 startup:[[146.83,293.66,0,.34,.2],[440,440,.13,.34,.16],[587.33,587.33,.24,.43,.19],[880,880,.29,.4,.07]],
};
let context:AudioContext|null=null,master:GainNode|null=null,noise:AudioBuffer|null=null;
let enabled=false,volume=.25,unlocked=false,startup=false,welcomed=false,pending:Sound|null=null,queued=false,last=-1;
let active:{bus:GainNode;sources:AudioScheduledSourceNode[];nodes:AudioNode[];end:number;rank:number;timer:ReturnType<typeof setTimeout>}|null=null;
function retire(){if(!active||!context)return;const old=active;active=null;clearTimeout(old.timer);const now=context.currentTime;old.bus.gain.cancelScheduledValues(now);old.bus.gain.setTargetAtTime(0,now,.008);for(const source of old.sources)try{source.stop(now+.04);}catch{/* Already ended. */}setTimeout(()=>old.nodes.forEach(n=>n.disconnect()),70);}
export function configureSound(on:boolean,level:number,welcome=false){enabled=on;volume=Number.isFinite(level)?Math.max(0,Math.min(1,level)):.25;startup=welcome;if(master&&context)master.gain.setTargetAtTime(on?volume*.55:0,context.currentTime,.025);if(!on)retire();}
export function unlockSound(){
 unlocked=true;if(!enabled)return;
 try{if(!context){context=new AudioContext();master=context.createGain();master.gain.value=volume*.55;master.connect(context.destination);noise=context.createBuffer(1,Math.ceil(context.sampleRate*.1),context.sampleRate);const values=noise.getChannelData(0);let seed=7429;for(let i=0;i<values.length;i++){seed=(seed*16807)%2147483647;values[i]=(seed/2147483647*2-1);}}
 if(context.state==='suspended')void context.resume().then(()=>{if(startup&&!welcomed){welcomed=true;playSound('startup');}}).catch(()=>{});
 else if(startup&&!welcomed){welcomed=true;playSound('startup');}
 }catch{/* Playback is optional and never blocks interaction. */}
}
export function playSound(kind:Sound){if(!enabled||!unlocked||volume===0)return;if(!pending||priority[kind]>priority[pending])pending=kind;if(queued)return;queued=true;queueMicrotask(()=>{queued=false;const next=pending;pending=null;if(next)synthesise(next);});}
function synthesise(kind:Sound){
 if(!enabled||!context||!master||context.state!=='running')return;
 const now=context.currentTime;if(now-last<.065)return;
 if(active&&active.rank>priority[kind]&&active.end-now>.18)return;
 retire();last=now;
 const bus=context.createGain(),echo=context.createDelay(.15),echoGain=context.createGain();bus.gain.value=1;bus.connect(master);bus.connect(echo);echo.delayTime.value=.048;echoGain.gain.value=.12;echo.connect(echoGain);echoGain.connect(master);
 const nodes:AudioNode[]=[bus,echo,echoGain],sources:AudioScheduledSourceNode[]=[];
 let end=now;
 for(const [frequency,destination,onset,decay,level] of score[kind]){
  const start=now+onset;end=Math.max(end,start+decay+.07);
  for(const [ratio,weight,pan] of [[1,1,-.1],[2.003,.13,.17],[3.997,.025,-.15]]){
   const tone=context.createOscillator(),gain=context.createGain(),position=context.createStereoPanner();tone.type='sine';position.pan.value=pan;
   tone.frequency.setValueAtTime(frequency*ratio,start);tone.frequency.exponentialRampToValueAtTime(destination*ratio,start+decay*.8);
   gain.gain.setValueAtTime(.00001,start);gain.gain.exponentialRampToValueAtTime(Math.max(.00002,level*weight),start+.012);gain.gain.exponentialRampToValueAtTime(.00001,start+decay);
   tone.connect(gain);gain.connect(position);position.connect(bus);tone.start(start);tone.stop(start+decay+.02);sources.push(tone);nodes.push(tone,gain,position);
  }
 }
 if(noise){const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();source.buffer=noise;filter.type='bandpass';filter.frequency.value=kind==='click'?1800:900;filter.Q.value=.65;gain.gain.setValueAtTime(.00001,now);gain.gain.exponentialRampToValueAtTime(kind==='click'?.065:.016,now+.004);gain.gain.exponentialRampToValueAtTime(.00001,now+.06);source.connect(filter);filter.connect(gain);gain.connect(bus);source.start(now);source.stop(now+.08);sources.push(source);nodes.push(source,filter,gain);}
 const timer=setTimeout(()=>{nodes.forEach(n=>n.disconnect());if(active?.bus===bus)active=null;},(end-now)*1000+100);
 active={bus,sources,nodes,end,rank:priority[kind],timer};
}
export function interactionSound(target:EventTarget|null){if(!(target instanceof Element))return;const control=target.closest('button,a,summary');if(!control||control.getAttribute('aria-disabled')==='true'||control.hasAttribute('disabled'))return;const semantic=control.getAttribute('data-sound');playSound(semantic&&semantic in priority?semantic as Sound:control.closest('nav')?'open':'click');}
