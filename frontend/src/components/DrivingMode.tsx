import LocationHint from './LocationHint';
import {priceWarning} from '../types';
﻿import {useEffect,useMemo,useState,type ReactNode} from 'react';
import {Navigation,MapPin,LocateFixed} from 'lucide-react';
import {dateTime,formatPrice,fuelName,money,type Fuel,type Results} from '../types';
import {readGarage,saveGarage} from '../personalData';
import {directionsUrl} from '../recommendations';
import {drivingStations,type DrivingPreferences} from '../drivingMode';
import {collectionLabel} from '../collectionLabel';
import RetailerLogo from './RetailerLogo';

export default function DrivingMode({data,fuel,onFuel,area,filtered,offline,connectionError,onExit,litres,locating,fallback,locationError,onLocate,manualLocation,preferences,onPreferences,updating}:{data:Results|null;fuel:Fuel;onFuel:(fuel:Fuel)=>void;area:string|null;filtered:boolean;offline:boolean;connectionError:boolean;onExit:()=>void;litres:number;locating:boolean;fallback:boolean;locationError:string;onLocate:()=>void;manualLocation:ReactNode;updating:boolean;preferences:DrivingPreferences;onPreferences:(p:DrivingPreferences)=>void}){
 const [garage,setGarage]=useState(readGarage),[message,setMessage]=useState('');
 const vehicle=garage.vehicles.find(v=>v.id===garage.selectedId),amount=vehicle?.refill??litres;
 const stations=useMemo(()=>drivingStations(data,fuel,!!area,preferences.sort,amount,vehicle?.mpg),[data,fuel,area,preferences.sort,amount,vehicle?.mpg]);
 useEffect(()=>{document.documentElement.dataset.driving='true';return()=>{delete document.documentElement.dataset.driving;};},[]);
 return <section className="personal-panel driving-panel"><p className="driving-reminder">Plan your fuel stop while safely parked.</p><div className="personal-fields"><label>Vehicle<select value={garage.selectedId??''} onChange={e=>{const next={...readGarage(),selectedId:e.target.value};if(saveGarage(next)){setGarage(next);setMessage('');}else setMessage('Could not save the selected vehicle.');}}>{!garage.vehicles.length&&<option value="">No vehicle set up</option>}{garage.vehicles.map(v=><option key={v.id} value={v.id}>{v.nickname}</option>)}</select></label><label>Fuel<select data-haptic="fuel" value={fuel} onChange={e=>onFuel(e.target.value as Fuel)}>{(['E10','E5','B7_STANDARD'] as Fuel[]).map(f=><option value={f} key={f}>{fuelName[f]} ({f==='B7_STANDARD'?'B7':f})</option>)}</select></label></div>
 <div aria-live="polite" aria-busy={locating}>{locating?<p role="status">Obtaining your current location…</p>:locationError?<p className="small">{locationError}</p>:null}</div>
 <button className="driving-locate secondary" disabled={locating} onClick={onLocate}><LocateFixed size={19}/><span>{locating?'Locating…':'Refresh location'}</span></button>{!locating&&!fallback&&area&&<small>Location ready: {area}</small>}
 <LocationHint/>
 <div className="personal-tabs driving-sort" aria-label="Station order">{([['price','Cheapest'],['distance','Nearest'],['best','Best nearby']] as const).map(([value,label])=><button key={value} aria-pressed={preferences.sort===value} onClick={()=>onPreferences({...preferences,sort:value})}>{label}</button>)}</div>
 <label className="personal-label">Search radius<select value={preferences.radius} onChange={e=>onPreferences({...preferences,radius:Number(e.target.value)})}>{[1,3,5,10,25,50].map(r=><option key={r} value={r}>{r} {r===1?'mile':'miles'}</option>)}</select></label>
 {preferences.sort==='best'&&<p className="small">{data?.listing_limited?'Incomplete results: showing lowest loaded pump prices, not a Best nearby recommendation.':!vehicle?'Set up a vehicle MPG in My Garage for travel estimates. Showing nearest stations.':`Unusual reports rank last. Uses ${amount} litres and ${vehicle.mpg} UK MPG. Extra travel is twice the difference in straight-line distances from the nearest station, not a driving route. Savings of £1 or less favour proximity. Actual road costs may be higher.`}</p>}
 {updating&&<p role="status" className="small">Updating station coverage… Previous results remain visible.</p>}
 {manualLocation}
 {vehicle&&vehicle.fuel!==fuel&&<button className="secondary" onClick={()=>onFuel(vehicle.fuel)}>Use {vehicle.nickname}'s {fuelName[vehicle.fuel].toLowerCase()}</button>}
 <p className="small">{area?<><MapPin size={15}/> {area}{fallback?' (previous location fallback)':''} · {filtered?'Your active filters apply.':'Lowest pump prices in your current search.'}</>:'Use your device location or choose a town or postcode above.'}</p>
 {area&&data&&(offline||connectionError||data.status.stale||data.status.error)&&<p className="data-warning" role="status">Previously collected prices · {dateTime(data.status.last_success)}. Check prices before travelling.</p>}
 {area&&!data?<p role="status">{connectionError?'Fuel prices could not be loaded. Return to the map to retry.':'Loading nearby fuel prices…'}</p>:area&&!stations.length?<p>{!data?.status.last_success||data?.status.mode!=='live'?'Live prices are unavailable.':'No stations match this fuel and your current filters.'}</p>:null}
 {data?.listing_limited&&<p className="data-warning">Only loaded results are compared. Narrow the search for complete local coverage.</p>}
 {stations.map((s,i)=><article className={`driving-station ${i===0&&!s.price_warning?'driving-cheapest':''}`} key={s.id}><div className="driving-station-heading"><RetailerLogo brand={s.brand}/><div><h2>{s.name}</h2><small>{i===0&&!s.price_warning?(preferences.sort==='distance'?'Nearest · ':preferences.sort==='best'&&!data?.listing_limited?(vehicle?'Best nearby · ':'Nearest unflagged · '):'Lowest reported · '):''}{s.distance===null?'Distance unavailable':`${s.distance.toFixed(1)} miles straight-line`}</small></div></div><p className="driving-price"><strong>{formatPrice(s.price)}</strong> <span>p/l</span></p>{s.price_warning?<p className="quality-note">{priceWarning}</p>:<p>{money(s.price*amount/100)} estimated for {amount} litres</p>}<a className="primary" href={directionsUrl(s.latitude,s.longitude)} target="_blank" rel="noreferrer"><Navigation size={20}/>Directions</a><small>Retailer updated {dateTime(s.updated_at)}</small></article>)}
 <p className="small">{collectionLabel(data?.status,offline,connectionError)} · Last successful collection: {dateTime(data?.status.last_success??null)}. Check the pump price before filling. Distances are straight-line, not driving routes; fill costs exclude travel.</p>
 {message&&<p role="status">{message}</p>}<button className="secondary" data-haptic="close" onClick={onExit}>{area?'Exit Driving Mode':'Go to Find fuel'}</button>
 </section>;
}
