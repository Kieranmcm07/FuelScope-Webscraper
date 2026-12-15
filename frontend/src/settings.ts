import type { MapStyle } from './mapStyles';
export const appearanceOptions = { system:'System default', light:'Pearl', dark:'Midnight', amoled:'AMOLED Black', forest:'British Racing', arctic:'Arctic', sunset:'Ember', aurora:'Aurora', velocity:'Velocity' } as const;
export const themeAliases:Record<string,string>={purple:'aurora',graphite:'dark',midnight:'dark',emerald:'forest','racing-green':'forest',ember:'sunset',pearl:'light','british-racing':'forest'};
export type Appearance = keyof typeof appearanceOptions;
export const pulseLengths={subtle:18,medium:32,stronger:48} as const;
export type PulsePreset=keyof typeof pulseLengths;
export type UserSettings = { appearance:Appearance; mapStyle:MapStyle; sound:boolean; interactionSounds:boolean; notificationSounds:boolean; startupSound:boolean; haptics:boolean; hapticPreset:PulsePreset; hapticInteractions:boolean; hapticConfirmations:boolean; animations:boolean; volume:number; litres:number };
export const defaults:UserSettings = {appearance:'system',mapStyle:'auto',sound:false,interactionSounds:true,notificationSounds:true,startupSound:false,haptics:false,hapticPreset:'medium',hapticInteractions:true,hapticConfirmations:true,animations:true,volume:.15,litres:50};
export function initialSoundVolume(mobile=typeof matchMedia==='function'&&matchMedia('(pointer: coarse) and (max-width: 1023px)').matches){return mobile?.30:.15;}

type Store = Pick<Storage,'getItem'|'setItem'>;
export function readSettings(store?:Store):UserSettings {
  const initial={...defaults,volume:initialSoundVolume()};
  try {
    const target=store??localStorage, raw=JSON.parse(target.getItem('fuelscope-settings')||'null');
    if (!raw || typeof raw!=='object') {
      const old=target.getItem('fuelscope-color-mode');
      return {...initial,appearance:old==='dark'||old==='light'?old:'system'};
    }
    const appearance=themeAliases[raw.appearance]??raw.appearance;
    return {appearance:Object.hasOwn(appearanceOptions,appearance)?appearance as Appearance:'system',mapStyle:['auto','street','light','dark','amoled'].includes(raw.mapStyle)?raw.mapStyle:'auto',sound:raw.sound===true,interactionSounds:raw.interactionSounds!==false,notificationSounds:raw.notificationSounds!==false,startupSound:raw.startupSound===true,haptics:raw.haptics===true,
      hapticPreset:Object.hasOwn(pulseLengths,raw.hapticPreset)?raw.hapticPreset:'medium',hapticInteractions:raw.hapticInteractions!==false,hapticConfirmations:raw.hapticConfirmations!==false,
      animations:raw.animations!==false,volume:Number.isFinite(raw.volume)?Math.max(0,Math.min(1,raw.volume)):initial.volume,litres:Number.isFinite(raw.litres)&&raw.litres>=1&&raw.litres<=200?raw.litres:50};
  } catch {return initial;}
}
export function saveSettings(settings:UserSettings,store?:Store) {
  try {(store??localStorage).setItem('fuelscope-settings',JSON.stringify(settings));return true;} catch {return false;}
}
export function effectiveAppearance(appearance:Appearance,systemDark:boolean) {return appearance==='system'?(systemDark?'dark':'light'):appearance;}
