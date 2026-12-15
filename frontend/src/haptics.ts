import {android} from './platform.ts';
import {readSettings} from './settings.ts';

let lastPulse=-Infinity;
export function supportsHaptics(device=typeof navigator==='undefined'?undefined:navigator) {
  return !!android || !!device && typeof device.vibrate==='function' && device.maxTouchPoints>0;
}
/** Call only from meaningful user actions, never from effects or polling. */
export function haptic() {
  try {
    if(!readSettings().haptics||!supportsHaptics()||navigator.userActivation?.isActive===false)return;
    const now=Date.now();if(now-lastPulse<250)return;lastPulse=now;
    const fallback=()=>{try{navigator.vibrate?.(10);}catch{/* Restricted WebView. */}};
    if(android)void android.pulse().catch(fallback);
    else fallback();
  }catch{/* Unsupported and restricted browsers remain silent. */}
}
