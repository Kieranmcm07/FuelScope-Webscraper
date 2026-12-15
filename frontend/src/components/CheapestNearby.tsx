import {priceWarning} from '../types';
import Disclosure from './Disclosure';
import {useEffect,useMemo,useState} from 'react';
import { Bookmark, Navigation, Mail } from 'lucide-react';
import { addressHasPostcode, cheapestEligible, directionsUrl, fillEstimate } from '../recommendations';
import { dateTime, formatPrice, fuelName, money, type Fuel, type Results, type Station } from '../types';
import RetailerLogo from './RetailerLogo';
import {mobileQuery} from '../mobileLayout';

type Props = { filtered?:boolean; onEmail:(station:Station)=>void;data:Results; fuel:Fuel; litres:number; onLitres:(n:number)=>void; saved:string[]; onSave:(id:string)=>void; onSelect:(id:string)=>void };
export default function CheapestNearby({filtered=false,onEmail,data,fuel,litres,onLitres,saved,onSave,onSelect}:Props) {
  const [secondaryOpen,setSecondaryOpen]=useState(()=>!matchMedia(mobileQuery).matches);
  const result = useMemo(()=>cheapestEligible(data.stations),[data.stations]);
  const available=!!result;
  useEffect(()=>{const media=matchMedia(mobileQuery);const update=()=>{setSecondaryOpen(!media.matches);};update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[available]);
  if (!result) return null;
  const {station:s,tied,average} = result, estimate = fillEstimate(s.price,average,litres), demo = data.status.mode === 'demo';
  return <section className="cheapest-card" aria-label="Cheapest nearby recommendation">
    <div className="recommendation-title"><h2>{s.price_warning?'Lowest reported price':demo ? 'Cheapest demo station' : filtered?'Cheapest matching station':'Cheapest nearby'}</h2><span>{fuelName[fuel]}</span></div>
    {s.price_warning&&<p className="quality-note">{priceWarning}</p>}
    <div className="recommendation-station"><button data-sound="station" className="recommendation-select" onClick={()=>onSelect(s.id)}><RetailerLogo brand={s.brand}/><span><strong>{s.name}</strong><small>{s.address}{!addressHasPostcode(s.address,s.postcode)&&` / ${s.postcode}`}</small></span></button><div className="recommendation-price"><strong key={s.price} className="price-value">{formatPrice(s.price)}</strong><small>p / litre</small></div></div>
    <p className="recommendation-distance">{s.distance?.toFixed(1) ?? 'Unknown'} miles · straight-line distance</p>
    <Disclosure open={secondaryOpen} onOpenChange={setSecondaryOpen} className="recommendation-secondary" title={<>More about this station</>}>
    {tied.length > 1 && <Disclosure className="price-ties" title={<>{tied.length} stations share this lowest price</>}><p>Nearest shown first; equal distances use station ID.</p>{tied.map(t=><button key={t.id} data-sound="station" onClick={()=>onSelect(t.id)}>{t.name} · {t.distance?.toFixed(1) ?? 'Unknown'} mi</button>)}</Disclosure>}
    <Disclosure className="estimate-disclosure" title={<>Fill-up estimate{estimate&&<strong>{money(estimate.cost)} / {litres} litres</strong>}</>}><div className="fill-estimate"><label>Fill amount <span><input aria-label="Fill amount in litres" type="number" min="1" max="200" step="1" value={litres} onChange={e=>{const v=Number(e.target.value); if(Number.isFinite(v))onLitres(v);}}/> litres</span></label><div><small>Estimated cost</small><strong>{estimate ? money(estimate.cost) : '—'}</strong></div><div><small>Estimated saving</small><strong>{data.stations.some(t=>t.price_warning)?'Check prices':estimate ? money(estimate.saving) : '—'}</strong></div></div>
    {!estimate && <p role="alert" className="field-error">Choose 1–200 litres.</p>}
    <p className="recommendation-note">Vs the {average.toFixed(1)}p average for {filtered?'stations matching your filters':'eligible stations'} in this search area. Excludes travel costs; savings are not guaranteed.</p>
    </Disclosure><p className="recommendation-note">{demo ? 'Sample timestamp' : 'Retailer updated'} {dateTime(s.updated_at)}</p>
    <Disclosure className="recommendation-facilities" title={<>Fuel types & opening hours</>}><p>Available prices: {s.prices.map(p=>p.fuel==='B7_STANDARD'?'Diesel':p.fuel).join(', ')}</p>{Object.entries(s.opening_times.usual_days??{}).map(([day,hours])=><p key={day}>{day}: {hours.is_24_hours?'24 hours':`${hours.open?.slice(0,5)} to ${hours.close?.slice(0,5)}`}</p>)}{!Object.keys(s.opening_times.usual_days??{}).length&&<p>Opening hours not supplied.</p>}<p>Bank holiday hours may differ.</p></Disclosure>
    {!demo&&<button className="recommendation-email" onClick={()=>onEmail(s)}><Mail size={14}/>Email me about this station</button>}
    <button className="secondary mobile-recommendation-save" aria-pressed={saved.includes(s.id)} onClick={()=>onSave(s.id)}><Bookmark size={16}/>{saved.includes(s.id)?'Saved station':'Save station'}</button></Disclosure>
    <div className="recommendation-actions"><button className="secondary" aria-pressed={saved.includes(s.id)} onClick={()=>onSave(s.id)}><Bookmark size={16} fill={saved.includes(s.id)?'currentColor':'none'}/>{saved.includes(s.id)?'Saved':'Save station'}</button>{!demo && <a className="primary" href={directionsUrl(s.latitude,s.longitude)} target="_blank" rel="noreferrer"><Navigation size={16}/>Directions</a>}</div>
  </section>;
}
