import { Fuel, LocateFixed, MapPin, Search } from 'lucide-react';

export default function LocationWelcome({ locating, onLocate, onSearch, demo, onDemo }: { locating: boolean; onLocate: ()=>void; onSearch: ()=>void; demo: boolean; onDemo: ()=>void }) {
  return <section className="location-welcome"><div className="welcome-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><span className="art-pump"><Fuel size={48}/></span><span className="art-pin"><MapPin size={22}/></span><span className="art-search"><Search size={20}/></span></div>
    <div className="welcome-copy"><span className="section-kicker">YOUR NEXT STOP STARTS HERE</span><h2>Where are you filling up?</h2><p>Choose an area to compare nearby fuel prices. We haven’t detected your location or assumed a city.</p>
      <div className="welcome-actions"><button className="primary" onClick={onLocate} disabled={locating}><LocateFixed size={18}/>{locating?'Finding your location…':'Use my location'}</button><button className="secondary" onClick={onSearch}>Search a town or postcode</button></div>
      <small>Your browser will ask before sharing your location. You can always search manually.</small>
      {demo && <button className="demo-explore" onClick={onDemo}>Explore the Manchester demo instead</button>}
    </div></section>;
}
