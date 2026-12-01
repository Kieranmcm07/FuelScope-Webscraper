import {useState} from 'react';
import { Volume2 } from 'lucide-react';
import { appearanceOptions, type Appearance, type UserSettings } from '../settings';
import { configureSound, playSound, unlockSound, type Sound } from '../sounds';
import type { MapStyle } from '../mapStyles';

export default function SettingsPanel({settings,onChange}:{settings:UserSettings;onChange:(s:UserSettings)=>void}) {
  const [preview,setPreview]=useState<Sound>('click');
  return <div className="settings-panel">
    <fieldset><legend>Appearance</legend><div className="appearance-options">{Object.entries(appearanceOptions).map(([key,label])=><label key={key} className={settings.appearance===key?'chosen':''}><input type="radio" name="appearance" value={key} checked={settings.appearance===key} onChange={()=>onChange({...settings,appearance:key as Appearance})}/><span className={`theme-preview swatch-${key}`} aria-hidden="true"><i/><b/><em/></span>{label}</label>)}</div></fieldset>
    <fieldset><legend>Map style</legend><p>Choose independently of the website theme.</p><select aria-label="Map style" value={settings.mapStyle} onChange={e=>onChange({...settings,mapStyle:e.target.value as MapStyle})}><option value="auto">Follow website theme</option><option value="light">Clean light streets</option><option value="dark">Modern dark streets</option><option value="amoled">High contrast / AMOLED</option><option value="street">Standard OpenStreetMap</option></select><p className="small">OpenFreeMap needs no key or billing account. Standard streets are used if vector rendering fails.</p></fieldset>
    <fieldset><legend>Sound effects</legend><label className="toggle-setting"><span>Play interface sounds<small>Off by default. No routine sync or map movement sounds.</small></span><input type="checkbox" checked={settings.sound} onChange={e=>{const next={...settings,sound:e.target.checked};configureSound(next.sound,next.volume);unlockSound();onChange(next);}}/></label><label className="volume-setting">Volume <input aria-label="Sound volume" type="range" min="0" max="100" value={Math.round(settings.volume*100)} onChange={e=>onChange({...settings,volume:Number(e.target.value)/100})}/><span>{Math.round(settings.volume*100)}%</span></label><select aria-label="Sound to preview" value={preview} onChange={e=>setPreview(e.target.value as Sound)}>{(['click','pop','confirmation','save','notification','error','open','close','search','location','drop'] as Sound[]).map(s=><option key={s}>{s}</option>)}</select><button className="secondary" disabled={!settings.sound} onClick={()=>{unlockSound();playSound(preview);}}><Volume2 size={16}/>Preview sound</button></fieldset>
    <fieldset><legend>Fill-up estimates</legend><label className="fill-setting">Default fill amount <input type="number" min="1" max="200" value={settings.litres} onChange={e=>{const n=Number(e.target.value);if(n>=1&&n<=200)onChange({...settings,litres:n});}}/> litres</label><p>Used for Cheapest Nearby estimates. Travel costs are excluded.</p></fieldset>
    <p className="small">Preferences stay in this browser. Your operating system’s reduced-motion setting is respected.</p>
  </div>;
}
