import {useState,useSyncExternalStore} from 'react';
import {locationReport,subscribeLocation} from '../locationReading';
import {android} from '../platform';

export default function LocationHint(){
  const {access}=useSyncExternalStore(subscribeLocation,locationReport,locationReport);
  const [manual,setManual]=useState(false);
  if(!android||(access!=='Approximate'&&access!=='Denied'))return null;
  return <div className="small location-hint" role="status">
    {access==='Approximate'?'Android shared an approximate location. Distances may vary. Precise location is optional. ':'Location permission is off. '}
    {manual?'Open Android Settings → Apps → FuelScope → Permissions → Location.':
      <button type="button" className="text-button" onClick={()=>void android?.openLocationSettings().catch(()=>setManual(true))}>App settings → Permissions → Location</button>}
  </div>;
}
