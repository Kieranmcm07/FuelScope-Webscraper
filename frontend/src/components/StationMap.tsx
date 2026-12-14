import { lazy, Suspense, memo, useEffect, useRef, useState } from 'react';
import { Expand, LocateFixed, RotateCcw, Plus, Minus } from 'lucide-react';
import L from 'leaflet';
import {directionsUrl} from '../recommendations';
import {mobileQuery,mapInsets} from '../mobileLayout';
import MobileMapTools from './MobileMapTools';
import ClusterChoices from './ClusterChoices';
import {markerKey} from '../mapPerformance';
import {installMapZoom} from '../mapZoom';
import { priceWarning, formatPrice, type Fuel, type Location, type Station, type MapCluster, type Viewport } from '../types';
import { logoPath, retailerFor, badgeText } from '../brands';
import { clusterPoints,declutterServerClusters,markerDimensions,localMarkerDimensions,clusterNearbyPoints,localFocusStations,immediateClusterChoices } from '../mapClusters';
import {playSound,interactionSound} from '../sounds';
import { mapStyleConfig, type MapStyle } from '../mapStyles';

const Heatmap=lazy(()=>import('./Heatmap').catch(()=>({
  default:()=> <span className="heat-key" role="status">Heatmap unavailable. Reload when online.</span>
})));

