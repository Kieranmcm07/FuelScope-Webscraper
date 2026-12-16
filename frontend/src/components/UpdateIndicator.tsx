import {useEffect,useState,useSyncExternalStore} from 'react';
import {playSound} from '../sounds';
import {updateFeed} from '../updateStatus';

function useOffer(){
  return useSyncExternalStore(updateFeed.subscribe,updateFeed.offer,()=>undefined);
}
export function UpdateBadge({label=false}:{label?:boolean}){
  const offer=useOffer();
  if(!offer)return null;
  return label?<small className="apk-version">Update available · {offer.version}</small>
    :<span className="apk-dot"><span className="sr-only"> · Software update available</span></span>;
}
export function UpdateNotice(){
  const offer=useOffer();
  const [version,setVersion]=useState('');
  useEffect(()=>{
    if(!offer)setVersion('');
    else if(updateFeed.announce()){setVersion(offer.version);playSound('update');}
  },[offer]);
  return <div role="status" aria-atomic="true">
    {offer && version===offer.version && <p className="apk-notice">FuelScope {version} is available. Open Help &amp; About to review the update.</p>}
  </div>;
}
