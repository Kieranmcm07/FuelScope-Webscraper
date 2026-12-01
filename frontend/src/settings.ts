import type { BoardColor } from './components/UKPriceBoard';
import type { MapStyle } from './mapStyles';
export const appearanceOptions = { system:'System default', light:'Clean Light', dark:'Midnight Navy', amoled:'AMOLED Black', forest:'Emerald Forest', arctic:'Arctic Blue', sunset:'Sunset', purple:'Royal Purple' } as const;
export type Appearance = keyof typeof appearanceOptions;
export type UserSettings = { appearance:Appearance; mapStyle:MapStyle; sound:boolean; volume:number; litres:number;boardColor:BoardColor };
export const defaults:UserSettings = {appearance:'system',mapStyle:'auto',sound:false,volume:.25,litres:50,boardColor:'theme'};
type Store = Pick<Storage,'getItem'|'setItem'>;
export function readSettings(store?:Store):UserSettings {
  try {
    const target=store??localStorage, raw=JSON.parse(target.getItem('fuelscope-settings')||'null');
    if (!raw || typeof raw!=='object') {
      const old=target.getItem('fuelscope-color-mode');
      return {...defaults,appearance:old==='dark'||old==='light'?old:'system'};
    }
    return {boardColor:['theme','amber','green','ice'].includes(raw.boardColor)?raw.boardColor:'theme',appearance:Object.hasOwn(appearanceOptions,raw.appearance)?raw.appearance:'system',mapStyle:['auto','street','light','dark','amoled'].includes(raw.mapStyle)?raw.mapStyle:'auto',sound:raw.sound===true,volume:Number.isFinite(raw.volume)?Math.max(0,Math.min(1,raw.volume)):.25,litres:Number.isFinite(raw.litres)&&raw.litres>=1&&raw.litres<=200?raw.litres:50};
  } catch {return {...defaults};}
}
export function saveSettings(settings:UserSettings,store?:Store) {
  try {(store??localStorage).setItem('fuelscope-settings',JSON.stringify(settings));return true;} catch {return false;}
}
export function effectiveAppearance(appearance:Appearance,systemDark:boolean) {return appearance==='system'?(systemDark?'dark':'light'):appearance;}
