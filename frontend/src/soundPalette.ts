/** Original FuelScope contact/chime synthesis. No recordings or external assets. */
export type Sound='click'|'pop'|'fuel'|'confirmation'|'save'|'remove'|'notification'|'warning'|'error'|'open'|'close'|'search'|'location'|'drop'|'startup'|'navigation'|'station'|'recovery'|'update';
type Voice=[hz:number,end:number,onset:number,length:number,gain:number];
const score:Record<Sound,Voice[]>={
 click:[[720,460,0,.09,.7],[1460,1220,.003,.055,.18]],
 pop:[[620,780,0,.12,.55],[1240,1560,.008,.08,.14]],
 navigation:[[640,880,0,.14,.5],[960,1320,.018,.12,.16]],
 station:[[660,740,0,.12,.48],[1320,1480,.028,.14,.20]],
 open:[[580,870,0,.18,.5],[1160,1305,.025,.14,.16]],
 close:[[870,580,0,.15,.5],[1305,1160,.018,.12,.13]],
 fuel:[[740,830,0,.14,.5],[1110,1245,.02,.14,.18]],
 confirmation:[[659,659,0,.20,.45],[988,988,.065,.24,.32]],
 search:[[587,659,0,.19,.44],[880,988,.055,.24,.30]],
 location:[[523,659,0,.18,.4],[784,988,.065,.24,.3],[1318,1318,.11,.18,.1]],
 save:[[784,784,0,.22,.42],[1175,1175,.05,.25,.27],[1568,1568,.08,.18,.09]],
 remove:[[784,659,0,.16,.46],[588,523,.055,.17,.28]],
 notification:[[740,740,0,.21,.42],[1110,1110,.09,.26,.30],[1480,1480,.13,.18,.08]],
 drop:[[659,659,0,.18,.4],[830,830,.075,.20,.37],[988,988,.15,.27,.32]],
 warning:[[698,659,0,.17,.44],[1047,988,.09,.15,.23]],
 error:[[659,587,0,.16,.43],[494,440,.09,.19,.34]],
 recovery:[[587,659,0,.18,.4],[880,988,.08,.23,.28],[1175,1318,.14,.20,.1]],
 update:[[880,880,0,.19,.39],[1175,1175,.09,.24,.29]],
 startup:[[523,659,0,.24,.35],[988,988,.1,.25,.24],[1318,1318,.18,.24,.15]],
};
export function renderCue(kind:Sound,rate:number){
 const soft=['click','pop','navigation','station','open','close','fuel'].includes(kind);
 const voices:Voice[]=soft?score[kind].map(([f,end,onset,length,gain])=>[f*.94,end*.94,onset*.75,length*.75,gain]):score[kind];
 const duration=Math.max(...voices.map(v=>v[2]+v[3]))+.045;
 const data=new Float32Array(Math.ceil(duration*rate));let seed=1729,low=0;
 for(let i=0;i<data.length;i++){
  const t=i/rate;let sample=0;
  for(const [hz,end,onset,length,gain] of voices){const age=t-onset;if(age<0||age>length)continue;
   const u=age/length,attack=1-Math.exp(-age/.0035),release=Math.pow(1-u,1.5);
   const phase=2*Math.PI*(hz*age+(end-hz)*age*age/(2*length));
   // Brief FM contact, warm harmonic body and decaying inharmonic metal partial.
   sample+=gain*attack*release*(.63*Math.sin(phase+.32*Math.sin(phase*2)*Math.exp(-age*65))+(soft?.13:.23)*Math.sin(phase*2)*Math.exp(-u*2)+(soft?.035:.09)*Math.sin(phase*3.01)*Math.exp(-u*5));
  }
  seed=(seed*16807)%2147483647;const noise=seed/2147483647*2-1;low+=.28*(noise-low);
  sample+=(noise-low)*Math.sin(Math.PI*Math.min(1,t/.032))*Math.exp(-t/.009)*(soft?.025:.045);
  data[i]=sample;
 }
 // Short, non-feedback early reflection; normalise after summing all layers.
 const delay=Math.round(rate*.017);for(let i=data.length-1;i>=delay;i--)data[i]+=data[i-delay]*.1;
 let peak=0;for(let i=0;i<data.length;i++){data[i]*=Math.min(1,(data.length-1-i)/(rate*.015));peak=Math.max(peak,Math.abs(data[i]));}
 const target=kind==='click'?.62:.76;for(let i=0;i<data.length;i++)data[i]*=target/Math.max(peak,.001);
 return data;
}
