import {playSound} from '../sounds';
import {priceWarning} from '../types';
import Disclosure from './Disclosure';
import {haptic} from '../haptics';
import {useMemo,useState} from 'react';
import {Info,Navigation,BookmarkPlus} from 'lucide-react';
import {dateTime,formatPrice,fuelName,money,type Fuel,type Results} from '../types';
import {directionsUrl} from '../recommendations';
import {smartSavings,comparisonMileage,mileageComparisonKey,savingsOutcome,type Journey} from '../smartSavings';
import {personalKeys,putRefuel,readRefuels,readVehicle,readGarage,ukDay,writeLocal,type Refuel} from '../personalData';
import RetailerLogo from './RetailerLogo';

export default function SmartSavings({data,fuel,onGarage}:{data:Results|null;fuel:Fuel;onGarage:()=>void}) {
  const [vehicle]=useState(readVehicle),[litres,setLitres]=useState(String(vehicle?.refill??50)),[mpg,setMpg]=useState(String(vehicle?.mpg??40));
  const [referenceId,setReferenceId]=useState(''),[candidateId,setCandidateId]=useState(''),[journey,setJourney]=useState<Journey>('round-trip'),[mileage,setMileage]=useState({key:'',value:''}),[sort,setSort]=useState('price');
  const [draft,setDraft]=useState<Refuel|null>(null),[confirmed,setConfirmed]=useState(false),[message,setMessage]=useState('');
  const stations=useMemo(()=>data?.stations.filter(s=>s.fuel===fuel&&Number.isFinite(s.price)&&s.price>0)??[],[data?.stations,fuel]);
  const nearest=useMemo(()=>stations.filter(s=>s.distance!==null&&Number.isFinite(s.distance)).sort((a,b)=>a.distance!-b.distance!||a.id.localeCompare(b.id))[0],[stations]);
  const reference=stations.find(s=>s.id===referenceId)??nearest;
  const eligible=stations.filter(s=>s.id!==reference?.id);
  const mileageKey=(s:typeof stations[number])=>mileageComparisonKey(fuel,journey,s.id,reference?.id??'',s.distance,reference?.distance??null);
  const extraFor=(s:typeof stations[number])=>comparisonMileage(mileage,mileageKey(s));
  const canRank=!reference?.price_warning&&journey==='round-trip'&&!eligible.some(s=>extraFor(s)!=='')&&!!reference&&reference.distance!==null&&eligible.every(s=>s.distance!==null&&Number.isFinite(s.distance))&&Number(mpg)>0&&Number(mpg)<=200&&Number(litres)>0&&Number(litres)<=200;
  const calculate=(s:typeof stations[number])=>reference&&!reference.price_warning&&!s.price_warning?smartSavings({mpg:Number(mpg),litres:Number(litres),price:s.price,referencePrice:reference.price,journey,extraMiles:extraFor(s)===''?null:Number(extraFor(s)),distance:s.distance,referenceDistance:reference.distance}):null;
  const ordered=[...eligible].sort((a,b)=>sort==='value'&&canRank?(calculate(b)?.net??-Infinity)-(calculate(a)?.net??-Infinity)||a.id.localeCompare(b.id):sort==='distance'?(a.distance??Infinity)-(b.distance??Infinity)||a.id.localeCompare(b.id):a.price-b.price||a.id.localeCompare(b.id));
  const candidate=ordered.find(s=>s.id===candidateId)??ordered[0],result=candidate?calculate(candidate):null;
  const extra=candidate?extraFor(candidate):'';
  function setExtra(value:string){setMileage({key:candidate?mileageKey(candidate):'',value});}
  const fresh=!!data?.status.last_success&&!data.status.stale&&Date.now()-Date.parse(data.status.last_success)<=15*60*1000;
  function startRecord(){if(!result||!candidate||!reference||!data?.status.last_success)return;setMessage('');setConfirmed(false);setDraft({id:crypto.randomUUID(),completed:ukDay(),vehicleId:readGarage().selectedId??undefined,vehicleName:vehicle?.nickname,fuel,stationId:candidate.id,station:candidate.name,alternativeId:reference.id,alternative:reference.name,litres:Number(litres),price:candidate.price,referencePrice:reference.price,travelCost:result.travelCost,collected:data.status.last_success,retailerUpdated:candidate.updated_at,referenceUpdated:reference.updated_at});}
  function record(){if(!draft||!confirmed)return;if(draft.completed>ukDay()){setMessage('Choose today or an earlier date.');return;}const next=putRefuel(readRefuels(),draft);if(next.error){setMessage(next.error);return;}if(!writeLocal(personalKeys.refuels,next.records)){setMessage('Your browser could not save this refuel. Check local storage permissions.');return;}setDraft(null);haptic();playSound('confirmation');setMessage('Refuel recorded. View it in My Garage → Fuel spending & savings.');}
  return <section className="personal-panel smart-savings-panel">
    {data?.status.mode==='demo'&&<p className="data-warning">Demo: fictional prices, not for journey planning. Refuel recording is disabled.</p>}
    <p>Compare {fuelName[fuel].toLowerCase()} prices after the estimated cost of extra travel. <button className="text-button" onClick={onGarage}>{vehicle?vehicle.nickname:'Set up My Garage'}</button></p>
    {vehicle&&vehicle.fuel!==fuel&&<p className="calc-note">Your vehicle uses {fuelName[vehicle.fuel]}. This comparison uses the selected search fuel, {fuelName[fuel]}.</p>}
    {stations.length<2?<p className="empty">Find at least two stations for the same fuel to compare journeys.</p>:<>
    <div className="personal-fields">
      <label>Compare against<select value={reference?.id??''} onChange={e=>{setReferenceId(e.target.value);setCandidateId('');setExtra('');}}><option value="" disabled>Choose an alternative station</option>{stations.map(s=><option key={s.id} value={s.id}>{s.name} ({formatPrice(s.price)}p){s.id===nearest?.id?' - nearest loaded':''}</option>)}</select></label>
      <label>Order comparison options<select value={sort==='value'&&!canRank?'price':sort} onChange={e=>{setSort(e.target.value);setCandidateId('');}}><option value="price">Cheapest pump price</option><option value="distance">Nearest (straight-line)</option><option value="value" disabled={!canRank}>Best Value (estimated)</option></select></label>
      <label>Station to visit<select value={candidate?.id??''} onChange={e=>{setCandidateId(e.target.value);setExtra('');}}>{ordered.map(s=><option key={s.id} value={s.id}>{s.name} ({formatPrice(s.price)}p){s.price_warning?' · Check price':sort==='value'&&canRank?` / ${money(calculate(s)?.net??0)} estimated net saving`:''}</option>)}</select></label>
      <label>Journey<select value={journey} onChange={e=>{setJourney(e.target.value as Journey);setExtra('');}}><option value="round-trip">Dedicated round trip</option><option value="detour">Extra detour on an existing journey</option></select></label>
      <label>Refill (litres)<input type="number" min="1" max="200" step="0.1" value={litres} onChange={e=>setLitres(e.target.value)}/></label>
      <label>Average economy (UK MPG)<input type="number" min="1" max="200" step="0.1" value={mpg} onChange={e=>setMpg(e.target.value)}/></label>
      <label className="personal-wide">Your additional driving miles {journey==='round-trip'?'(optional)':'(required)'}<input type="number" min="0" max="1000" step="0.1" value={extra} placeholder={journey==='round-trip'?'Use straight-line estimate':'Enter the total extra detour mileage'} onChange={e=>setExtra(e.target.value)}/><small>Total extra mileage compared with your alternative, including the return leg where applicable. Enter 0 if there is no extra driving.</small></label>
    </div>
    {canRank&&<p className="calc-note">Best Value ranks estimated net savings using the same refill, MPG and straight-line round-trip assumptions. Actual road mileage applies only to the station you select.</p>}
    {data?.listing_limited&&<p className="calc-note">Comparing only the loaded stations. Narrow your search to compare all eligible stations in your area.</p>}
    {(candidate?.price_warning||reference?.price_warning)&&<p className="quality-note">{priceWarning} Select another pair to estimate savings.</p>}
    {candidate&&<div className="personal-station"><RetailerLogo brand={candidate.brand}/><div><strong>{candidate.name}</strong><small>{candidate.distance===null?candidate.postcode:`${candidate.distance.toFixed(1)} miles straight-line`}</small></div><strong>{formatPrice(candidate.price)}<small>p / litre</small></strong></div>}
    {result&&candidate&&reference?<>
      <div className="savings-result" aria-live="polite"><small>Net estimated {result.net<0?'extra cost':'saving'}</small><strong>{money(Math.abs(result.net))}</strong><span>{savingsOutcome(result.net)}</span></div>
      <p className="calc-note"><Info size={15}/>{result.actual?'Uses the additional road mileage you entered.':`Uses ${result.miles.toFixed(1)} extra miles: twice the difference in straight-line distances. This is not a measured driving route and can underestimate travel costs.`}</p>
      <Disclosure className="personal-details" title={<>Calculation & price timestamps</>}><dl className="personal-metrics"><div><dt>Fill-up cost</dt><dd>{money(result.fillCost)}</dd></div><div><dt>Gross pump saving</dt><dd>{money(result.gross)}</dd></div><div><dt>Additional fuel consumed</dt><dd>{result.travelLitres.toFixed(2)} litres</dd></div><div><dt>Additional travel cost</dt><dd>{money(result.travelCost)}</dd></div><div><dt>Break-even extra distance</dt><dd>{result.breakEvenMiles===null?'No positive pump saving':`${result.breakEvenMiles.toFixed(1)} miles total`}</dd></div><div><dt>Break-even refill</dt><dd>{result.breakEvenLitres===null?'No positive pump saving':`${result.breakEvenLitres.toFixed(1)} litres`}</dd></div></dl><p>Against {reference.name} at {formatPrice(reference.price)}p/l. Travel fuel is valued at that price. One imperial gallon = 4.54609 litres. Estimates exclude time, wear, traffic and non-fuel costs; savings are not guaranteed.</p><p>Visit station updated: {dateTime(candidate.updated_at)}<br/>Alternative updated: {dateTime(reference.updated_at)}<br/>FuelScope collected: {dateTime(data?.status.last_success??null)}</p></Disclosure>
      {!fresh&&<p className="calc-note">These results may be out of date. Refresh current prices before recording a visit.</p>}
      <div className="personal-actions">{data?.status.mode==='live'&&<a className="primary" href={directionsUrl(candidate.latitude,candidate.longitude)} target="_blank" rel="noreferrer"><Navigation size={16}/>Directions</a>}<button className="secondary" disabled={!fresh||data?.status.mode!=='live'} onClick={startRecord}><BookmarkPlus size={16}/>Record completed refuel</button></div>
    </>:candidate?.price_warning||reference?.price_warning?null:<p className="calc-note">Select an alternative and enter valid litres and MPG. With unknown distances or an existing journey, enter the actual extra driving mileage.</p>}
    </>}
    {draft&&<form className="personal-details" onSubmit={e=>{e.preventDefault();record();}}><h3>Confirm a completed visit</h3><p>{draft.station} compared with {draft.alternative}. This stores a snapshot of the estimate, not a receipt or guaranteed saving. The alternative price is captured now; changing the visit date does not reconstruct past prices.</p><div className="personal-fields"><label>Refuel date<input required type="date" max={ukDay()} value={draft.completed} onChange={e=>setDraft({...draft,completed:e.target.value})}/></label><label>Litres actually bought<input required type="number" min="0.1" max="200" step="0.1" value={draft.litres} onChange={e=>setDraft({...draft,litres:Number(e.target.value)})}/></label><label>Price actually paid (p/l)<input required type="number" min="0.01" max="10000" step="any" value={draft.price} onChange={e=>setDraft({...draft,price:Number(e.target.value)})}/></label></div><label className="personal-check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I completed this refuel. I understand the savings are estimates.</label><div className="personal-actions"><button className="primary" data-sound="none" disabled={!confirmed}>Save refuel</button><button type="button" className="secondary" onClick={()=>setDraft(null)}>Cancel</button></div></form>}
    {message&&<p role="status">{message}</p>}
  </section>;
}
