import L from 'leaflet';
import {mapStyleConfig,type MapStyle} from './mapStyles';

export function installBasemap(instance:L.Map,mapStyle:MapStyle,cartoKey:string,tileUrl:string,setTileError:(failed:boolean)=>void){
    const style=mapStyleConfig(mapStyle,cartoKey,tileUrl);
    let disposed=false,removeVector:(()=>void)|undefined,tiles:L.TileLayer|undefined;
    const fallback=()=>{if(disposed||tiles)return;removeVector?.();removeVector=undefined;instance.attributionControl.removeAttribution(style.attribution);
      const raster=mapStyleConfig('street','',tileUrl);tiles=L.tileLayer(raster.url,{noWrap:true,maxZoom:19,bounds:[[48,-13],[63,6]],attribution:raster.attribution}).addTo(instance);
      if(style.vector)setTileError(true);tiles.on('tileerror',()=>setTileError(true));
    };
    if(!style.vector)fallback();
    else {instance.attributionControl.addAttribution(style.attribution);void import('./vectorMap').then(({addVectorMap})=>{if(!disposed)try{removeVector=addVectorMap(instance,style.url,mapStyle==='amoled',fallback);}catch{fallback();}}).catch(fallback);}
    return()=>{disposed=true;removeVector?.();tiles?.remove();instance.attributionControl.removeAttribution(style.attribution);};
}
