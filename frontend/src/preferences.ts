import type { Location } from './types';

export const themes = {
  emerald: { name: 'Emerald', color: '#44dda1' },
  ocean: { name: 'Ocean', color: '#63c8ff' },
  violet: { name: 'Violet', color: '#b5a0ff' },
  rose: { name: 'Rose', color: '#ff91b0' },
  amber: { name: 'Amber', color: '#f3c66d' },
  ice: { name: 'Ice', color: '#71e4df' },
} as const;
export type ThemeName = keyof typeof themes;
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export type ColorMode = 'light' | 'dark';
export function readColorMode(storage?: Store): ColorMode {
  try {
    const value = (storage ?? localStorage).getItem('fuelscope-color-mode');
    if (value === 'light' || value === 'dark') return value;
  } catch { /* Storage can be disabled. */ }
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
export function saveColorMode(mode: ColorMode, storage?: Store) {
  try { (storage ?? localStorage).setItem('fuelscope-color-mode', mode); } catch { /* Session preference still works. */ }
}

export function readTheme(storage?: Store): ThemeName {
  try { const value = (storage ?? localStorage).getItem('fuelscope-theme'); return value && Object.hasOwn(themes, value) ? value as ThemeName : 'emerald'; }
  catch { return 'emerald'; }
}
export function readArea(storage?: Store): Location | null {
  try {
    const area = JSON.parse((storage ?? localStorage).getItem('fuelscope-area') || 'null');
    return area && area.source === 'search' && typeof area.name === 'string' && area.name.length <= 250 &&
      Number.isFinite(area.latitude) && area.latitude >= 49 && area.latitude <= 61 &&
      Number.isFinite(area.longitude) && area.longitude >= -9 && area.longitude <= 3 ? area : null;
  } catch { return null; }
}
export function rememberArea(area: Location | null, storage?: Store) {
  try {
    const target = storage ?? localStorage;
    // Exact device coordinates are session-only, never saved automatically.
    if (area?.source === 'search') target.setItem('fuelscope-area', JSON.stringify(area));
    else target.removeItem('fuelscope-area');
    return true;
  } catch { return false; }
}
export function saveTheme(theme: ThemeName) {
  try { localStorage.setItem('fuelscope-theme', theme); } catch { /* Session theme still works. */ }
}
export function deviceArea(latitude: number, longitude: number, accuracy: number): Location | null {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < 49 || latitude > 61 || longitude < -9 || longitude > 3) return null;
  return { name: 'Device location', latitude, longitude, source: 'device', accuracy: Math.max(0, accuracy) };
}
