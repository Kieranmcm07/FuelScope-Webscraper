export type Fuel = 'E10' | 'E5' | 'B7_STANDARD';
export const fuelName: Record<Fuel, string> = { E10: 'Unleaded', E5: 'Super unleaded', B7_STANDARD: 'Diesel' };
export type Location = { name: string; latitude: number; longitude: number; source?: 'search' | 'device' | 'demo'; accuracy?: number };
export type Price = { fuel: Fuel; price: number; updated_at: string; effective_at?: string | null; retrieved_at?: string | null };
export type Station = Price & {
  id: string; name: string; brand: string; address: string; postcode: string; city: string;
  latitude: number; longitude: number; distance: number; amenities: string[]; prices: Price[];
  opening_times: { usual_days?: Record<string, { open: string; close: string; is_24_hours: boolean }> };
};
export type Status = { mode: 'demo' | 'live'; last_success: string | null; next_refresh: string | null;
  refreshing: boolean; error: string | null; stale: boolean; refresh_seconds: number; tile_url: string;
  warning?: string | null; configuration_notice?: string | null; last_attempt?: string | null; collector_active?: boolean };
export type Results = { stations: Station[]; count: number; cheapest: Station | null; average: number | null; status: Status;
  scope: { in_area: number; excluded_closed: number; excluded_without_price: number; older_price_count: number } };
export const discrepancyUrl = 'https://www.fuel-finder.service.gov.uk/motorist/price-report';
export const licenceUrl = 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/';
export async function api<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api' + path, { signal });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(typeof error.detail === 'string' ? error.detail : 'Unable to load data. Check that the FuelScope server is running.');
  }
  return response.json();
}
export const money = (n: number) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(n);
// Do not round official prices to one decimal; derived averages may be rounded separately.
export const formatPrice = (n: number) => Number.isInteger(n) ? n.toFixed(1) : String(n);
export const dateTime = (s: string | null) => s ? new Date(s).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }) : 'Not yet available';
export const stalePrice = (s: string) => Date.now() - new Date(s).getTime() > 86400000;
