import { logoPath, retailerFor } from '../brands';

export default function RetailerLogo({ brand }: { brand: string }) {
  const retailer = retailerFor(brand);
  return <span className="retailer-logo"><img src={logoPath(retailer)} alt={retailer.name} width="44" height="32" onError={e => { e.currentTarget.onerror = null; e.currentTarget.src = '/assets/brands/fuel-pump.svg'; }}/></span>;
}
