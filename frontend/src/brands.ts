export type Retailer = { id: string; name: string; logo?: string };
export const retailers: (Retailer & { aliases: string[] })[] = [
  { id: 'bp', name: 'BP', aliases: ['bp', 'british petroleum'] },
  { id: 'shell', name: 'Shell', logo: 'shell', aliases: ['shell'] },
  { id: 'esso', name: 'Esso', logo: 'esso', aliases: ['esso', 'exxonmobil'] },
  { id: 'tesco', name: 'Tesco', logo: 'tesco', aliases: ['tesco'] },
  { id: 'asda', name: 'Asda', logo: 'asda', aliases: ['asda'] },
  { id: 'morrisons', name: 'Morrisons', aliases: ['morrisons', 'morrison', 'wm morrison'] },
  { id: 'sainsburys', name: "Sainsbury's", logo: 'sainsburys', aliases: ['sainsburys', 'sainsbury'] },
  { id: 'jet', name: 'Jet', logo: 'jet', aliases: ['jet'] },
  { id: 'texaco', name: 'Texaco', logo: 'texaco', aliases: ['texaco'] },
  { id: 'gulf', name: 'Gulf', logo: 'gulf', aliases: ['gulf'] },
  { id: 'murco', name: 'Murco', aliases: ['murco'] },
  { id: 'applegreen', name: 'Applegreen', aliases: ['applegreen', 'apple green'] },
  { id: 'costco', logo:'costco', name: 'Costco', aliases: ['costco'] },
  { id: 'valero', name: 'Valero', aliases: ['valero'] },
  { id: 'harvest', name: 'Harvest Energy', aliases: ['harvest energy'] },
  { id: 'central', name: 'Central Convenience', aliases: ['central convenience'] },
  { id: 'circlek', logo:'circlek', name: 'Circle K', aliases: ['circle k', 'circlek'] },
  { id: 'coop', name: 'Co-op', logo:'coop', aliases: ['co op', 'coop', 'co operative', 'cooperative', 'co operative group', 'the co operative'] },
  { id: 'eg', name: 'EG On the Move', aliases: ['eg on the move', 'eg onthemove', 'egotm'] },
  { id: 'emo', name: 'Emo', aliases: ['emo', 'emo oil'] },
  { id: 'essar', name: 'Essar', aliases: ['essar'] },
  { id: 'gleaner', name: 'Gleaner', aliases: ['gleaner'] },
  { id: 'go', name: 'Go', aliases: ['go'] },
  { id: 'highland', name: 'Highland Fuels', aliases: ['highland fuels'] },
  { id: 'maxol', name: 'Maxol', aliases: ['maxol'] },
  { id: 'pace', name: 'Pace', aliases: ['pace'] },
  { id: 'solo', name: 'Solo', aliases: ['solo'] },
  { id: 'spar', name: 'Spar', aliases: ['spar'] },
  { id: 'totalenergies', logo:'totalenergies', name: 'TotalEnergies', aliases: ['totalenergies', 'total energies'] },
  { id: 'welcomebreak', name: 'Welcome Break', aliases: ['welcome break'] },
  { id: 'independent', name: 'Independent', aliases: ['unbranded', 'independent'] },
];
const normalise = (s: string) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export function retailerFor(brand: string): Retailer {
  const value = ` ${normalise(brand)} `;
  if(/\b(lincolnshire|midcounties|central england|southern|scotmid|east of england|heart of england)\b/.test(value)&&/\b(co op|coop|co operative|cooperative)\b/.test(value))return {id:'generic',name:brand};
  // Use only the supplied brand, never infer a retailer from an operator or station name.
  const matches = retailers.filter(r => r.aliases.some(a => value.includes(` ${a} `)));
  // Ambiguous multi-brand strings stay neutral. Never guess from the station name.
  return matches.length === 1 ? matches[0] : { id: 'generic', name: brand || 'Independent' };
}
export const logoPath = (brand: Retailer) => brand.logo ? `/assets/brands/${brand.logo}.svg` : '/assets/brands/fuel-pump.svg';

// Neutral text identifiers, not reconstructed retailer logos.
export function badgeText(brand:Retailer){
 const known:Record<string,string>={bp:'BP',morrisons:'MOR',eg:'EG',independent:'IND',applegreen:'APP',welcomebreak:'WB',central:'CC',highland:'HF'};
 return known[brand.id]??(brand.name.length<=4?brand.name.toUpperCase():brand.name.replace(/[^a-z0-9 ]/gi,'').split(/\s+/).map(w=>w[0]).join('').slice(0,3).toUpperCase()||'FUEL');
}
