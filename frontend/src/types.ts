import { resolveApiBase } from './apiConfig.ts';
export type Fuel = 'E10' | 'E5' | 'B7_STANDARD';
export const fuelName: Record<Fuel, string> = { E10: 'Unleaded', E5: 'Super unleaded', B7_STANDARD: 'Diesel' };
export type Location = { name: string; latitude: number; longitude: number; source?: 'search' | 'device' | 'demo'; accuracy?: number };
export const priceWarning = "Unusual reported price. It may be inaccurate. Confirm at the forecourt.";
export type Price = { price_warning?: boolean; fuel: Fuel; price: number; updated_at: string; effective_at?: string | null; retrieved_at?: string | null };
export type Station = Price & {
  id: string; name: string; brand: string; address: string; postcode: string; city: string;
  latitude: number; longitude: number; distance: number | null; amenities: string[]; prices: Price[];
  opening_times: { usual_days?: Record<string, { open: string; close: string; is_24_hours: boolean }> };
};
export type Status = { mode: 'demo' | 'live'; last_success: string | null; next_refresh: string | null;
  collection_state?: string; snapshot_age_seconds?: number | null; refreshing: boolean; error: string | null; stale: boolean; refresh_seconds: number; tile_url: string;
  warning?: string | null; configuration_notice?: string | null; last_attempt?: string | null; collector_active?: boolean };
export type MapCluster = {price_warning?:boolean;id:string;count:number;latitude:number;longitude:number;price:number;bounds:[[number,number],[number,number]];station:Station|null;members:Station[]};
export type Viewport = {south:number;west:number;north:number;east:number;zoom:number};
export type Results = { stations: Station[]; count: number; cheapest: Station | null; average: number | null; status: Status; clusters?:MapCluster[];listing_limited?:boolean;comparison?:'viewport';
  scope: { in_area: number; excluded_closed: number; excluded_without_price: number; older_price_count: number } };
export const discrepancyUrl = 'https://www.fuel-finder.service.gov.uk/motorist/price-report';
export const licenceUrl = 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/';
export async function api<T>(path: string, signal?: AbortSignal, body?: unknown): Promise<T> {
  const controller=new AbortController();
  const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});
  if(signal?.aborted)controller.abort();
  const timeout=setTimeout(()=>controller.abort(),20000);
  try {
    const response = await fetch(resolveApiBase(import.meta.env?.VITE_API_BASE_URL) + path, { signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error', ...(body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}) });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(typeof error.detail === 'string' ? error.detail : response.status===422?'Please check the details you entered.':'Unable to load data. Check that the FuelScope server is running.');
    }
    if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('The backend returned an unexpected response. Check the public API URL.');
    return await response.json();
  } catch(error) {
    if(controller.signal.aborted&&!signal?.aborted)throw new Error('The request timed out. Please try again.');
    if(error instanceof TypeError)throw new Error('Unable to reach FuelScope. Check your connection and try again.');
    throw error;
  } finally {
    clearTimeout(timeout);signal?.removeEventListener('abort',abort);
  }
}
const currencyFormat=new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'});
const ukDateFormat=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/London'});
export const money=(n:number)=>currencyFormat.format(n);
// Do not round official prices to one decimal; derived averages may be rounded separately.
export const formatPrice = (n: number) => Number.isInteger(n) ? n.toFixed(1) : String(n);
export const dateTime=(s:string|null)=>s&&Number.isFinite(Date.parse(s))?ukDateFormat.format(new Date(s)):'Not yet available';
export const stalePrice = (s: string) => Date.now() - new Date(s).getTime() > 86400000;
