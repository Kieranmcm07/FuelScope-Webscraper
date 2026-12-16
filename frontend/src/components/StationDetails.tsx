import {priceWarning} from '../types';
﻿import { Bookmark, Check, Clock3, Flag, MapPin, Navigation } from 'lucide-react';
import { dateTime, discrepancyUrl, formatPrice, type Station } from '../types';
import RetailerLogo from './RetailerLogo';
import { addressHasPostcode, directionsUrl } from '../recommendations';

import {lazy,Suspense,useState} from 'react';
import Disclosure from './Disclosure';
import StationShare from './StationShare';
const PriceChart=lazy(()=>import('./PriceChart'));

export default function StationDetails({ station: s, saved, onSave, demo, collected, average }: { collected?:string|null; average?:number|null; station: Station | null; saved: boolean; onSave: () => void; demo: boolean }) {
  const [history,setHistory]=useState(false);
  if (!s) return <section className="empty"><MapPin size={25}/><h3>No station selected</h3><p>Select a station from the list or map.</p></section>;
  const day = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'Europe/London' }).format(new Date()).toLowerCase();
  const hours = s.opening_times.usual_days?.[day];
  return <section className="details-panel">
    {demo && <div className="demo-notice">Fictional demo station and prices</div>}
    <div className="panel-heading"><div className="detail-brand"><RetailerLogo brand={s.brand}/><div><span className="section-kicker">{s.brand}</span><h2>{s.name}</h2></div></div><button className={`icon-button ${saved ? 'green' : ''}`} onClick={onSave} aria-label={saved ? 'Remove selected favourite' : 'Save selected station'} aria-pressed={saved}><Bookmark size={20} fill={saved ? 'currentColor' : 'none'}/></button></div>
    <p className="detail-address"><MapPin size={16}/><span>{s.address}{!addressHasPostcode(s.address,s.postcode)&&<><br/>{s.postcode}</>}{s.distance!==null && ` · ${s.distance.toFixed(1)} miles straight-line from your search area`}</span></p>
    {!demo && <a className="primary detail-directions" href={directionsUrl(s.latitude,s.longitude)} target="_blank" rel="noreferrer"><Navigation size={18}/> Get directions<span className="sr-only"> in Google Maps, opens a new tab</span></a>}
    <div className="detail-prices">{s.prices.map(p => <div key={p.fuel}><small>{p.fuel === 'B7_STANDARD' ? 'Diesel' : p.fuel}</small><strong>{p.price_warning&&"⚠ "}{formatPrice(p.price)}<span>p/l</span></strong><small title="Original retailer timestamp">{dateTime(p.updated_at)}</small></div>)}</div>
    {s.prices.some(p=>p.price_warning)&&<p className="quality-note">{priceWarning}</p>}
    <Disclosure title="Price history" open={history} onOpenChange={setHistory}>
      {history&&<Suspense fallback={<p role="status">Loading history…</p>}>
        {average!=null&&<p>{s.price===average?'Matches the local average':formatPrice(Number(Math.abs(s.price-average).toFixed(3)))+'p/l '+(s.price<average?'below':'above')+' the local average'} ({formatPrice(average)}p/l, all reported prices in your search).</p>}
        <PriceChart station={s} fuel={s.fuel} demo={demo} initialDays={7} collected={collected}/>
      </Suspense>}
    </Disclosure>
    {!demo&&<StationShare station={s} collected={collected}/>}
    {s.amenities.length>0&&<Disclosure title={`Amenities (${s.amenities.length})`}><div className="amenities">{s.amenities.map(a => <span key={a}><Check size={12}/>{a.replaceAll('_', ' ')}</span>)}</div></Disclosure>}
    <div className="detail-hours"><Clock3 size={15}/><span>{hours ? `Usual ${day}: ${hours.is_24_hours ? '24 hours' : `${hours.open?.slice(0,5)}–${hours.close?.slice(0,5)}`}` : 'Opening hours not supplied'}<small>Bank holiday hours may differ.</small></span></div>
    <dl className="price-timestamps"><div><dt>{demo ? 'Simulated timestamp' : 'Retailer last updated'}</dt><dd>{dateTime(s.updated_at)}</dd></div>{s.effective_at && <div><dt>Price effective from</dt><dd>{dateTime(s.effective_at)}</dd></div>}<div><dt>Retrieved by FuelScope</dt><dd>{dateTime(s.retrieved_at || null)}</dd></div></dl>
    <a className="discrepancy-link" href={discrepancyUrl} target="_blank" rel="noreferrer"><Flag size={16}/> Report a Discrepancy <span>Official Fuel Finder service</span></a>
    {demo && <p className="demo-report-note">Report only genuine forecourt discrepancies.</p>}
  </section>;
}
