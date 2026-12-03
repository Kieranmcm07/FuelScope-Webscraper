import type L from 'leaflet';
import {zoomStep} from './mapPerformance';
/** Animate the one Leaflet camera; GL follows the same fractional zoom. No CSS canvas scaling. */
export function installMapZoom(map:L.Map){
 let frame=0,target=map.getZoom(),last=0,anchor:L.LatLng|undefined,point:L.Point|undefined;
 const stop=()=>{cancelAnimationFrame(frame);frame=0;target=map.getZoom();};
 const run=(now:number)=>{
  const zoom=zoomStep(map.getZoom(),target,now-last);last=now;
  const center=anchor&&point?map.unproject(map.project(anchor,zoom).subtract(point.subtract(map.getSize().divideBy(2))),zoom):map.getCenter();
  map.setView(center,zoom,{animate:false});
  if(zoom!==target)frame=requestAnimationFrame(run);else frame=0;
 };
 const change=(delta:number,event?:WheelEvent)=>{
  if(event){point=map.mouseEventToContainerPoint(event);anchor=map.containerPointToLatLng(point);}else{point=undefined;anchor=undefined;}
  target=Math.max(map.getMinZoom(),Math.min(map.getMaxZoom(),(frame?target:map.getZoom())+delta));
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){map.setView(map.getCenter(),target,{animate:false});return;}
  if(!frame){last=performance.now();frame=requestAnimationFrame(run);}
 };
 const wheel=(event:WheelEvent)=>{if((event.target as Element).closest('.leaflet-control,.leaflet-popup'))return;event.preventDefault();change(Math.max(-.7,Math.min(.7,-event.deltaY*(event.deltaMode===1?16:1)/240)),event);};
 const container=map.getContainer();container.addEventListener('wheel',wheel,{passive:false});container.addEventListener('pointerdown',stop);map.on('unload',stop);
 return {change,stop,dispose:()=>{stop();container.removeEventListener('wheel',wheel);container.removeEventListener('pointerdown',stop);map.off('unload',stop);}};
}
