import {readSettings} from './settings.ts';

let lastPulse=-Infinity;
/** Call only from meaningful user actions, never from effects or polling. */
export function haptic() {
  try {
    if(!readSettings().haptics||typeof navigator==='undefined'||typeof navigator.vibrate!=='function'||navigator.userActivation?.isActive===false)return;
    const now=Date.now();if(now-lastPulse<250)return;lastPulse=now;
    navigator.vibrate(10);
  }catch{/* Unsupported and restricted browsers remain silent. */}
}
