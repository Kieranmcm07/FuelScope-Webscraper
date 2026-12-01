import {maplibreGL} from '@maplibre/maplibre-gl-leaflet';
import {setWorkerUrl} from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import type L from 'leaflet';
setWorkerUrl(workerUrl);
export function addVectorMap(map:L.Map,url:string,amoled:boolean,onFailure:()=>void) {
  const layer=maplibreGL({style:url,attributionControl:false,renderWorldCopies:false,interactive:false});
  try{layer.addTo(map);}catch(error){layer.remove();throw error;}
  const gl=layer.getMaplibreMap();
  gl.on('error',onFailure);
  gl.on('webglcontextlost',onFailure);
  const timeout=setTimeout(onFailure,12000);
  gl.once('load',()=>{
    clearTimeout(timeout);
    if(amoled)for(const item of gl.getStyle().layers){
      if(item.type==='background')gl.setPaintProperty(item.id,'background-color','#000000');
      if(item.type==='symbol'&&item.layout?.['text-field']){gl.setPaintProperty(item.id,'text-color','#f4f8ff');gl.setPaintProperty(item.id,'text-halo-color','#000000');}
      if(item.type==='line'&&/road|highway|transportation/.test(item.id))gl.setPaintProperty(item.id,'line-color','#9eb8d2');
    }
  });
  return ()=>{clearTimeout(timeout);gl.off('error',onFailure);gl.off('webglcontextlost',onFailure);layer.remove();};
}
