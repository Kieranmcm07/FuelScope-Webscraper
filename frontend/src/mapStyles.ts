export type MapStyle = 'street' | 'light' | 'dark';
const osmAttribution = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors';
export function mapStyleConfig(style: MapStyle, publicKey = '', streetUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png') {
  if (style !== 'street' && publicKey.trim()) return {
    url:`https://basemaps.cartocdn.com/${style === 'dark' ? 'dark_all' : 'light_all'}/{z}/{x}/{y}.png?key=${encodeURIComponent(publicKey.trim())}`,
    attribution:osmAttribution+' &copy; <a href="https://carto.com/attributions" target="_blank">CARTO</a>',
    name:style === 'dark' ? 'Dark Matter' : 'Positron',
  };
  return {url:streetUrl,attribution:osmAttribution,name:'OpenStreetMap streets'};
}
