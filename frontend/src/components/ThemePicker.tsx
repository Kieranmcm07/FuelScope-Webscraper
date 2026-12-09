import Disclosure from './Disclosure';
import { Check, Palette } from 'lucide-react';
import { themes, type ThemeName } from '../preferences';

export default function ThemePicker({ theme, onChange }: { theme: ThemeName; onChange: (theme: ThemeName) => void }) {
  return <Disclosure className="theme-picker" title={<><Palette size={17}/><span>Theme</span><i style={{background: themes[theme].color}}/></>}>
    <div className="theme-popover"><strong>Make it your FuelScope</strong><p>Choose your dashboard accent.</p>
      <div className="theme-options" role="group" aria-label="Theme colours">{(Object.keys(themes) as ThemeName[]).map(key =>
        <button key={key} type="button" aria-pressed={theme === key} onClick={()=>onChange(key)}><span style={{background:themes[key].color}}>{key===theme && <Check size={17}/>}</span>{themes[key].name}</button>)}</div>
      <small>Saved in this browser. Prices and rankings stay the same.</small>
    </div></Disclosure>;
}
