import {priceWarning} from '../types';
import Disclosure from './Disclosure';
import {useState} from 'react';
import {Bookmark,Navigation,X} from 'lucide-react';
import {readVehicle} from '../personalData';
import {smartSavings,mileageComparisonKey,comparisonMileage,savingsOutcome} from '../smartSavings';
import {dateTime,formatPrice,fuelName,money,type Results,type Fuel} from '../types';
import {directionsUrl} from '../recommendations';
import RetailerLogo from './RetailerLogo';

export default function StationComparison({data,fuel,saved,onSave,onSmart}:{data:Results|null;fuel:Fuel;saved:string[];onSave:(id:string)=>void;onSmart:()=>void}){
 const [vehicle]=useState(readVehicle),[litres,setLitres]=useState(String(vehicle?.refill??50)),[mpg,setMpg]=useState(String(vehicle?.mpg??40));
 const options=data?.stations.filter(s=>s.fuel===fuel)??[];
 const [ids,setIds]=useState(()=>[...options].sort((a,b)=>(a.distance??Infinity)-(b.distance??Infinity)||a.price-b.price).slice(0,2).map(s=>s.id));
 const [mileage,setMileage]=useState<Record<string,{key:string;value:string}>>({});
 const stations=ids.map(id=>options.find(s=>s.id===id)).filter(s=>!!s),reference=stations[0];
 const validLitres=Number.isFinite(Number(litres))&&Number(litres)>0&&Number(litres)<=200;
 return <section className="personal-panel comparison-panel">
 <p>Compare up to three loaded {fuelName[fuel].toLowerCase()} stations. The first station is your comparison baseline. Filters also apply here.</p>
 {data?.status.mode==='demo'&&<p className="data-warning">Fictional demo prices. Not for journey planning.</p>}
 {data?.status.stale&&<p className="data-warning">Retained prices may be out of date. Check current pump prices.</p>}
 <label>Add a station<select value="" disabled={stations.length>=3} onChange={e=>{if(e.target.value)setIds([...stations.map(s=>s.id),e.target.value]);}}><option value="">{stations.length>=3?'Three selected':'Choose a station'}</option>{options.filter(s=>!ids.includes(s.id)).map(s=><option key={s.id} value={s.id}>{s.name} · {formatPrice(s.price)}p/l</option>)}</select></label>
 <div className="personal-fields"><label>Planned refill (litres)<input type="number" min="0.1" max="200" step="any" value={litres} onChange={e=>setLitres(e.target.value)}/></label><label>UK MPG<input type="number" min="1" max="200" step="any" value={mpg} onChange={e=>setMpg(e.target.value)}/></label></div>
 {vehicle&&<p className="calc-note">Defaults from {vehicle.nickname}.{vehicle.fuel!==fuel&&` Your garage fuel is ${fuelName[vehicle.fuel]}; this comparison uses ${fuelName[fuel]}.`}</p>}
 {!stations.length&&<p className="empty">Search for stations, then choose two or three to compare.</p>}
 <div className="station-comparison">{stations.map((s,index)=>{
  const key=mileageComparisonKey(fuel,'round-trip',s.id,reference!.id,s.distance,reference!.distance),entry=mileage[s.id],extra=entry?comparisonMileage(entry,key):'';
  const estimate=index&&!reference?.price_warning&&!s.price_warning?smartSavings({mpg:Number(mpg),litres:Number(litres),price:s.price,referencePrice:reference!.price,distance:s.distance,referenceDistance:reference!.distance,journey:'round-trip',extraMiles:extra===''?null:Number(extra)}):null;
  const delta=reference&&!reference.price_warning&&!s.price_warning&&validLitres?(reference.price-s.price)*Number(litres)/100:null;
  return <article key={s.id}><header><RetailerLogo brand={s.brand}/><h3>{s.name}</h3><button className="icon-button" aria-label={`Remove ${s.name} from comparison`} onClick={()=>setIds(ids.filter(id=>id!==s.id))}><X size={18}/></button></header>
   <strong className="comparison-price">{formatPrice(s.price)}<small> p/l</small></strong>{s.price_warning&&<p className="quality-note">{priceWarning}</p>}<p>{s.address} {s.address.toUpperCase().includes(s.postcode.toUpperCase())?'':s.postcode}</p>
   <p>{s.distance===null?'Distance unavailable':`${s.distance.toFixed(1)} miles straight-line`}</p>
   <dl><dt>Estimated fill-up</dt><dd>{validLitres?money(s.price*Number(litres)/100):'Enter valid litres'}</dd><dt>{index?'Pump cost difference':'Comparison baseline'}</dt><dd>{index&&delta!==null?`${money(Math.abs(delta))} ${delta>=0?'less':'more'} than ${reference!.name}`:index?'Unavailable':'Other stations are compared with this one.'}</dd></dl>
   {!!index&&<Disclosure className="personal-details" title={<>Saving after extra travel</>}><label>Additional round-trip driving miles<input type="number" min="0" max="1000" step="any" placeholder="Optional road mileage" value={extra} onChange={e=>setMileage({...mileage,[s.id]:{key,value:e.target.value}})}/></label>
    {s.price_warning||reference?.price_warning?<p>Travel savings unavailable for unusual prices.</p>:estimate?<><strong>{estimate.net<0?'Estimated extra cost':'Estimated net saving'}: {money(Math.abs(estimate.net))}</strong><p>{savingsOutcome(estimate.net)}</p><p className="calc-note">{estimate.actual?'Uses your entered additional road mileage.':`Uses ${estimate.miles.toFixed(1)} extra miles estimated from twice the straight-line distance difference, not a measured driving route.`} Additional fuel {estimate.travelLitres.toFixed(2)} litres; estimated travel cost {money(estimate.travelCost)}. Excludes time and vehicle wear.</p></>:<p>Insufficient information. Enter valid MPG, litres and additional road mileage when distances are unknown.</p>}
   </Disclosure>}
   <Disclosure className="personal-details" title={<>Reported hours and fuels</>}><p>{s.prices.map(p=>fuelName[p.fuel]).join(', ')||'Not supplied'}</p>{Object.entries(s.opening_times?.usual_days??{}).map(([day,h])=><p key={day}>{day}: {h.is_24_hours?'24 hours':`${h.open||'?'} to ${h.close||'?'}`}</p>)}{!Object.keys(s.opening_times?.usual_days??{}).length&&<p>Opening hours not supplied.</p>}<p>Reported usual hours; holidays and actual availability may differ.</p></Disclosure>
   <small>Retailer updated {dateTime(s.updated_at)}</small><div className="personal-actions"><button className="secondary" aria-pressed={saved.includes(s.id)} onClick={()=>onSave(s.id)}><Bookmark size={16}/>{saved.includes(s.id)?'Saved':'Save'}</button>{data?.status.mode==='live'&&<a className="primary" href={directionsUrl(s.latitude,s.longitude)} target="_blank" rel="noreferrer"><Navigation size={16}/>Directions</a>}</div>
  </article>;
 })}</div><p className="calc-note">FuelScope collected {dateTime(data?.status.last_success??null)}. Savings are estimates, not guaranteed.</p>
 <button className="secondary" onClick={onSmart}>Open Smart Savings calculator</button>
 </section>;
}
