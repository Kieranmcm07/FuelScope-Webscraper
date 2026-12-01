export type MapStyle = 'auto'|'street'|'light'|'dark'|'amoled';
export const osmAttribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors';
export const vectorAttribution='<a href="https://openfreemap.org/" target="_blank">OpenFreeMap</a> &copy; <a href="https://openmaptiles.org/" target="_blank">OpenMapTiles</a> '+osmAttribution;
export function mapStyleConfig(style:MapStyle,_unusedKey='',streetUrl='https://tile.openstreetmap.org/{z}/{x}/{y}.png') {
  if(style==='street')return {url:streetUrl,attribution:osmAttribution,name:'OpenStreetMap streets',vector:false};
  return {url:`https://tiles.openfreemap.org/styles/${style==='dark'||style==='amoled'?'dark':'liberty'}`,attribution:vectorAttribution,name:style==='amoled'?'High contrast':style==='dark'?'OpenFreeMap dark':'OpenFreeMap light',vector:true};
}
