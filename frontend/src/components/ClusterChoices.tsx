import {Navigation} from 'lucide-react';
import Overlay from './Overlay';
import RetailerLogo from './RetailerLogo';
import {formatPrice,type Station} from '../types';
import {directionsUrl} from '../recommendations';

/** Reuse the accessible mobile dialog: rows never compete with map controls or the sheet. */
export default function ClusterChoices({stations,count,demo,onSelect,onClose}:{stations:Station[];count:number;demo:boolean;onSelect:(station:Station)=>void;onClose:()=>void}){
 return <Overlay title="Choose a station" onClose={onClose}>
  <div className="mobile-cluster-choices">
   {stations.length<count&&<p>{stations.length} listed of {count} stations. Zoom in or narrow your search for more results.</p>}
   {!stations.length&&<p>No matching prices in the current results.</p>}
   {[...stations].sort((a,b)=>a.price-b.price||(a.distance??Infinity)-(b.distance??Infinity)||a.id.localeCompare(b.id)).map(station=><article className="mobile-cluster-choice" key={station.id}>
    <button type="button" data-sound="station" className="cluster-station-select" onClick={()=>onSelect(station)}>
     <RetailerLogo brand={station.brand}/><span><strong>{station.name}</strong><small>{station.distance!=null?`${station.distance.toFixed(1)} miles straight-line`:'View station details'}</small></span><span className="cluster-station-price"><strong>{formatPrice(station.price)}</strong><small>p / litre</small></span>
    </button>
    <footer><button type="button" data-sound="station" onClick={()=>onSelect(station)}>View details</button>{!demo&&<a href={directionsUrl(station.latitude,station.longitude)} target="_blank" rel="noreferrer" aria-label={`Directions to ${station.name}`}><Navigation size={16}/> Directions</a>}</footer>
   </article>)}
  </div>
 </Overlay>;
}
