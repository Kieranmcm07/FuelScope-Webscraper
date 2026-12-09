import Disclosure from './Disclosure';
import {retailerFor} from '../brands';
import {emptyStationFilters,type StationFilters as Filters} from '../stationFilters';
import type {Station} from '../types';

export default function StationFilters({value,onChange,stations,available}:{value:Filters;onChange:(f:Filters)=>void;stations:Station[];available:boolean}){
 const retailers=[...new Set([...value.retailers,...stations.map(s=>retailerFor(s.brand).name)])].sort(),amenities=[...new Set([...value.amenities,...stations.flatMap(s=>s.amenities)])].sort();
 const toggle=(key:'retailers'|'amenities',item:string)=>onChange({...value,[key]:value[key].includes(item)?value[key].filter(x=>x!==item):[...value[key],item]});
 return <section className="personal-panel"><p>Filters apply to your complete nearby or saved-station results, map and comparison estimates. National averages and price alerts remain unfiltered.</p>
 {!available&&<p className="data-warning">Search a town or postcode, use your location, or open Saved to apply filters. National map clusters are not filtered from partial samples.</p>}
 <div className="personal-fields">{([['maxPrice','Maximum price (p/l)'],['minDistance','Minimum straight-line miles'],['maxDistance','Maximum straight-line miles']] as const).map(([key,label])=><label key={key}>{label}<input type="number" min="0" step="any" value={value[key]} onChange={e=>onChange({...value,[key]:e.target.value})}/></label>)}</div>
 {value.minDistance!==''&&value.maxDistance!==''&&Number(value.minDistance)>Number(value.maxDistance)&&<p role="alert">Minimum distance exceeds maximum. No stations can match.</p>}
 <div className="filter-checks">{([['openNow','Open now, according to reported usual hours'],['allDay','Reported 24 hours, every day'],['savedOnly','Saved stations only']] as const).map(([key,label])=><label key={key}><input type="checkbox" checked={value[key]} onChange={e=>onChange({...value,[key]:e.target.checked})}/>{label}</label>)}</div>
 <Disclosure className="personal-details" title={<>Retailers ({value.retailers.length} selected)</>}><div className="filter-checks">{retailers.map(name=><label key={name}><input type="checkbox" checked={value.retailers.includes(name)} onChange={()=>toggle('retailers',name)}/>{name}</label>)}</div></Disclosure>
 <Disclosure className="personal-details" title={<>Reported amenities ({value.amenities.length} selected)</>}><div className="filter-checks">{amenities.map(name=><label key={name}><input type="checkbox" checked={value.amenities.includes(name)} onChange={()=>toggle('amenities',name)}/>{name.replaceAll('_',' ')}</label>)}</div>{!amenities.length&&<p>No amenities reported in these results.</p>}</Disclosure>
 <p className="calc-note">Opening hours are reported schedules, not guaranteed real-time availability. Holiday hours can differ; unknown hours do not match Open now. Distance filters exclude unknown distances. Motorway classification is not available in the supplied station model, so it is not guessed.</p>
 <button className="secondary" onClick={()=>onChange({...emptyStationFilters})}>Reset filters</button>
 </section>;
}
