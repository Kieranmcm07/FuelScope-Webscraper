import { useEffect, useRef, useState } from 'react';
import { Expand, LocateFixed, RotateCcw } from 'lucide-react';
import L from 'leaflet';
import { formatPrice, type Location, type Station, type MapCluster, type Viewport } from '../types';
import { logoPath, retailerFor, badgeText } from '../brands';
import { clusterPoints } from '../mapClusters';
import {playSound,interactionSound} from '../sounds';
import { mapStyleConfig, type MapStyle } from '../mapStyles';

type Props = { stations: Station[]; location: Location | null; radius: number; selected: string | null; onSelect: (id: string,station?:Station) => void; clusters?:MapCluster[]; onViewport:(v:Viewport)=>void; onResetUK:()=>void; tileUrl: string; onLocate: () => void; locating: boolean; mapStyle:MapStyle; cartoKey:string };
export default function StationMap({ stations, location, radius, selected, onSelect, tileUrl, onLocate, locating, mapStyle, cartoKey, clusters, onViewport, onResetUK }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markerLayer = useRef<L.LayerGroup | null>(null);
  const [tileError, setTileError] = useState(false);
  const [ready, setReady] = useState(false);
  const select = useRef(onSelect); select.current = onSelect;
  const current = useRef({ stations, selected, clusters }); current.current = { stations, selected, clusters };
  const selectLatest=(record:Station)=>{const data=current.current;const latest=data.stations.find(s=>s.id===record.id)??data.clusters?.map(g=>g.station?.id===record.id?g.station:g.members.find(s=>s.id===record.id)).find(Boolean);select.current(record.id,latest??record);};
  const viewportChange=useRef(onViewport);viewportChange.current=onViewport;
  const lastDraw=useRef('');
  const draw = useRef<() => void>(() => {});

  useEffect(() => {
    if (!container.current) return;
    const instance = L.map(container.current, { zoomControl:false,attributionControl:false,zoomAnimation:false,zoomSnap:.5,zoomDelta:.5,wheelPxPerZoomLevel:100,minZoom:4,maxZoom:19,maxBounds:[[48.5,-11],[62.2,4]],maxBoundsViscosity:1,worldCopyJump:false }).fitBounds([[49.7,-8.5],[60.95,1.9]],{padding:[20,20]});
    L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(instance);
    L.control.zoom({ position: 'topright' }).addTo(instance);
    lastDraw.current='';markerLayer.current = L.layerGroup().addTo(instance); map.current = instance; setReady(true);
    const soundClick=(event:MouseEvent)=>interactionSound(event.target);container.current.addEventListener('click',soundClick,true);
    const resize = new ResizeObserver(() => instance.invalidateSize({ pan: false })); resize.observe(container.current);
    const redraw = () => draw.current(); instance.on('zoomend moveend', redraw);
    let timer:ReturnType<typeof setTimeout>;
    const report=()=>{clearTimeout(timer);timer=setTimeout(()=>{const b=instance.getBounds();viewportChange.current({south:Math.max(48,b.getSouth()),west:Math.max(-13,b.getWest()),north:Math.min(63,b.getNorth()),east:Math.min(6,b.getEast()),zoom:Math.floor(instance.getZoom())});},180);};
    instance.on('moveend',report);report();
    return () => { clearTimeout(timer);container.current?.removeEventListener('click',soundClick,true);resize.disconnect(); instance.remove(); map.current = null; };
  }, []);
  useEffect(() => {
    if (!map.current) return;
    setTileError(false);
    const instance=map.current,style=mapStyleConfig(mapStyle,cartoKey,tileUrl);
    let disposed=false,removeVector:(()=>void)|undefined,tiles:L.TileLayer|undefined;
    const fallback=()=>{if(disposed||tiles)return;removeVector?.();removeVector=undefined;instance.attributionControl.removeAttribution(style.attribution);
      const raster=mapStyleConfig('street','',tileUrl);tiles=L.tileLayer(raster.url,{noWrap:true,maxZoom:19,bounds:[[48,-13],[63,6]],attribution:raster.attribution}).addTo(instance);
      if(style.vector)setTileError(true);tiles.on('tileerror',()=>setTileError(true));
    };
    if(!style.vector)fallback();
    else {instance.attributionControl.addAttribution(style.attribution);void import('../vectorMap').then(({addVectorMap})=>{if(!disposed)try{removeVector=addVectorMap(instance,style.url,mapStyle==='amoled',fallback);}catch{fallback();}}).catch(fallback);}
    return()=>{disposed=true;removeVector?.();tiles?.remove();instance.attributionControl.removeAttribution(style.attribution);};
  }, [tileUrl, mapStyle, cartoKey, ready]);
  useEffect(() => {
    const instance = map.current;
    if (!instance || !location) return;
    const circle = L.circle([location.latitude, location.longitude], { radius: radius * 1609.344, color: '#3277df', weight: 1, fillOpacity: .025, dashArray: '4 7', interactive: false }).addTo(instance);
    const point = L.circleMarker([location.latitude, location.longitude], { radius: 6, color: '#fff', weight: 3, fillColor: '#2373e8', fillOpacity: 1 }).bindTooltip(location.name).addTo(instance);
    instance.fitBounds(circle.getBounds(), { paddingTopLeft: [28, 24], paddingBottomRight: [28, window.innerWidth < 768 ? instance.getSize().y * .44 : 28], maxZoom: 14, animate: false });
    return () => { circle.remove(); point.remove(); };
  }, [location, radius, ready]);

  draw.current = () => {
    const instance = map.current, layer = markerLayer.current;
    if (!instance || !layer) return;
    const { stations:items,selected:active,clusters:serverClusters }=current.current;
    const projected=items.filter(station=>instance.getBounds().pad(.15).contains([station.latitude,station.longitude])).map(station=>{const p=instance.project([station.latitude,station.longitude],instance.getZoom());return {id:station.id,station,x:p.x,y:p.y};});
    const groups:MapCluster[]=serverClusters??clusterPoints(projected,152,70).map((g,i)=>{
      const members=g.points.map(p=>p.station),point=instance.unproject([g.x,g.y],instance.getZoom()),bounds=L.latLngBounds(members.map(s=>[s.latitude,s.longitude] as [number,number]));
      return {id:String(i),count:members.length,latitude:point.lat,longitude:point.lng,price:Math.min(...members.map(s=>s.price)),station:members.length===1?members[0]:null,members,bounds:[[bounds.getSouth(),bounds.getWest()],[bounds.getNorth(),bounds.getEast()]]};
    });
    const signature=JSON.stringify([active,groups.map(g=>[g.id,g.count,g.latitude,g.longitude,g.price,g.station?.brand,g.members.map(s=>[s.id,s.price])])]);
    if(signature===lastDraw.current)return;lastDraw.current=signature;layer.clearLayers();
    const lowest=Math.min(...groups.map(g=>g.price));
    for(const group of groups){
      const single=group.count===1&&group.station,content=document.createElement('div');content.className='pin-content';
      if(single){const brand=retailerFor(single.brand);
        if(brand.logo){const logo=document.createElement('img');logo.src=logoPath(brand);logo.alt=brand.name;logo.width=32;logo.height=32;logo.onerror=()=>{logo.remove();const name=document.createElement('small');name.className='pin-brand-name';name.textContent=badgeText(brand);name.title=brand.name+' (retailer name badge)';content.prepend(name);};content.append(logo);}
        else{const name=document.createElement('small');name.className='pin-brand-name';name.textContent=badgeText(brand);name.title=brand.name+' (retailer name badge)';content.append(name);}
      }
      const label=document.createElement('span');label.textContent=single?formatPrice(group.price):`${group.count} stations`;
      content.append(label);if(!single){const low=document.createElement('small');low.textContent=`from ${formatPrice(group.price)}p`;content.append(low);}
      const selected=single?single.id===active:group.members.some(s=>s.id===active);
      const marker=L.marker([group.latitude,group.longitude],{title:single?`${single.name}: ${formatPrice(group.price)} pence per litre`:`${group.count} stations, lowest ${formatPrice(group.price)}p`,zIndexOffset:selected?1000:0,
        icon:L.divIcon({className:`price-pin ${single?'':'cluster-pin'} ${selected?'selected':''} ${group.price===lowest?'lowest-price':''}`,html:content,iconSize:[140,48],iconAnchor:[70,24]})}).addTo(layer);
      marker.on('click',()=>{playSound('pop');
        if(single){selectLatest(single);return;}
        const bounds=L.latLngBounds(group.bounds);
        if(instance.getZoom()<18){instance.fitBounds(bounds,{padding:[70,70],maxZoom:Math.min(19,instance.getZoom()+3)});}
        else{const choices=document.createElement('div');choices.className='cluster-choices';for(const s of group.members){const button=document.createElement('button');button.type='button';button.textContent=`${s.name} / ${formatPrice(s.price)}p/l`;button.onclick=()=>{instance.closePopup();selectLatest(s);};choices.append(button);}marker.bindPopup(choices,{maxHeight:220,minWidth:230}).openPopup();}
      });
    }
  };
  useEffect(() => { draw.current(); }, [stations, selected, clusters, ready]);
  useEffect(() => {
    const s = current.current.stations.find(s => s.id === selected);
    if (s && map.current) map.current.panTo([s.latitude, s.longitude], {animate:!matchMedia('(prefers-reduced-motion: reduce)').matches,duration:.4});
  }, [selected]);

  function fit() {
    if (stations.length && map.current) map.current.fitBounds(L.latLngBounds(stations.map(s => [s.latitude, s.longitude] as [number, number])), { paddingTopLeft: [55, 55], paddingBottomRight: [55, window.innerWidth < 768 ? map.current.getSize().y * .44 : 55], maxZoom: 15 });
  }
  return <div className="map-wrap">
    <div ref={container} className="station-map" role="region" aria-label="Interactive station price map"/>
    <div className="map-actions"><button className="icon-button" aria-label="Reset UK view" title="Reset UK view" onClick={()=>{onResetUK();map.current?.fitBounds([[49.7,-8.5],[60.95,1.9]],{padding:[20,20]});}}><RotateCcw size={20}/></button><button className="icon-button" aria-label="Fit all results on map" title="Fit results" onClick={fit} disabled={!stations.length}><Expand size={20}/></button><button className="icon-button" aria-label="Recenter on my current location" title="Use my current location" onClick={onLocate} disabled={locating}><LocateFixed size={20}/></button></div>
    <div className="map-unit">Prices in pence / litre</div>
    {tileError && <div className="map-error" role="status">Map style unavailable. Using standard streets where possible; station browsing remains available.</div>}
  </div>;
}
