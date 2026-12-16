import {useEffect,useState,useSyncExternalStore} from 'react';
import {audioSnapshot,previewSound,subscribeAudio} from '../sounds';
import {haptic,hapticSnapshot,subscribeHaptic,supportsHaptics} from '../haptics';
import {subscribeLocation,locationReport} from '../locationReading';
import {android} from '../platform';
import type {UserSettings} from '../settings';
import Disclosure from './Disclosure';

function usePulse(){
  return useSyncExternalStore(subscribeHaptic,hapticSnapshot,hapticSnapshot);
}

export function VibrationTest({settings}:{settings:UserSettings}){
  const pulse=usePulse();
  return <div className="feedback-test">
    <button type="button" className="secondary" data-sound="none" data-feedback-test=""
      onClick={()=>haptic('test',settings.hapticPreset)}>Test vibration</button>
    <small role="status">{pulse.last.startsWith('test')?pulse.status: 'A single test works even when automatic vibration is off.'}</small>
  </div>;
}

function LocalReport({settings,volume}:{settings:UserSettings;volume:number}){
  const gps=useSyncExternalStore(subscribeLocation,locationReport,locationReport);
  const audio=useSyncExternalStore(subscribeAudio,audioSnapshot,audioSnapshot);
  const pulse=usePulse();
  const [media,setMedia]=useState('Check device media volume');
  const [message,setMessage]=useState('');
  const standalone=window.matchMedia?.('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone;
  useEffect(()=>{
    let current=true;
    if(android)void android.mediaStatus().then(info=>{
      if(current&&info.level!==undefined&&info.max!==undefined)setMedia(info.level+' / '+info.max+(info.muted?' · muted':''));
    }).catch(()=>{ /* Device volume is optional and never persisted. */ });
    return ()=>{current=false;};
  },[audio.lastResult]);
  const on=(value:boolean)=>value?'On':'Off';
  // Fixed fields only. Never include raw plugin errors, browser metadata, URLs or user data.
  const paint=performance.getEntriesByName('first-contentful-paint')[0];
  const fields={
    Platform:android?'Android APK':standalone?'Installed PWA':'Browser',
    'Network signal':navigator.onLine?'Online (reachability unverified)':'Offline',
    'Location access at last check':gps.access,
    'Last location attempt':gps.result,
    'Horizontal accuracy':gps.metres===null?'Unavailable':'±'+gps.metres+' m',
    'Location request time':gps.elapsedMs===null?'Unavailable':gps.elapsedMs+' ms',
    'Startup to first content':paint?Math.round(paint.startTime)+' ms':'Unavailable',
    'Web Audio':audio.state,
    'Audio gesture':audio.activated?'Received':'Waiting',
    'Saved sound':on(settings.sound)+' · '+Math.round(settings.volume*100)+'%',
    'Interactions / alerts':on(settings.interactionSounds)+' / '+on(settings.notificationSounds),
    'Test volume':Math.round(volume*100)+'%',
    'Media volume':media,
    'Last cue':audio.lastCue,
    'Cue result':audio.lastResult,
    'Engine status':audio.status,
    'Resume attempts / recoveries':audio.attempts+' / '+audio.recoveries,
    'Audio failures':audio.failures+' · '+audio.lastFailure,
    'Haptic method':android?'Native Android':supportsHaptics()?'Browser vibration':'Unavailable',
    'Haptics':on(settings.haptics)+' · '+settings.hapticPreset,
    'Last vibration':pulse.last,
    'Request result':pulse.status,
    'Native vibration errors':pulse.nativeErrors
  };
  async function copy(){
    try{
      await navigator.clipboard.writeText(Object.entries(fields).map(([key,value])=>key+': '+value).join('\n'));
      setMessage('Copied locally. Nothing was uploaded.');
    }catch{setMessage('Clipboard unavailable. Select and copy the details above.');}
  }
  return <div className="motion-diagnostics feedback-details">
    <p>Local session only. A scheduled sound or accepted vibration does not confirm you heard or felt it. Check media volume, Bluetooth output, touch vibration and Do Not Disturb.</p>
    <dl>{Object.entries(fields).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
    <div className="diagnostic-actions" data-sound="none" data-feedback-test="">
      <button type="button" className="secondary" disabled={volume===0} onClick={()=>previewSound('save',volume)}>Test sound</button>
      {supportsHaptics()&&<VibrationTest settings={settings}/>}
      <button type="button" className="secondary" onClick={copy}>Copy local diagnostics</button>
    </div>
    <small role="status">{message}</small>
  </div>;
}

export default function FeedbackDetails({settings,volume}:{settings:UserSettings;volume:number}){
  const [open,setOpen]=useState(false);
  return <Disclosure title="Advanced · Feedback diagnostics" open={open} onOpenChange={setOpen}>
    {open&&<LocalReport settings={settings} volume={volume}/>}
  </Disclosure>;
}
