import type { MapStyle } from './mapStyles';
export const appearanceOptions = { system:'System default', light:'Classic Light', dark:'Graphite', amoled:'AMOLED Black', forest:'British Racing Green', arctic:'Arctic', sunset:'Ember', aurora:'Aurora' } as const;
export const themeAliases:Record<string,string>={purple:'aurora',graphite:'dark',midnight:'dark',emerald:'forest','racing-green':'forest',ember:'sunset'};
export type Appearance = keyof typeof appearanceOptions;
export type UserSettings = { appearance:Appearance; mapStyle:MapStyle; sound:boolean; interactionSounds:boolean; notificationSounds:boolean; startupSound:boolean; volume:number; litres:number };
export const defaults:UserSettings = {appearance:'system',mapStyle:'auto',sound:false,interactionSounds:true,notificationSounds:true,startupSound:false,volume:.25,litres:50};
type Store = Pick<Storage,'getItem'|'setItem'>;
export function readSettings(store?:Store):UserSettings {
  try {
    const target=store??localStorage, raw=JSON.parse(target.getItem('fuelscope-settings')||'null');
    if (!raw || typeof raw!=='object') {
      const old=target.getItem('fuelscope-color-mode');
      return {...defaults,appearance:old==='dark'||old==='light'?old:'system'};
    }
    const appearance=themeAliases[raw.appearance]??raw.appearance;
    return {appearance:Object.hasOwn(appearanceOptions,appearance)?appearance as Appearance:'system',mapStyle:['auto','street','light','dark','amoled'].includes(raw.mapStyle)?raw.mapStyle:'auto',sound:raw.sound===true,interactionSounds:raw.interactionSounds!==false,notificationSounds:raw.notificationSounds!==false,startupSound:raw.startupSound===true,volume:Number.isFinite(raw.volume)?Math.max(0,Math.min(1,raw.volume)):.25,litres:Number.isFinite(raw.litres)&&raw.litres>=1&&raw.litres<=200?raw.litres:50};
  } catch {return {...defaults};}
}
export function saveSettings(settings:UserSettings,store?:Store) {
  try {(store??localStorage).setItem('fuelscope-settings',JSON.stringify(settings));return true;} catch {return false;}
}
export function effectiveAppearance(appearance:Appearance,systemDark:boolean) {return appearance==='system'?(systemDark?'dark':'light'):appearance;}
