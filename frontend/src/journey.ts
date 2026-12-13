import type {Fuel,Location,Station,Status} from './types';
import type {GarageVehicle} from './personalData';
import {journeyFuel,vehicleEstimates} from './vehicleEstimates.ts';
import {smartSavings} from './smartSavings.ts';
import {stationRequest,ukViewport} from './searchState.ts';

export function defaultsFor(vehicle:GarageVehicle|undefined,fuel:Fuel,litres:number){
  return {vehicle:vehicle?.id??'',fuel:vehicle?.fuel??fuel,mpg:vehicle?String(vehicle.mpg):'',
    tank:vehicle?String(vehicle.tank):'',refill:String(vehicle?.refill??litres),remaining:''};
}

export function inputNumber(text:string,min:number,max:number){
  const value=Number(text);
  return text.trim()!==''&&Number.isFinite(value)&&value>=min&&value<=max?value:null;
}

export function estimateTrip(oneWay:number,roundTrip:boolean,mpg:number,price:number|null,tank:number|null,remaining:number|null){
  const miles=oneWay*(roundTrip?2:1);
  if(!Number.isFinite(miles)||oneWay<=0||miles>10000||!Number.isFinite(mpg)||mpg<1||mpg>200)return null;
  const {needed,journeyCost}=journeyFuel(mpg,miles,price);
  const info=tank!==null&&remaining!==null?vehicleEstimates(tank,remaining,mpg,miles,price):null;
  const left=info&&remaining!==null&&remaining>=needed?remaining-needed:null;
  return {miles,needed,journeyCost,range:info?.range??null,
    reachesDestination:info?info.range>oneWay:null,remaining:left,
    remainingRange:left!==null&&info?Math.max(0,info.range-miles):null};
}

export function fresh(status:Status|undefined,now=Date.now()){
  if(!status?.last_success||status.mode!=='live'||status.stale||status.error)return false;
  const age=now-Date.parse(status.last_success);
  return age>=0&&age<=660000;
}
export function stationKey(place:Location|null,fuel:Fuel,radius:number){
  return place?stationRequest(place,{fuel,radius,sort:'price'},null,ukViewport):'';
}
export function choices(stations:Station[],fuel:Fuel,radius:number){
  return stations.filter(s=>s.fuel===fuel&&s.distance!=null&&s.distance>=0&&s.distance<=radius
    &&s.price>0&&s.price<1000).sort((a,b)=>Number(!!a.price_warning)-Number(!!b.price_warning)
      ||a.price-b.price||a.distance!-b.distance!||a.id.localeCompare(b.id));
}
export function compareStops(start:Station|undefined,end:Station|undefined,litres:number,mpg:number,extra:number|null){
  if(!start||!end||start.id===end.id||start.fuel!==end.fuel||start.price_warning||end.price_warning||
    ![start.price,end.price].every(n=>n>0&&n<1000)||!(litres>=1&&litres<=200))return null;
  const cheaper=start.price===end.price?null:start.price<end.price?'start':'end';
  const gross=Math.abs(start.price-end.price)*litres/100;
  const savings=extra===null||!cheaper?null:smartSavings({mpg,litres,price:Math.min(start.price,end.price),
    referencePrice:Math.max(start.price,end.price),journey:'detour',extraMiles:extra});
  return {cheaper,gross,savings};
}

// A stop or extra mileage only makes sense for this ordered pair and price direction.
export function stopScope(fromKey:string,toKey:string,roundTrip:boolean,a?:Station|null,b?:Station|null){
  return JSON.stringify([fromKey,toKey,roundTrip,a?.id,b?.id,a&&b?Math.sign(a.price-b.price):0]);
}

type Point=Pick<Location,'latitude'|'longitude'>;
export function mapsJourney(start:Point,end:Point,roundTrip:boolean,stop?:Point){
  const coords=(p:Point)=>[p.latitude,p.longitude].join(',');
  const waypoints=stop?[coords(stop)]:[];
  if(roundTrip)waypoints.push(coords(end));
  const params=new URLSearchParams({api:'1',origin:coords(start),destination:coords(roundTrip?start:end),travelmode:'driving'});
  if(waypoints.length)params.set('waypoints',waypoints.join('|'));
  return 'https://www.google.com/maps/dir/?'+params;
}
