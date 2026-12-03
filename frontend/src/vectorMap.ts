import {Map as GLMap,setWorkerUrl} from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import type L from 'leaflet';
import {cameraChanged,missingMapImage,type Camera} from './mapPerformance';
setWorkerUrl(workerUrl);
// Fixed viewport: never apply a second CSS zoom transform to the vector canvas.
// Leaflet remains the sole input/marker controller; GL draws only streets.
export function addVectorMap(map:L.Map,url:string,amoled:boolean,onFailure:()=>void) {
 const host=document.createElement('div');host.className='vector-basemap';map.getContainer().prepend(host);
 let gl:GLMap;
 try{gl=new GLMap({container:host,style:url,attributionControl:false,renderWorldCopies:false,interactive:false,trackResize:false,center:[map.getCenter().lng,map.getCenter().lat],zoom:map.getZoom()-1});}
 catch(error){host.remove();throw error;}
 let disposed=false,loaded=false,lastCamera:Camera|undefined,width=0,height=0;
 const sync=()=>{if(disposed)return;const c=map.getCenter(),next={lat:c.lat,lng:c.lng,zoom:map.getZoom()-1};if(cameraChanged(lastCamera,next)){lastCamera=next;gl.jumpTo({center:[c.lng,c.lat],zoom:next.zoom});}};
 const resize=()=>{if(disposed)return;const size=map.getSize();if(size.x!==width||size.y!==height){width=size.x;height=size.y;gl.resize();}sync();};
 map.on('move zoom',sync);map.on('resize',resize);
 gl.setMissingStyleImageResolver(id=>{if(gl.hasImage(id))return;const image=missingMapImage(id);if(image)gl.addImage(id,image);});
 const failed=()=>{if(!disposed)onFailure();};
 gl.on('webglcontextlost',failed);gl.on('error',()=>{if(!loaded)failed();});
 const timeout=setTimeout(failed,15000);
 gl.once('load',()=>{loaded=true;clearTimeout(timeout);resize();
   if(amoled)for(const item of gl.getStyle().layers){
     if(item.type==='background')gl.setPaintProperty(item.id,'background-color','#000');
     if(item.type==='symbol'&&item.layout?.['text-field']){gl.setPaintProperty(item.id,'text-color','#eef4ff');gl.setPaintProperty(item.id,'text-halo-color','#000');}
   }
 });
 return()=>{disposed=true;clearTimeout(timeout);map.off('move zoom',sync);map.off('resize',resize);gl.remove();host.remove();};
}
