export type Retailer = { id: string; name: string; logo?: string };
const retailers: (Retailer & { aliases: string[] })[] = [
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
  { id: 'costco', name: 'Costco', aliases: ['costco'] },
  { id: 'valero', name: 'Valero', aliases: ['valero'] },
  { id: 'harvest', name: 'Harvest Energy', aliases: ['harvest energy'] },
  { id: 'independent', name: 'Independent', aliases: ['unbranded', 'independent'] },
];
const normalise = (s: string) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export function retailerFor(brand: string): Retailer {
  const value = ` ${normalise(brand)} `;
  // Use only the supplied brand, never infer a retailer from an operator or station name.
  return retailers.find(r => r.aliases.some(a => value.includes(` ${a} `))) ?? { id: 'generic', name: brand || 'Independent' };
}
export const logoPath = (brand: Retailer) => brand.logo ? `/assets/brands/${brand.logo}.svg` : '/assets/brands/fuel-pump.svg';
