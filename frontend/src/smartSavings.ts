export const IMPERIAL_GALLON_LITRES = 4.54609;
/** Session-only key: mileage belongs to a station pair and origin, never its price. */
export function mileageComparisonKey(fuel:string,journey:string,station:string,reference:string,distance:number|null,referenceDistance:number|null){
  return JSON.stringify([fuel,journey,station,reference,distance,referenceDistance]);
}
export function comparisonMileage(entry:{key:string;value:string},key:string){return entry.key===key?entry.value:'';}
export function savingsOutcome(net:number){
  if(!Number.isFinite(net))return 'Insufficient information for a reliable estimate.';
  if(Math.abs(net)<1)return 'Little financial benefit from travelling farther.';
  return net>0?'Estimated saving after travel costs.':'Extra travel could cost more than the pump saving.';
}
export type Journey = 'round-trip' | 'detour';
export type SavingsInput = {
  mpg: number; litres: number; price: number; referencePrice: number;
  journey: Journey; extraMiles?: number | null;
  distance?: number | null; referenceDistance?: number | null;
};
const positive = (n: number) => Number.isFinite(n) && n > 0;
export function smartSavings(input: SavingsInput) {
  const {mpg, litres, price, referencePrice, journey, extraMiles, distance, referenceDistance} = input;
  if (!positive(mpg) || mpg > 200 || !positive(litres) || litres > 200 || !positive(price) || !positive(referencePrice) || !['round-trip','detour'].includes(journey)) return null;
  const actual = extraMiles != null;
  if (actual && (!Number.isFinite(extraMiles) || extraMiles < 0 || extraMiles > 1000)) return null;
  if (!actual && (journey !== 'round-trip' || distance == null || referenceDistance == null || !Number.isFinite(distance) || !Number.isFinite(referenceDistance) || distance < 0 || referenceDistance < 0)) return null;
  // Only extra travel is charged. A shorter trip is not credited with unmeasured savings.
  const miles = actual ? extraMiles : Math.max(0, 2 * (distance! - referenceDistance!));
  const litresPerMile = IMPERIAL_GALLON_LITRES / mpg;
  const costPerMile = litresPerMile * referencePrice / 100;
  const priceDifference = (referencePrice - price) / 100;
  const gross = litres * priceDifference, travelLitres = miles * litresPerMile, travelCost = miles * costPerMile;
  return {gross, travelLitres, travelCost, net: gross - travelCost, miles, actual,
    fillCost: litres * price / 100,
    breakEvenMiles: gross > 0 ? gross / costPerMile : null,
    breakEvenLitres: priceDifference > 0 ? travelCost / priceDifference : null};
}
