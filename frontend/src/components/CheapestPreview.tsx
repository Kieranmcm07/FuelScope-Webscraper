import {Navigation,ChevronRight,X} from 'lucide-react';
import RetailerLogo from './RetailerLogo';
import {formatPrice,fuelName,type Station} from '../types';
import {directionsUrl} from '../recommendations';
export default function CheapestPreview({station,demo,onExpand,onDismiss}:{station:Station;demo:boolean;onExpand:()=>void;onDismiss:()=>void}){
 return <section className="cheapest-preview" aria-label={demo?'Cheapest demo station':'Cheapest nearby'}>
  <header><span>{demo?'Cheapest demo station':'Cheapest nearby'} <small>{fuelName[station.fuel]}</small></span><button className="icon-button" aria-label="Dismiss cheapest preview" onClick={onDismiss}><X size={16}/></button></header>
  <button className="preview-station" onClick={onExpand} aria-label={`More about ${station.name}`}><RetailerLogo brand={station.brand}/><span className="preview-name"><strong>{station.name}</strong><small>{station.distance==null?station.postcode:`${station.distance.toFixed(1)} miles / straight-line`}</small></span><span className="preview-price"><strong key={station.price}>{formatPrice(station.price)}</strong><small>p / litre</small></span></button>
  <footer><button className="text-button" onClick={onExpand}>Details & savings<ChevronRight size={16}/></button>{!demo&&<a className="primary" href={directionsUrl(station.latitude,station.longitude)} target="_blank" rel="noreferrer"><Navigation size={16}/>Directions</a>}</footer>
 </section>;
}
