import {useEffect,useState} from 'react';
import {Bookmark} from 'lucide-react';
import {api,dateTime,formatPrice,fuelName,money,priceWarning,stalePrice,type Fuel,type Results,type Station} from '../types';
import {inputNumber} from '../journey';
import type {Candidate,Geometry} from '../routeGeometry';
import {latestOnly,possibleStop,routeSavings} from '../routeOptions';
import type {useRouteStations} from '../useRouteStations';
import Disclosure from './Disclosure';
import StationDetails from './StationDetails';
import RetailerLogo from './RetailerLogo';

type Props={route:Geometry;search:ReturnType<typeof useRouteStations>;fuel:Fuel;online:boolean;demo:boolean;
  litres:number|null;mpg:number|null;range:number|null;saved:string[];onSave:(id:string)=>void;
  base?:Candidate;stop?:Candidate;choose:(id:string)=>void;reference:(id:string)=>void;
  extra:string;onExtra:(value:string)=>void};

export default function RouteStops({route,search,fuel,online,demo,litres,mpg,range,saved,onSave,base,stop,choose,reference,extra,onExtra}:Props){
  const [page,setPage]=useState(0),[detail,setDetail]=useState('');
  const {rows,stamp,valid}=search;
  const miles=inputNumber(extra,0,1000);
  const usable=valid&&!!base&&!!stop&&!stalePrice(base.updated_at)&&!stalePrice(stop.updated_at);
  const saving=base&&stop?routeSavings(route,base,stop,usable,litres,mpg,miles,range):null;
  const offset=Math.min(page,Math.max(0,Math.floor((rows.length-1)/10)*10));
  return <section className="route-stops">
    <h2>Compare fuel stops</h2>
    <small>Closest points on the supplied line, in outward order. A nearby forecourt can be across a motorway, bridge or water. Check access and opening hours.</small>
    {stamp&&<small>{demo?'Demo · ':''}{fuelName[fuel]} · Collected {dateTime(stamp)} · {rows.length} matches</small>}
    {!online?<p role="status">Offline. Prices may be out of date.</p>:search.failed?
      <p role="alert">Station index unavailable. Mileage estimates still work. <button className="text-button" onClick={search.retry}>Retry</button></p>:
      search.loading?<p role="status">Matching stations on this device…</p>:search.error?<p role="alert">{search.error}</p>:
      !rows.length?<p>No matching reports. Try a wider corridor.</p>:!valid&&!demo?<p role="status">Retained or unconfirmed collection. Savings paused.</p>:null}
    {!!rows.length&&!base&&<small>Choose a reference using Compare from. Older or unusual reports can be inspected but cannot be used for savings.</small>}
    {base&&<p>Compare against <strong>{base.name}</strong> · {formatPrice(base.price)}p/l</p>}
    {stop&&<div className="journey-overview" aria-live="polite">
      <strong>Selected · {stop.name}</strong>
      <small>{stop.progress.toFixed(1)} mi into the track · {formatPrice(stop.price)}p/l</small>
      {!possibleStop(stop,range,miles)?<p className="quality-note">Range may fall short. Refuel earlier. This stop is excluded from Maps.</p>:
       range===null?<small>Range unknown. Check your fuel before relying on this stop.</small>:null}
      {(!valid||stalePrice(stop.updated_at))&&<small>Verify this price before travelling.</small>}
      {stop.price_warning&&<p className="quality-note">{priceWarning}</p>}
      {!base||base.id===stop.id?<p>Choose another comparison station.</p>:!saving?
        <small>Comparison needs current, unflagged reports under 24 hours old and a valid refill amount.</small>:<>
        <strong>Pump {saving.gross>=0?'saving':'extra cost'} · {money(Math.abs(saving.gross))} for {litres} L</strong>
        {saving.uncertain&&<small>Net savings need enough known range and detailed geometry without repeated passes.</small>}
        <label className="personal-label">Confirmed extra road miles vs comparison stop
          <input type="number" inputMode="decimal" min="0" max="1000" step="any" value={extra} placeholder="Total additional miles" onChange={e=>onExtra(e.target.value)}/></label>
        {extra&&miles===null&&<small role="alert">Enter 0 to 1,000 extra miles.</small>}
        {saving.estimate&&<>
          <span>Extra fuel · {saving.estimate.travelLitres.toFixed(2)} L · {money(saving.estimate.travelCost)}</span>
          <strong>{saving.estimate.net>=0?'Estimated net saving':'Estimated net extra cost'} · {money(Math.abs(saving.estimate.net))}</strong>
          <small>Uses the comparison price and your mileage. Assumes access and space for the refill. Allow a reserve.</small>
        </>}
        </>}
      <button className="secondary" onClick={()=>choose('')}>Remove stop</button>
    </div>}
    {!!rows.length&&<Disclosure title={'Browse '+rows.length+' nearby stations'}>
      {rows.slice(offset,offset+10).map(s=><article className="route-result" key={s.id}>
        <div className="personal-station"><RetailerLogo brand={s.brand}/><div><strong>{s.name}</strong>
          <small>{s.postcode} · {fuelName[fuel]}</small></div>
          <strong>{formatPrice(s.price)}p/l</strong></div>
        <small>≈ {s.offset.toFixed(2)} mi from line · {s.progress.toFixed(1)} mi along track{s.repeated?' · Multiple passes':''}</small>
        <small>Retailer updated {dateTime(s.updated_at)}{stalePrice(s.updated_at)?' · Over 24 hours old':''}</small>
        {s.price_warning&&<p className="quality-note">{priceWarning}</p>}
        {litres&&valid&&!s.price_warning&&<strong>{money(litres*s.price/100)} for {litres} litres</strong>}
        {!possibleStop(s,range,null)&&<small className="quality-note">May be beyond your range</small>}
        <div className="route-actions">
          <button className="secondary" data-sound="station" aria-pressed={stop?.id===s.id} onClick={()=>choose(s.id)}>{stop?.id===s.id?'Selected':'Select stop'}</button>
          <button className="text-button" aria-pressed={base?.id===s.id} onClick={()=>reference(s.id)}>{base?.id===s.id?'Reference':'Compare from'}</button>
          <button className="icon-button" aria-label={'Save '+s.name} aria-pressed={saved.includes(s.id)} data-sound="none" onClick={()=>onSave(s.id)}><Bookmark size={18} fill={saved.includes(s.id)?'currentColor':'none'}/></button>
        </div>
        <Disclosure title="Station details and directions" open={detail===s.id} onOpenChange={open=>setDetail(open?s.id:'')}>
          {detail===s.id&&<Details fuel={fuel} id={s.id} saved={saved.includes(s.id)} onSave={()=>onSave(s.id)}/>}
        </Disclosure>
      </article>)}
      <div className="route-actions">
        {offset>0&&<button className="secondary" onClick={()=>setPage(offset-10)}>Previous</button>}
        <small>{offset+1}–{Math.min(offset+10,rows.length)} of {rows.length}</small>
        {offset+10<rows.length&&<button className="secondary" onClick={()=>setPage(offset+10)}>Next</button>}
      </div>
    </Disclosure>}
  </section>;
}

function Details({fuel,id,saved,onSave}:{fuel:Fuel;id:string;saved:boolean;onSave:()=>void}){
  const [result,setResult]=useState<Results|null>(),station:Station|undefined=result?.stations.find(s=>s.id===id&&s.fuel===fuel);
  useEffect(()=>latestOnly(signal=>api<Results>('/stations?'+new URLSearchParams({ids:id,fuel}),signal),setResult,()=>setResult(null)),[fuel,id]);
  if(!result||!station)return <small role="status">{result===undefined?'Loading details…':'Station details unavailable.'}</small>;
  return <StationDetails station={station} saved={saved} demo={result.status.mode==='demo'} onSave={onSave} collected={result.status.last_success}/>;
}
