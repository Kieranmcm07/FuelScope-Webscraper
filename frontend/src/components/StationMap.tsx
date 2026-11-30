import { useEffect, useRef, useState } from 'react';
import { Expand, LocateFixed } from 'lucide-react';
import L from 'leaflet';
import { formatPrice, type Location, type Station } from '../types';
import { logoPath, retailerFor } from '../brands';
import { clusterPoints } from '../mapClusters';
import { mapStyleConfig, type MapStyle } from '../mapStyles';

type Props = { stations: Station[]; location: Location | null; radius: number; selected: string | null; onSelect: (id: string) => void; tileUrl: string; onLocate: () => void; locating: boolean; mapStyle:MapStyle; cartoKey:string };
export default function StationMap({ stations, location, radius, selected, onSelect, tileUrl, onLocate, locating, mapStyle, cartoKey }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markerLayer = useRef<L.LayerGroup | null>(null);
  const [tileError, setTileError] = useState(false);
  const [ready, setReady] = useState(false);
  const select = useRef(onSelect); select.current = onSelect;
  const current = useRef({ stations, selected }); current.current = { stations, selected };
  const draw = useRef<() => void>(() => {});

  useEffect(() => {
    if (!container.current) return;
    const instance = L.map(container.current, { zoomControl: false, attributionControl: false }).setView([54.5, -3], 6);
    L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(instance);
    L.control.zoom({ position: 'topright' }).addTo(instance);
    markerLayer.current = L.layerGroup().addTo(instance); map.current = instance; setReady(true);
    const resize = new ResizeObserver(() => instance.invalidateSize({ pan: false })); resize.observe(container.current);
    const redraw = () => draw.current(); instance.on('zoomend', redraw);
    return () => { resize.disconnect(); instance.remove(); map.current = null; };
  }, []);
  useEffect(() => {
    if (!map.current) return;
    setTileError(false);
    const style=mapStyleConfig(mapStyle,cartoKey,tileUrl);
    const tiles = L.tileLayer(style.url, { maxZoom:19, attribution:style.attribution }).addTo(map.current);
    tiles.on('tileerror', () => setTileError(true));
    tiles.on('tileload', () => setTileError(false));
    return () => { tiles.remove(); };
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
    layer.clearLayers();
    const { stations: items, selected: active } = current.current;
    const projected = items.map(s => { const p = instance.project([s.latitude, s.longitude], instance.getZoom()); return { id: s.id, station: s, x: p.x, y: p.y }; });
    for (const group of clusterPoints(projected,122,58)) {
      const members = group.points.map(p => p.station), single = members.length === 1, station = members[0];
      const content = document.createElement('div'); content.className = 'pin-content';
      if (single) {
        const logo = document.createElement('img'); logo.src = logoPath(retailerFor(station.brand)); logo.alt = ''; logo.width = 24; logo.height = 24;
        logo.onerror = () => { logo.onerror = null; logo.src = '/assets/brands/fuel-pump.svg'; }; content.append(logo);
      }
      const text = document.createElement('span'); text.textContent = single ? formatPrice(station.price) : `${members.length} stations`; content.append(text);
      const marker = L.marker(instance.unproject([group.x, group.y], instance.getZoom()), {
        title: single ? `${station.name}: ${formatPrice(station.price)} pence per litre` : `${members.length} stations. Select to expand`,
        zIndexOffset: members.some(s => s.id === active) ? 1000 : 0,
        icon: L.divIcon({ className: `price-pin ${single ? '' : 'cluster-pin'} ${members.some(s => s.id === active) ? 'selected' : ''}`, html: content, iconSize: [112, 40], iconAnchor: [56, 20] }),
      }).addTo(layer);
      marker.on('click', () => {
        if (single) { select.current(station.id); return; }
        const bounds = L.latLngBounds(members.map(s => [s.latitude, s.longitude] as [number, number]));
        if (instance.getZoom() < 18 && !bounds.getNorthEast().equals(bounds.getSouthWest())) {
          instance.fitBounds(bounds, { padding: [64, 64], maxZoom: Math.min(19, instance.getZoom() + 3) });
        } else {
          const choices = document.createElement('div'); choices.className = 'cluster-choices';
          for (const s of members) {
            const button = document.createElement('button'); button.type = 'button'; button.textContent = `${s.name} · ${formatPrice(s.price)}p/l`;
            button.onclick = () => { instance.closePopup(); select.current(s.id); }; choices.append(button);
          }
          marker.bindPopup(choices, { maxHeight: 220, minWidth: 230 }).openPopup();
        }
      });
    }
  };
  useEffect(() => { draw.current(); }, [stations, selected, ready]);
  useEffect(() => {
    const s = current.current.stations.find(s => s.id === selected);
    if (s && map.current) map.current.panTo([s.latitude, s.longitude], {animate:!matchMedia('(prefers-reduced-motion: reduce)').matches,duration:.4});
  }, [selected]);

  function fit() {
    if (stations.length && map.current) map.current.fitBounds(L.latLngBounds(stations.map(s => [s.latitude, s.longitude] as [number, number])), { paddingTopLeft: [55, 55], paddingBottomRight: [55, window.innerWidth < 768 ? map.current.getSize().y * .44 : 55], maxZoom: 15 });
  }
  return <div className="map-wrap">
    <div ref={container} className="station-map" role="region" aria-label="Interactive station price map"/>
    <div className="map-actions"><button className="icon-button" aria-label="Fit all results on map" title="Fit results" onClick={fit} disabled={!stations.length}><Expand size={20}/></button><button className="icon-button" aria-label="Recenter on my current location" title="Use my current location" onClick={onLocate} disabled={locating}><LocateFixed size={20}/></button></div>
    <div className="map-unit">Prices in pence / litre</div>
    {tileError && <div className="map-error" role="status">Map unavailable. Prices are still available in the station list.</div>}
  </div>;
}
