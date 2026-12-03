import type { Station } from './types';

export function cheapestEligible(stations: Station[]) {
  const eligible = stations.filter(s => Number.isFinite(s.price) && s.price > 0);
  if (!eligible.length) return null;
  const price = Math.min(...eligible.map(s => s.price));
  // The API already filters fuel, area and closed sites. Ties use distance, then stable station ID.
  const tied = eligible.filter(s => s.price === price).sort((a,b) => (a.distance??Infinity) - (b.distance??Infinity) || a.id.localeCompare(b.id));
  return { station: tied[0], tied, average: eligible.reduce((total,s) => total+s.price,0)/eligible.length };
}
export function fillEstimate(price: number, average: number, litres: number) {
  if (![price,average,litres].every(Number.isFinite) || price <= 0 || average <= 0 || litres < 1 || litres > 200) return null;
  return { cost:price*litres/100, saving:Math.max(0,(average-price)*litres/100) };
}
export function directionsUrl(latitude: number, longitude: number) {
  const params = new URLSearchParams({ api:'1', destination:`${latitude},${longitude}`, travelmode:'driving' });
  return `https://www.google.com/maps/dir/?${params}`;
}

export function addressHasPostcode(address:string,postcode:string){
 const compact=postcode.replace(/\s+/g,'').toUpperCase();
 if(!/^[A-Z0-9]{5,7}$/.test(compact))return false;
 return new RegExp('\\b'+compact.slice(0,-3)+'\\s*'+compact.slice(-3)+'\\b','i').test(address);
}
