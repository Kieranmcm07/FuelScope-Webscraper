import {haptic} from '../haptics';
import {useEffect,useRef,useState} from 'react';
import L from 'leaflet';
import {installBasemap} from '../basemap';
import type {MapStyle} from '../mapStyles';
import {installMapZoom} from '../mapZoom';
import {formatPrice,fuelName,type Fuel} from '../types';
import type {Point,Geometry,Site} from '../routeGeometry';
import {playSound} from '../sounds';

type Props={route:Geometry|null;start:Point;end:Point;stations:Site[];selected?:Site|null;
  fuel:Fuel;style:MapStyle;tileUrl:string;choose?:(id:string)=>void};
const latLng=(p:Point)=>L.latLng(p.latitude,p.longitude);

export default function JourneyMap({route,start,end,stations,selected,fuel,style,tileUrl,choose}:Props){
  const host=useRef<HTMLDivElement>(null),map=useRef<L.Map|null>(null),frame=useRef(()=>{});
  const [failed,setFailed]=useState(false);
  const onPick=useRef(choose);onPick.current=choose;
  useEffect(()=>{
    const element=host.current!;
    const instance=L.map(element,{zoomAnimation:false,scrollWheelZoom:false,zoomControl:false,
      attributionControl:false,minZoom:4,maxZoom:19,zoomSnap:0,maxBounds:[[48.5,-11],[62.2,4]],preferCanvas:true});
    map.current=instance;
    L.control.attribution({prefix:false}).addTo(instance);
    const points=route?route.points.map(latLng):[latLng(start),latLng(end)];
    const bounds=L.latLngBounds(points);
    frame.current=()=>instance.fitBounds(bounds,{padding:[28,28],maxZoom:14,animate:false});
    frame.current();
    const zoom=installMapZoom(instance);
    setFailed(false);
    const dispose=installBasemap(instance,style,'',tileUrl,setFailed);
    if(route){
      L.polyline(points,{weight:7,color:'#fff',opacity:.85,interactive:false}).addTo(instance);
      L.polyline(points,{weight:4,color:'#2268cd',interactive:false}).addTo(instance);
    }
    for(const [position,letter,title] of [[start,'A','Departure'],[end,'B','Destination']] as const){
      const icon=L.divIcon({className:'journey-endpoint',html:letter,iconSize:[26,26]});
      L.marker(latLng(position),{icon,title,keyboard:false,interactive:false}).addTo(instance);
    }
    const resize=new ResizeObserver(()=>instance.invalidateSize({pan:false}));
    resize.observe(element);
    return ()=>{resize.disconnect();zoom.dispose();dispose();instance.remove();map.current=null;};
  },[start,end,route,style,tileUrl]);
  useEffect(()=>{
    const instance=map.current!;
    const layer=L.layerGroup().addTo(instance);
    const draw=()=>{
      layer.clearLayers();
      const bounds=instance.getBounds().pad(.1);
      for(const s of stations){
        if(!bounds.contains(latLng(s)))continue;
        const active=selected?.id===s.id;
        const dot=L.circleMarker(latLng(s),{radius:active?10:6,color:'#17283a',weight:2,fillOpacity:1,
          fillColor:active?'#ffca53':'#f7fbff',bubblingMouseEvents:false}).addTo(layer);
        const tip=document.createElement('span');
        tip.textContent=s.name+' · '+formatPrice(s.price)+'p/l'+(s.price_warning?' · Check price':'');
        if(active){
          tip.textContent=formatPrice(s.price)+'p/l'+(s.price_warning?' · Check price':'');
          dot.bindTooltip(tip,{permanent:true,direction:'top',offset:[0,-12]});
        }else dot.bindTooltip(tip);
        if(onPick.current)dot.on('click',()=>{haptic('interaction');playSound('station');onPick.current?.(s.id);});
      }
    };
    draw();instance.on('moveend',draw);
    return ()=>{instance.off('moveend',draw);layer.remove();};
  },[stations,selected,route,start,end,style,tileUrl]);
  return <div className="route-preview">
    <div ref={host} className="journey-map" role="region" aria-label="Journey map with departure A and destination B"/>
    <div className="route-actions">
      <button className="secondary" aria-label="Zoom out on journey" onClick={()=>map.current?.zoomOut(1,{animate:false})}>−</button>
      <button className="secondary" onClick={()=>frame.current()}>Fit journey</button>
      <button className="secondary" aria-label="Zoom in on journey" onClick={()=>map.current?.zoomIn(1,{animate:false})}>+</button>
      {selected&&<button className="text-button" onClick={()=>map.current?.setView(latLng(selected),15,{animate:false})}>Locate stop</button>}
    </div>
    <small>{fuelName[fuel]} · A departure · B destination · white stations · gold selection. {route?'Blue shows the imported geometry.':'No driving route calculated.'}</small>
    {failed&&<small role="status">Map tiles may be unavailable. Station information is still listed below.</small>}
  </div>;
}
