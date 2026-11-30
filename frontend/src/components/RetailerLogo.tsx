import { logoPath, retailerFor } from '../brands';

export default function RetailerLogo({ brand }: { brand: string }) {
  const retailer = retailerFor(brand);
  return <span className="retailer-logo"><img src={logoPath(retailer)} alt={retailer.name} width="36" height="36" onError={e => { if(!e.currentTarget.src.endsWith('/fuel-pump.svg')) e.currentTarget.src = '/assets/brands/fuel-pump.svg'; }}/></span>;
}
