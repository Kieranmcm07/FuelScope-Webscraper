import {IMPERIAL_GALLON_LITRES} from './smartSavings.ts';
export const UK_GALLON = IMPERIAL_GALLON_LITRES;
export function vehicleEstimates(tank:number,remaining:number,mpg:number,miles:number,price:number|null){
  if(![tank,remaining,mpg,miles].every(Number.isFinite)||tank<1||tank>200||remaining<0||remaining>tank||mpg<1||mpg>200||miles<0||miles>10000)return null;
  const validPrice=price!==null&&Number.isFinite(price)&&price>0&&price<=10000;
  const needed=miles/mpg*UK_GALLON;
  return {range:remaining/UK_GALLON*mpg,needed,journeyCost:validPrice?needed*price/100:null,fillCost:validPrice?(tank-remaining)*price/100:null,fullCost:validPrice?tank*price/100:null};
}
