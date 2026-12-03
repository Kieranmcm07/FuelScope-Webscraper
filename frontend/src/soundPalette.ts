/** Original FuelScope damped-resonator score. No recordings or third-party sounds. */
export type Sound='click'|'pop'|'fuel'|'confirmation'|'save'|'remove'|'notification'|'warning'|'error'|'open'|'close'|'search'|'location'|'drop'|'startup';
type Voice=[frequency:number,end:number,onset:number,decay:number,gain:number];
const score:Record<Sound,Voice[]>={
 click:[[128,76,0,.075,.7],[430,310,.005,.055,.16]],pop:[[190,150,0,.1,.45],[380,310,.008,.095,.12]],
 open:[[207,277,0,.15,.38],[414,554,.012,.13,.10]],close:[[277,207,0,.13,.36],[415,310,.01,.11,.09]],
 fuel:[[246,293,0,.15,.38],[369,440,.016,.16,.11]],
 confirmation:[[261.63,261.63,0,.17,.30],[392,392,.055,.20,.24]],
 search:[[293.66,293.66,0,.19,.32],[440,440,.045,.21,.20]],location:[[220,293.66,0,.17,.3],[440,440,.07,.23,.23]],
 save:[[329.63,329.63,0,.19,.32],[493.88,493.88,.035,.23,.17]],remove:[[293.66,246.94,0,.14,.33],[196,196,.04,.15,.20]],
 notification:[[293.66,293.66,0,.20,.28],[440,440,.085,.23,.23]],
 drop:[[293.66,293.66,0,.16,.27],[369.99,369.99,.075,.18,.25],[440,440,.15,.23,.23]],
 warning:[[233.08,220,0,.16,.32],[293.66,277.18,.06,.15,.12]],error:[[220,196,0,.14,.3],[174.61,164.81,.07,.17,.22]],
 startup:[[130.81,261.63,0,.28,.23],[392,392,.11,.25,.18],[523.25,523.25,.18,.24,.14]],
};
export function renderCue(kind:Sound,rate:number){
 const voices=score[kind],duration=Math.max(...voices.map(v=>v[2]+v[3]))+.045;
 const data=new Float32Array(Math.ceil(duration*rate));let seed=1729,noiseState=0,peak=0;
 // Modal partials have different decay times. Slight inharmonicity gives a muted,
 // struck-metal body instead of a sustained oscillator beep. Smooth 7ms contact.
 for(let i=0;i<data.length;i++){
  const t=i/rate;let sample=0;
  for(const [frequency,end,onset,decay,gain] of voices){const age=t-onset;if(age<0||age>decay)continue;const u=age/decay,attack=1-Math.exp(-age/.005),release=(1-u)**2;
   const phase=2*Math.PI*(frequency*age+(end-frequency)*age*age/(2*decay));
   sample+=gain*attack*release*(Math.sin(phase+.12*Math.sin(phase*.5))*.64+Math.sin(phase*1.503)*.19*Math.exp(-u*3)+Math.sin(phase*2.756)*.08*Math.exp(-u*5)+Math.sin(phase*4.07)*.025*Math.exp(-u*8));
  }
  seed=(seed*16807)%2147483647;const n=seed/2147483647*2-1;noiseState+=.15*(n-noiseState);
  sample+=noiseState*(1-Math.exp(-t/.0015))*Math.exp(-t/.012)*(kind==='click'?.22:.035);
  data[i]=sample;peak=Math.max(peak,Math.abs(sample));
 }
 // Subtle early reflection is baked into the cue, avoiding a live feedback graph.
 const delay=Math.round(rate*.023);for(let i=data.length-1;i>=delay;i--)data[i]+=data[i-delay]*.075;
 const scale=.48/Math.max(.48,peak*1.075);for(let i=0;i<data.length;i++)data[i]*=scale*Math.min(1,(data.length-1-i)/(rate*.015));
 return data;
}
