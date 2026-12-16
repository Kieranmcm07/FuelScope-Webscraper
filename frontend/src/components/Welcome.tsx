import {android} from '../platform';
import {LocateFixed,Search,Navigation} from 'lucide-react';
export default function Welcome({onLocate,onSearch,onBrowse}:{onLocate:()=>void;onSearch:()=>void;onBrowse:()=>void}){
 return <section className="welcome-panel">
  <h2>Find cheaper fuel near you</h2>
  <p>FuelScope is free, independent and advertisement-free. No account needed.</p>
  {android&&<p className="small">Your Android records are separate from your browser. To transfer them, use a FuelScope backup under Settings → Personal data.</p>}
  <ol><li>Choose your town or postcode, or use your location.</li><li>Select Unleaded (E10), Super (E5) or Diesel.</li><li>Compare prices and tap Directions to get there.</li></ol>
  <div className="welcome-actions"><button className="primary" data-sound="none" onClick={onLocate}><LocateFixed size={20}/>Use my location</button><button className="secondary" onClick={onSearch}><Search size={20}/>Search town or postcode</button><button className="text-button" onClick={onBrowse}><Navigation size={18}/>Browse the UK map</button></div>
  <p className="small">Location is optional. Driving Mode also requests a fix when opened. Find this guide in More → Help &amp; About.</p>
 </section>;
}
