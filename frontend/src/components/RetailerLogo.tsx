import { logoPath, retailerFor } from '../brands';

export default function RetailerLogo({ brand }: { brand: string }) {
  const retailer = retailerFor(brand);
  return <span className="retailer-logo" title={retailer.name}>{retailer.logo ? <img src={logoPath(retailer)} alt={retailer.name} width="40" height="40" onError={e => {e.currentTarget.hidden=true; e.currentTarget.parentElement?.setAttribute('data-fallback',retailer.name);}}/> : <span className="retailer-wordmark">{retailer.name}</span>}</span>;
}