type Props = { fuel:Fuel; viewport:Viewport; resultsReady?:boolean; demo?:boolean; stations: Station[]; location: Location | null; radius: number; selected: string | null; onSelect: (id: string,station?:Station) => void; clusters?:MapCluster[]; onViewport:(v:Viewport)=>void; onResetUK:()=>void; tileUrl: string; onLocate: () => void; locating: boolean; mapStyle:MapStyle; cartoKey:string };
function StationMap({ fuel, viewport, resultsReady=false, demo=false, stations, location, radius, selected, onSelect, tileUrl, onLocate, locating, mapStyle, cartoKey, clusters, onViewport, onResetUK }: Props) {
  const [compact,setCompact]=useState(()=>matchMedia(mobileQuery).matches);
  useEffect(()=>{const media=matchMedia(mobileQuery);const update=()=>setCompact(media.matches);media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markerLayer = useRef<L.LayerGroup | null>(null);
  const [heat,setHeat]=useState(false);
  const [tileError, setTileError] = useState(false);
  const [choices,setChoices]=useState<{ids:string[];count:number}|null>(null);
  const choiceRecords=choices?[...stations,...(clusters??[]).flatMap(g=>g.station?[g.station]:g.members)]:[];
  const choiceStations=choices?choices.ids.map(id=>choiceRecords.find(s=>s.id===id)).filter((s):s is Station=>!!s):[];
  useEffect(()=>{setChoices(null);map.current?.closePopup();},[location]);
  const [ready, setReady] = useState(false);
  const select = useRef(onSelect); select.current = onSelect;
  const current = useRef({ stations, selected, clusters, compact, local:!!location, demo }); current.current = { stations, selected, clusters, compact, local:!!location, demo };
  const selectLatest=(record:Station)=>{const data=current.current;const latest=data.stations.find(s=>s.id===record.id)??data.clusters?.map(g=>g.station?.id===record.id?g.station:g.members.find(s=>s.id===record.id)).find(Boolean);select.current(record.id,latest??record);};
  const viewportChange=useRef(onViewport);viewportChange.current=onViewport;
  const markers=useRef(new Map<string,{marker:L.Marker;group:MapCluster;signature:string;selected:boolean;lowest:boolean}>());
  const zoomControl=useRef<ReturnType<typeof installMapZoom>|null>(null);
  const focusedSearch=useRef(''),manualCamera=useRef(false);
  const draw = useRef<() => void>(() => {});

  useEffect(() => {
    if (!container.current) return;
    const instance = L.map(container.current, { zoomControl:false,attributionControl:false,zoomAnimation:false,zoomSnap:0,zoomDelta:.5,scrollWheelZoom:false,minZoom:4,maxZoom:19,maxBounds:[[48.5,-11],[62.2,4]],maxBoundsViscosity:1,worldCopyJump:false }).fitBounds([[49.7,-8.5],[60.95,1.9]],{padding:[20,20]});
    L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(instance);
    zoomControl.current=installMapZoom(instance);
    markers.current.clear();markerLayer.current = L.layerGroup().addTo(instance); map.current = instance; setReady(true);
    const soundClick=(event:MouseEvent)=>interactionSound(event.target,event);container.current.addEventListener('click',soundClick,true);
    const resize = new ResizeObserver(() => instance.invalidateSize({ pan: false })); resize.observe(container.current);
    let drawTimer:ReturnType<typeof setTimeout>;const redraw=()=>{clearTimeout(drawTimer);drawTimer=setTimeout(()=>draw.current(),100);};instance.on('zoomend moveend',redraw);
    let timer:ReturnType<typeof setTimeout>;
    const report=()=>{clearTimeout(timer);timer=setTimeout(()=>{const b=instance.getBounds();viewportChange.current({south:Math.max(48,b.getSouth()),west:Math.max(-13,b.getWest()),north:Math.min(63,b.getNorth()),east:Math.min(6,b.getEast()),zoom:Math.floor(instance.getZoom())});},180);};
    instance.on('moveend',report);instance.on('dragstart',()=>{manualCamera.current=true;});report();
    return () => { clearTimeout(timer);clearTimeout(drawTimer);zoomControl.current?.dispose();markers.current.clear();container.current?.removeEventListener('click',soundClick,true);resize.disconnect(); instance.remove(); map.current = null; };
  }, []);
  useEffect(() => {
    if (!ready||!map.current) return;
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
    manualCamera.current=false;focusedSearch.current='';
    return () => { circle.remove(); point.remove(); };
  }, [location, radius, ready]);

  useEffect(()=>{
    if(!location){focusedSearch.current='';return;}
    const instance=map.current,key=JSON.stringify([location.latitude,location.longitude,radius]);
    if(!instance||!resultsReady||focusedSearch.current===key)return;
    if(manualCamera.current){focusedSearch.current=key;return;}
    const origin=L.latLng(location.latitude,location.longitude),nearby=localFocusStations(stations);
    const bounds=nearby.length?L.latLngBounds([origin,...nearby.map(s=>L.latLng(s.latitude,s.longitude))]):origin.toBounds(radius*1609.344*2);
    const frame=requestAnimationFrame(()=>{focusedSearch.current=key;zoomControl.current?.stop();instance.fitBounds(bounds,{...cameraPadding(instance,28,true),maxZoom:15,animate:false});});
    return()=>cancelAnimationFrame(frame);
  },[location,radius,ready,resultsReady,stations]);

  function cameraPadding(instance:L.Map,desktop=28,initial=false){
    if(!matchMedia(mobileQuery).matches)return {paddingTopLeft:L.point(desktop,desktop),paddingBottomRight:L.point(desktop,desktop)};
    const rect=instance.getContainer().getBoundingClientRect(),workspace=instance.getContainer().closest('.search-workspace');
    const controls=workspace?.querySelector('.search-controls')?.getBoundingClientRect(),pane=workspace?.querySelector<HTMLElement>('.station-pane'),sheet=pane?.getBoundingClientRect();
    let sheetTop=sheet?sheet.top-rect.top:rect.height-74;
    if(initial&&pane){const target=Number.parseFloat(getComputedStyle(pane).getPropertyValue('--sheet-visible'));if(Number.isFinite(target))sheetTop=rect.height-target-10;
    }
    const insets=mapInsets(rect.height,controls?controls.bottom-rect.top:114,sheetTop);
    return {paddingTopLeft:L.point(20,insets.top),paddingBottomRight:L.point(64,insets.bottom)};
  }
  draw.current = () => {
    const instance = map.current, layer = markerLayer.current;
    if (!instance || !layer || heat) return;
    const { stations:items,selected:active,clusters:serverClusters,compact:small,local }=current.current;
    const visibleBounds=instance.getBounds().pad(.15);
    const projected=serverClusters?[]:items.filter(station=>visibleBounds.contains([station.latitude,station.longitude])).map(station=>{const p=instance.project([station.latitude,station.longitude],instance.getZoom());return {id:station.id,station,x:p.x,y:p.y};});
    // Always reserve the actual logo-and-price footprint, including at local low zoom.
    const priceOnly=false;
    const dimensions=local?localMarkerDimensions(true,small,instance.getZoom()):markerDimensions(small);
    const groups:MapCluster[]=serverClusters?declutterServerClusters(serverClusters,(lat,lng)=>instance.project([lat,lng],instance.getZoom()),(x,y)=>instance.unproject([x,y],instance.getZoom()),small):(local?clusterNearbyPoints(projected,small,instance.getZoom()):clusterPoints(projected,dimensions.gapX,dimensions.gapY)).map((g,i)=>{
      const members=g.points.map(p=>p.station),point=instance.unproject([g.x,g.y],instance.getZoom()),bounds=L.latLngBounds(members.map(s=>[s.latitude,s.longitude] as [number,number]));
      return {id:String(i),count:members.length,latitude:point.lat,longitude:point.lng,price:Math.min(...members.map(s=>s.price)),station:members.length===1?members[0]:null,members,bounds:[[bounds.getSouth(),bounds.getWest()],[bounds.getNorth(),bounds.getEast()]]};
    });
    const keep=new Set<string>();
    const lowest=serverClusters?Math.min(...serverClusters.map(g=>g.price)):Math.min(...items.map(s=>s.price));
    for(const group of groups){
      const key=markerKey(group);keep.add(key);const existing=markers.current.get(key);
      const single=group.count===1&&group.station;const chosen=single?single.id===active:group.members.some(s=>s.id===active);
      const unusual=group.price_warning||!!(single&&single.price_warning)||group.members.some(s=>s.price===group.price&&s.price_warning);
      const signature=JSON.stringify([unusual,group.count,group.price,single&&single.brand,single&&single.name,small,local,priceOnly,local&&instance.getZoom()>=12]);
      const className=`price-pin ${unusual?'unusual-pin':''} ${local?'nearby-pin':''} ${priceOnly?'price-only-pin':''} ${single?'':'cluster-pin'} ${chosen?'selected':''} ${group.price===lowest?'lowest-price':''}`;
      if(existing){existing.group=group;const pos=existing.marker.getLatLng();if(pos.lat!==group.latitude||pos.lng!==group.longitude)existing.marker.setLatLng([group.latitude,group.longitude]);const el=existing.marker.getElement();if(existing.selected!==!!chosen){existing.selected=!!chosen;existing.marker.setZIndexOffset(chosen?1000:0);el?.classList.toggle('selected',!!chosen);}if(existing.lowest!==(group.price===lowest)){existing.lowest=group.price===lowest;el?.classList.toggle('lowest-price',existing.lowest);}if(existing.signature===signature)continue;}
      const content=document.createElement('div');content.className='pin-content';
      if(single&&!priceOnly){const brand=retailerFor(single.brand);
        if(brand.logo){const logo=document.createElement('img');logo.src=logoPath(brand);logo.alt=brand.name;logo.width=32;logo.height=32;logo.onerror=()=>{logo.remove();const name=document.createElement('small');name.className='pin-brand-name';name.textContent=badgeText(brand);name.title=brand.name+' (retailer name badge)';content.prepend(name);};content.append(logo);}
        else{const name=document.createElement('small');name.className='pin-brand-name';name.textContent=badgeText(brand);name.title=brand.name+' (retailer name badge)';content.append(name);}
      }
      const label=document.createElement('span');label.textContent=single?formatPrice(group.price):small?`${group.count}`:`${group.count} stations`;
      content.append(label);if(!single){const low=document.createElement('small');low.textContent=`from ${formatPrice(group.price)}p`;content.append(low);}
      const title=(unusual?priceWarning+' ':'')+(single?`${single.name}: ${formatPrice(group.price)} pence per litre`:`${group.count} stations, lowest ${formatPrice(group.price)}p`);
      const box=local?localMarkerDimensions(!!single,small,instance.getZoom()):markerDimensions(small,!!single);
      const icon=L.divIcon({className,html:content,iconSize:[box.width,box.height],iconAnchor:[box.width/2,box.height/2]});
      if(existing){existing.marker.setIcon(icon);const el=existing.marker.getElement();if(el)el.title=title;existing.signature=signature;continue;}
      const marker=L.marker([group.latitude,group.longitude],{title,zIndexOffset:chosen?1000:0,icon}).addTo(layer);
      const entry={marker,group,signature,selected:!!chosen,lowest:group.price===lowest};markers.current.set(key,entry);
      marker.on('click',()=>{playSound('station');const group=entry.group,single=group.count===1&&group.station;
        if(single){instance.closePopup();selectLatest(single);return;}
        const bounds=L.latLngBounds(group.bounds);
        if(!immediateClusterChoices(current.current.local,group.count,group.members.length)&&instance.getZoom()<19&&(instance.getZoom()<18||group.members.length<group.count)){zoomControl.current?.stop();instance.fitBounds(bounds,{...cameraPadding(instance,70),maxZoom:Math.min(19,instance.getZoom()+3)});}
        else{if(current.current.compact){instance.closePopup();setChoices({ids:group.members.map(s=>s.id),count:group.count});return;}const choices=document.createElement('div');choices.className='cluster-choices';if(group.members.length<group.count){const note=document.createElement('p');note.textContent=`${group.members.length} listed of ${group.count} stations. Narrow your search for more results.`;choices.append(note);}for(const s of [...group.members].sort((a,b)=>a.price-b.price||(a.distance??Infinity)-(b.distance??Infinity)||a.id.localeCompare(b.id))){
          const row=document.createElement('div');row.className='cluster-choice';
          const button=document.createElement('button');button.type='button';button.dataset.sound='station';button.className='cluster-choice-details';
          const brand=retailerFor(s.brand),badge=document.createElement('span');badge.className='cluster-choice-brand';badge.textContent=badgeText(brand);
          if(brand.logo){const logo=document.createElement('img');logo.src=logoPath(brand);logo.alt=brand.name;logo.width=28;logo.height=28;badge.replaceChildren(logo);logo.onerror=()=>badge.replaceChildren(document.createTextNode(badgeText(brand)));}button.append(badge);
          const text=document.createElement('span');text.textContent=s.name;const detail=document.createElement('small');detail.textContent=`${s.price_warning?'Check price · ':''}${formatPrice(s.price)}p/l${s.distance==null?'':` / ${s.distance.toFixed(1)} miles straight-line`} / View details`;text.append(detail);button.append(text);
          button.onclick=()=>{instance.closePopup();selectLatest(s);};row.append(button);
          const directions=document.createElement('a');directions.href=directionsUrl(s.latitude,s.longitude);directions.target='_blank';directions.rel='noreferrer';directions.textContent='Directions';directions.setAttribute('aria-label',`Directions to ${s.name}`);if(!current.current.demo)row.append(directions);choices.append(row);
        }const padding=cameraPadding(instance,20);const popupWidth=Math.max(180,Math.min(300,instance.getSize().x-padding.paddingTopLeft.x-padding.paddingBottomRight.x-30));L.popup({className:'station-choices-popup',maxHeight:Math.max(100,Math.min(280,instance.getSize().y-padding.paddingTopLeft.y-padding.paddingBottomRight.y-80)),minWidth:180,maxWidth:popupWidth,autoPanPaddingTopLeft:padding.paddingTopLeft,autoPanPaddingBottomRight:padding.paddingBottomRight}).setLatLng(marker.getLatLng()).setContent(choices).openOn(instance);choices.querySelector('button')?.focus({preventScroll:true});}
      });
    }
    for(const [key,entry] of markers.current)if(!keep.has(key)){layer.removeLayer(entry.marker);markers.current.delete(key);}
  };
  useEffect(()=>{
    const instance=map.current,layer=markerLayer.current;
    if(!instance||!layer)return;
    if(heat){
      instance.closePopup();setChoices(null);
      layer.clearLayers();markers.current.clear();layer.remove();
    }else if(!instance.hasLayer(layer)){
      layer.addTo(instance);
      draw.current();
    }
  },[heat]);
  useEffect(() => { draw.current(); }, [stations, clusters, ready, compact, location]);
  // Selection does not change marker geometry or cluster membership.
  useEffect(()=>{
    for(const entry of markers.current.values()){
      const {group,marker}=entry;
      const chosen=group.count===1&&group.station?group.station.id===selected:group.members.some(s=>s.id===selected);
      if(entry.selected===chosen)continue;
      entry.selected=chosen;
      marker.setZIndexOffset(chosen?1000:0);
      marker.getElement()?.classList.toggle('selected',chosen);
    }
  },[selected]);
  useEffect(() => {
    const s = current.current.stations.find(s => s.id === selected);
    if (s && map.current) {zoomControl.current?.stop();const instance=map.current,point=L.latLng(s.latitude,s.longitude),animate=!matchMedia('(prefers-reduced-motion: reduce)').matches;instance.panInside(point,{...cameraPadding(instance),animate});}
  }, [selected]);

  function fit() {
    zoomControl.current?.stop();
    if (stations.length && map.current) map.current.fitBounds(L.latLngBounds(stations.map(s => [s.latitude, s.longitude] as [number, number])), { ...cameraPadding(map.current,55), maxZoom: 15 });
  }
  function resetUK(){zoomControl.current?.stop();onResetUK();if(map.current)map.current.fitBounds([[49.7,-8.5],[60.95,1.9]],cameraPadding(map.current,20));}
  return <div className="map-wrap" data-heat={heat}>
    <div ref={container} className="station-map" role="region" aria-label={heat?'Price heatmap. Use the area list for a text view.':'Interactive station price map'}/>
    <div className="map-mode" role="group" aria-label="Map mode">
      <button data-sound={heat?'navigation':'none'} aria-pressed={!heat} onClick={()=>setHeat(false)}>Stations</button>
      <button data-sound={heat?'none':'navigation'} aria-pressed={heat} onClick={()=>setHeat(true)}>Price heatmap</button>
    </div>
    {heat&&ready&&map.current&&<Suspense fallback={<span className="heat-key" role="status">Loading heatmap…</span>}>
      <Heatmap map={map.current} fuel={fuel} viewport={viewport} onStation={id=>select.current(id)}/>
    </Suspense>}
    <div className="map-actions"><div className="map-zoom"><button className="icon-button" aria-label="Zoom in" onClick={()=>zoomControl.current?.change(.5)}><Plus size={20}/></button><button className="icon-button" aria-label="Zoom out" onClick={()=>zoomControl.current?.change(-.5)}><Minus size={20}/></button></div><button className="icon-button" aria-label="Reset UK view" title="Reset UK view" onClick={resetUK}><RotateCcw size={20}/></button><button className="icon-button" aria-label="Fit all results on map" title="Fit results" onClick={fit} disabled={!stations.length}><Expand size={20}/></button><button data-sound="none" className="icon-button" aria-label="Recenter on my current location" title="Use my current location" onClick={onLocate} disabled={locating}><LocateFixed size={20}/></button></div>
    <MobileMapTools locating={locating} canFit={!!stations.length} onLocate={onLocate} onReset={resetUK} onFit={fit} onZoom={delta=>zoomControl.current?.change(delta)}/>
    {choices&&<ClusterChoices stations={choiceStations} count={choices.count} demo={demo} onClose={()=>setChoices(null)} onSelect={station=>{setChoices(null);selectLatest(station);}}/>}
    {!heat&&<div className="map-unit">Prices in pence / litre</div>}
    {tileError && <div className="map-error" role="status">Map style unavailable. Using standard streets where possible; station browsing remains available.</div>}
  </div>;
}

export default memo(StationMap);
