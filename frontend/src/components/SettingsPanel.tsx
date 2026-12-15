import Disclosure from './Disclosure';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import PersonalDataPanel from './PersonalDataPanel';
import { Volume2 } from 'lucide-react';
import { appearanceOptions, type Appearance, type UserSettings } from '../settings';
import { configureSound, unlockSound, playSound, previewSound, soundGroups } from '../sounds';
import FeedbackDetails,{VibrationTest} from './FeedbackDetails';
import {pulseLengths,type PulsePreset} from '../settings';
import {supportsHaptics} from '../haptics';
import {useSettingsScroll} from '../useSettingsScroll';
import type { MapStyle } from '../mapStyles';

export default function SettingsPanel({settings,onChange}:{settings:UserSettings;onChange:(s:UserSettings)=>void}) {
  const root=useRef<HTMLDivElement>(null);
  const [deviceReduced,setDeviceReduced]=useState(()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{const media=matchMedia('(prefers-reduced-motion: reduce)'),update=()=>setDeviceReduced(media.matches);media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
  const touch=supportsHaptics(),{active,navigate}=useSettingsScroll(root,touch);
  const sections=[['appearance','Appearance'],['map','Map'],['audio','Sounds'],...(touch?[['haptics','Touch']]:[]),['fill','Estimates'],['personal','Personal data']];
  const [audio,setAudio]=useState(()=>({sound:settings.sound,interactionSounds:settings.interactionSounds,notificationSounds:settings.notificationSounds,startupSound:settings.startupSound,volume:settings.volume}));
  const dirty=Object.entries(audio).some(([key,value])=>settings[key as keyof typeof audio]!==value);
  return <div ref={root} className="settings-panel"><nav className="settings-jumps" aria-label="Settings sections">{sections.map(([id,label])=><button key={id} type="button" aria-controls={`settings-${id}`} aria-current={active===id?'location':undefined} onClick={()=>navigate(id)}>{label}</button>)}</nav>
    <fieldset id="settings-appearance"><legend>Appearance</legend><div className="appearance-options">{Object.entries(appearanceOptions).map(([key,label])=><label key={key} className={settings.appearance===key?'chosen':''}><input type="radio" name="appearance" value={key} checked={settings.appearance===key} onChange={()=>onChange({...settings,appearance:key as Appearance})}/><span className={`theme-preview swatch-${key}`} aria-hidden="true"><svg viewBox="0 0 84 44" width="84" height="44"><rect className="preview-nav" x="5" y="5" width="74" height="5" rx="2"/><rect className="preview-card" x="5" y="14" width="29" height="25" rx="3"/><path className="preview-road" d="M39 39L53 14M53 39L72 14"/><rect className="preview-marker" x="48" y="21" width="24" height="10" rx="5"/><path className="preview-price" d="M9 20H26M9 25H21M9 30H24"/></svg></span>{label}</label>)}</div><label className="toggle-setting"><span>Interface animations<small>Tap feedback and transitions. Your device’s reduced-motion preference always takes priority.</small></span><input type="checkbox" checked={settings.animations} onChange={e=>onChange({...settings,animations:e.target.checked})}/></label>{deviceReduced&&<p className="small" role="status">Your device has reduced motion enabled. Decorative animations stay off, even with this switch on.</p>}</fieldset>
    <fieldset id="settings-map"><legend>Map style</legend><p>Choose independently of the website theme.</p><select aria-label="Map style" value={settings.mapStyle} onChange={e=>onChange({...settings,mapStyle:e.target.value as MapStyle})}><option value="auto">Follow website theme</option><option value="light">Clean light streets</option><option value="dark">Modern dark streets</option><option value="amoled">High contrast / AMOLED</option><option value="street">Standard OpenStreetMap</option></select><p className="small">OpenFreeMap needs no key or billing account. Standard streets are used if vector rendering fails.</p></fieldset>
    <fieldset id="settings-audio"><legend>Sound effects</legend><p>Turn on Enable sounds and choose Apply sounds below. Check your media volume. Everyday feedback is softer than alerts.</p>
    <label className="toggle-setting"><span>Enable sounds<small>Master mute for all automatic interface feedback.</small></span><input type="checkbox" checked={audio.sound} onChange={e=>setAudio({...audio,sound:e.target.checked})}/></label>
    <label className="toggle-setting"><span>Interaction sounds<small>Buttons, navigation, station selection and confirmations.</small></span><input type="checkbox" checked={audio.interactionSounds} onChange={e=>setAudio({...audio,interactionSounds:e.target.checked})}/></label>
    <label className="toggle-setting"><span>Notification sounds<small>Genuine price alerts, collection recovery and app updates.</small></span><input type="checkbox" checked={audio.notificationSounds} onChange={e=>setAudio({...audio,notificationSounds:e.target.checked})}/></label>
    <label className="volume-setting">Volume <input aria-label="Sound volume" style={{'--range-progress':`${Math.round(audio.volume*100)}%`} as CSSProperties} type="range" min="0" max="100" value={Math.round(audio.volume*100)} onChange={e=>setAudio({...audio,volume:Number(e.target.value)/100})}/><span className="volume-percentage" key={Math.round(audio.volume*100)}>{Math.round(audio.volume*100)}%</span></label>
    <label className="toggle-setting"><span>Welcome signature<small>Once per visit after interaction. Off by default.</small></span><input type="checkbox" checked={audio.startupSound} onChange={e=>setAudio({...audio,startupSound:e.target.checked})}/></label>
    <div className="audio-actions"><button className="secondary" data-sound="none" data-feedback-test="" onClick={()=>previewSound('save',audio.volume)} disabled={audio.volume===0}><Volume2 size={17}/>Preview sound</button><button className="primary" data-sound="none" data-feedback-test="" disabled={!dirty} onClick={()=>{configureSound(audio.sound,audio.volume,audio.startupSound,audio.interactionSounds,audio.notificationSounds);onChange({...settings,...audio});if(audio.sound&&audio.interactionSounds){unlockSound(false);playSound('confirmation');}}}>Apply sounds</button></div>
    <p className="small" role="status">{dirty?'Sound changes not yet applied.':'Sound preferences saved.'} Preview plays only when you press it, even with sounds muted.</p>
    <Disclosure className="sound-auditions" title={<>Preview every sound</>}><div className="sound-library">{soundGroups.map(group=><section key={group.name}><h3>{group.name}</h3><div className="sound-preview-grid">{group.sounds.map(([id,name,description])=><button key={id} className="sound-preview" disabled={audio.volume===0} data-sound="none" data-feedback-test="" onClick={()=>previewSound(id,audio.volume)}><Volume2 size={17}/><span><strong>{name}</strong><small>{description}</small></span></button>)}</div></section>)}</div></Disclosure>
    <FeedbackDetails settings={settings} volume={audio.volume}/></fieldset>
    {touch&&<fieldset id="settings-haptics"><legend>Touch feedback</legend>
      <label className="toggle-setting"><span>Enable vibration<small>Off by default. Changes here save immediately.</small></span><input type="checkbox" checked={settings.haptics} onChange={e=>onChange({...settings,haptics:e.target.checked})}/></label>
      <label className="personal-label">Vibration duration
        <select value={settings.hapticPreset} onChange={e=>onChange({...settings,hapticPreset:e.target.value as PulsePreset})}>
          {Object.entries(pulseLengths).map(([key,ms])=><option key={key} value={key}>{key.charAt(0).toUpperCase()+key.slice(1)} · {ms} ms</option>)}
        </select>
      </label>
      <small>Presets change pulse length. Your device controls the strength and may block vibration.</small>
      <label className="toggle-setting"><span>Interactions<small>Panels, navigation, fuel and station selection.</small></span><input type="checkbox" disabled={!settings.haptics} checked={settings.hapticInteractions} onChange={e=>onChange({...settings,hapticInteractions:e.target.checked})}/></label>
      <label className="toggle-setting"><span>Confirmations and warnings<small>Saving favourites, vehicles and refuels, or correcting an entry.</small></span><input type="checkbox" disabled={!settings.haptics} checked={settings.hapticConfirmations} onChange={e=>onChange({...settings,hapticConfirmations:e.target.checked})}/></label>
      <VibrationTest settings={settings}/>
    </fieldset>}
    <fieldset id="settings-fill"><legend>Fill-up estimates</legend><label className="fill-setting">Default fill amount <input type="number" min="1" max="200" value={settings.litres} onChange={e=>{const n=Number(e.target.value);if(n>=1&&n<=200)onChange({...settings,litres:n});}}/> litres</label><p>Used for Cheapest Nearby estimates. Travel costs are excluded.</p></fieldset>
    <fieldset id="settings-personal"><legend>Personal data</legend><PersonalDataPanel/></fieldset>
    <p className="small">Preferences stay on this device. Your operating system’s reduced-motion setting is respected.</p>
  </div>;
}
