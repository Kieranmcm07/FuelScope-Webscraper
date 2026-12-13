import {IMPERIAL_GALLON_LITRES} from './smartSavings.ts';
export const UK_GALLON = IMPERIAL_GALLON_LITRES;
export function vehicleEstimates(tank:number,remaining:number,mpg:number,miles:number,price:number|null){
  if(![tank,remaining,mpg,miles].every(Number.isFinite)||tank<1||tank>200||remaining<0||remaining>tank||mpg<1||mpg>200||miles<0||miles>10000)return null;
  const {needed,journeyCost,unitPrice}=journeyFuel(mpg,miles,price);
  return {range:remaining/UK_GALLON*mpg,needed,journeyCost,fillCost:unitPrice!==null?(tank-remaining)*unitPrice/100:null,fullCost:unitPrice!==null?tank*unitPrice/100:null};
}

/** Caller validates economy and mileage. Tank data is optional for a trip budget. */
export function journeyFuel(mpg:number,miles:number,price:number|null){
  const validPrice=price!==null&&Number.isFinite(price)&&price>0&&price<=10000;
  const needed=miles/mpg*UK_GALLON;
  return {needed,unitPrice:validPrice?price:null,journeyCost:validPrice?needed*price/100:null};
}
