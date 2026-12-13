import {useState} from 'react';
import {Fuel} from 'lucide-react';
import {logoPath,retailerFor,badgeText} from '../brands';
export default function RetailerLogo({brand}:{brand:string}){
 const retailer=retailerFor(brand),source=logoPath(retailer),[failed,setFailed]=useState('');
 const hasLogo=retailer.logo&&failed!==source;
 return <span className={`retailer-logo ${hasLogo?'':'retailer-fallback'}`} title={hasLogo?retailer.name:`${retailer.name} / retailer name badge`}>
 {hasLogo?<img loading="lazy" decoding="async" src={source} alt={retailer.name} width="40" height="40" onError={()=>setFailed(source)}/>:<span role="img" aria-label={retailer.name} className="retailer-badge"><strong>{badgeText(retailer)}</strong><Fuel size={9} aria-hidden="true"/></span>}
 </span>;
}
