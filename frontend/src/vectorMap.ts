import {Map as GLMap,setWorkerUrl} from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import type L from 'leaflet';
setWorkerUrl(workerUrl);
// Fixed viewport: never apply a second CSS zoom transform to the vector canvas.
// Leaflet remains the sole input/marker controller; GL draws only streets.
export function addVectorMap(map:L.Map,url:string,amoled:boolean,onFailure:()=>void) {
 const host=document.createElement('div');host.className='vector-basemap';map.getContainer().prepend(host);
 let gl:GLMap;
 try{gl=new GLMap({container:host,style:url,attributionControl:false,renderWorldCopies:false,interactive:false,trackResize:false,center:[map.getCenter().lng,map.getCenter().lat],zoom:map.getZoom()-1});}
 catch(error){host.remove();throw error;}
 let frame=0,disposed=false,loaded=false;
 const sync=()=>{frame=0;if(disposed)return;const c=map.getCenter();gl.resize();gl.jumpTo({center:[c.lng,c.lat],zoom:map.getZoom()-1});};
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(sync);};
 const observer=new ResizeObserver(schedule);observer.observe(map.getContainer());map.on('move zoom resize',schedule);
 gl.setMissingStyleImageResolver(id => {
  if (gl.hasImage(id)) return;

  const size = 16;
  const data = new Uint8Array(size * size * 4);

  if (id === 'circle-11') {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if ((x - 7.5) ** 2 + (y - 7.5) ** 2 < 25) {
          const i = (y * size + x) * 4;
          data.set([175, 188, 202, 255], i);
        }
      }
    }
  }

  // Missing decorative textures are transparent.
  gl.addImage(id, { width: size, height: size, data });
});
 const failed=()=>{if(!disposed)onFailure();};
 gl.on('webglcontextlost',failed);gl.on('error',()=>{if(!loaded)failed();});
 const timeout=setTimeout(failed,15000);
 gl.once('load',()=>{loaded=true;clearTimeout(timeout);schedule();
   if(amoled)for(const item of gl.getStyle().layers){
     if(item.type==='background')gl.setPaintProperty(item.id,'background-color','#000');
     if(item.type==='symbol'&&item.layout?.['text-field']){gl.setPaintProperty(item.id,'text-color','#eef4ff');gl.setPaintProperty(item.id,'text-halo-color','#000');}
   }
 });
 return()=>{disposed=true;clearTimeout(timeout);cancelAnimationFrame(frame);observer.disconnect();map.off('move zoom resize',schedule);gl.remove();host.remove();};
}
