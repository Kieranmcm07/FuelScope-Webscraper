import L from 'leaflet';
import {mapStyleConfig,type MapStyle} from './mapStyles';

export function installBasemap(instance:L.Map,mapStyle:MapStyle,cartoKey:string,tileUrl:string,setTileError:(failed:boolean)=>void){
    const style=mapStyleConfig(mapStyle,cartoKey,tileUrl);
    let disposed=false,removeVector:(()=>void)|undefined,tiles:L.TileLayer|undefined;
    let missed=false;
    const recover=()=>{
      if(!missed||!tiles||document.hidden||!navigator.onLine)return;
      missed=false;
      if(!style.vector)setTileError(false);
      tiles.redraw();
    };
    window.addEventListener('online',recover);
    document.addEventListener('visibilitychange',recover);
    const fallback=()=>{if(disposed||tiles)return;removeVector?.();removeVector=undefined;instance.attributionControl.removeAttribution(style.attribution);
      const raster=mapStyleConfig('street','',tileUrl);tiles=L.tileLayer(raster.url,{noWrap:true,maxZoom:19,bounds:[[48,-13],[63,6]],attribution:raster.attribution}).addTo(instance);
      if(style.vector)setTileError(true);
      tiles.on('tileerror',()=>{missed=true;setTileError(true);});
    };
    if(!style.vector)fallback();
    else {instance.attributionControl.addAttribution(style.attribution);void import('./vectorMap').then(({addVectorMap})=>{if(!disposed)try{removeVector=addVectorMap(instance,style.url,mapStyle==='amoled',fallback);}catch{fallback();}}).catch(fallback);}
    return()=>{
      window.removeEventListener('online',recover);
      document.removeEventListener('visibilitychange',recover);
      disposed=true;removeVector?.();tiles?.remove();instance.attributionControl.removeAttribution(style.attribution);};
}
