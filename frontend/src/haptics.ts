import {android} from './platform.ts';
import {pulseLengths,readSettings,type PulsePreset} from './settings.ts';

type Kind='interaction'|'confirmation'|'warning'|'test';
let lastPulse=-Infinity,sequence=0,foreground=true;
let snapshot={last:'None',status:'No request yet',nativeErrors:0};
const subscribers=new Set<()=>void>();
export const hapticSnapshot=()=>snapshot;
export function subscribeHaptic(listener:()=>void){subscribers.add(listener);return ()=>{subscribers.delete(listener);};}
function report(status:string,changes:Partial<typeof snapshot>={}){
  snapshot={...snapshot,status,...changes};
  for(const notify of subscribers)notify();
}
export function supportsHaptics(device=typeof navigator==='undefined'?undefined:navigator){
  return !!android || !!device&&typeof device.vibrate==='function'&&device.maxTouchPoints>0;
}
export function setHapticForeground(active:boolean){
  foreground=active;
  if(!active){sequence++;lastPulse=-Infinity;}
}
function hidden(){return !foreground||typeof document!=='undefined'&&document.hidden;}

function browserPulse(duration:number,fallback=false){
  const reason=fallback?'Native call failed. ':'';
  if(typeof navigator==='undefined'||!navigator.vibrate){report(reason+'Browser vibration unavailable');return;}
  if(navigator.userActivation?.hasBeenActive===false){report(reason+'Browser needs a user gesture');return;}
  try{
    const accepted=navigator.vibrate(duration);
    report(reason+(accepted?'Browser accepted request':'Browser rejected request'));
  }catch{report(reason+'Browser call failed');}
}

/** Only called from completed actions. Explicit tests never enable automatic feedback. */
export function haptic(kind:Kind='confirmation',preset?:PulsePreset){
  const settings=readSettings();
  if(kind!=='test'&&(!settings.haptics||!(kind==='interaction'?settings.hapticInteractions:settings.hapticConfirmations)))return;
  if(hidden())return;
  const now=Date.now();
  if(now-lastPulse<180)return;
  lastPulse=now;
  const duration=pulseLengths[preset??settings.hapticPreset];
  const id=++sequence;
  report('Requested',{last:kind+' · '+duration+' ms'});
  if(!supportsHaptics()){report('Vibration unavailable');return;}
  if(!android){browserPulse(duration);return;}
  const failed=()=>{
    if(id!==sequence||hidden())return;
    report('Native call failed',{nativeErrors:snapshot.nativeErrors+1});
    // Never replay a delayed failure on another action or after an app switch.
    if(Date.now()-now<180)browserPulse(duration,true);
  };
  try{
    void android.pulse(duration).then(result=>{
      if(id!==sequence||hidden())return;
      const resultText={requested:'Android touch request sent',capacitor:'Capacitor request completed',inactive:'App inactive',disabled:'Device touch feedback disabled',unavailable:'No vibration motor reported'};
      report(resultText[result]??'Native request completed');
    },failed);
  }catch{failed();}
}

const handled=new WeakSet<Event>();
export function controlHaptic(control:Element,event:Event,phase:'click'|'change'){
  if(!event.isTrusted||handled.has(event)||control.matches(':disabled,[aria-disabled="true"]')||
    control.closest('[inert],[data-feedback-test]'))return;
  const select=control.matches('select');
  if(select!==(phase==='change')||control.matches('input,option'))return;
  const action=control.getAttribute('data-haptic')??control.getAttribute('data-sound');
  if(action==='none'&&!control.closest('.overlay-heading'))return;
  if(control.closest('nav')&&(control.hasAttribute('aria-current')||control.classList.contains('active')))return;
  if(action==='fuel'&&control.getAttribute('aria-pressed')==='true')return;
  const meaningful=control.closest('nav,.more-menu,.overlay-heading')||control.matches('button[aria-expanded],summary')||
    ['station','fuel','navigation','open','close','confirmation','warning'].includes(action??'');
  if(!meaningful)return;
  handled.add(event);
  haptic(action==='confirmation'||action==='warning'?action:'interaction');
}
