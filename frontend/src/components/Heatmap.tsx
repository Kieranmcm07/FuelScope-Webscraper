import {haptic} from '../haptics';
import {useEffect,useLayoutEffect,useMemo,useState} from 'react';
import L from 'leaflet';
import {ChevronRight, List} from 'lucide-react';
import {api,dateTime,formatPrice,fuelName,money,priceWarning,type Fuel,type Station,type Viewport} from '../types';
import {sameValue,subscribeRefresh} from '../refresh';
import {band,colours,costDifference,descriptions,gridPath,gridRequest,retained,thresholds,type Cell,type Grid} from '../heatmap';
import {playSound} from '../sounds';
import Overlay from './Overlay';
import RetailerLogo from './RetailerLogo';
import './heatmap.css';

type Props={map:L.Map;fuel:Fuel;viewport:Viewport;onStation:(id:string)=>void};
type Page={count:number;stations:Pick<Station,'id'|'name'|'brand'|'postcode'|'price'|'price_warning'>[]};
const pence=(value:number)=>value.toFixed(2)+'p';
const delta=(value:number)=>(value>0?'+':'')+pence(value);

export default function Heatmap(props:Props){
  const path=gridPath(props.fuel,props.viewport);
  return <PriceLayer key={path} {...props} path={path}/>;
}

function PriceLayer({map,fuel,path,onStation}:Props & {path:string}){
  const [grid,setGrid]=useState<Grid|null>(null);
  const [failed,setFailed]=useState(false);
  const [offline,setOffline]=useState(()=>!navigator.onLine);
  const [attempt,retry]=useState(0);
  const [panel,show]=useState<'list'|Cell|null>(null);
  useEffect(()=>{
    const request=gridRequest(fuel,signal=>api<Grid>(path,signal),data=>{
      setGrid(old=>old&&sameValue(old,data)?old:data);
      setFailed(false);
    },()=>setFailed(true));
    const off=()=>setOffline(true),online=()=>setOffline(false);
    window.addEventListener('offline',off);window.addEventListener('online',online);
    if(navigator.onLine)void request.refresh();
    const unsubscribe=subscribeRefresh(request.refresh);
    return ()=>{
      request.dispose();unsubscribe();
      window.removeEventListener('offline',off);window.removeEventListener('online',online);
    };
  },[path,fuel,attempt]);
  const cuts=useMemo(()=>grid?.average==null?[]:thresholds(grid.average),[grid?.average]);
  useLayoutEffect(()=>{
    if(!grid?.cells.length)return;
    const canvas=L.canvas({padding:.15,tolerance:5}).addTo(map);
    const layer=L.layerGroup().addTo(map);
    for(const cell of grid.cells){
      const index=band(cell,cuts);
      const dot=L.circleMarker([cell.lat,cell.lon],{
        renderer:canvas,radius:cell.sparse?8:12,weight:2,color:'#192537',fillOpacity:.95,
        fillColor:colours[index],dashArray:cell.unusual?'3 3':undefined,bubblingMouseEvents:false
      });
      const tip=document.createElement('span');
      tip.textContent=cell.label+' · '+(cell.sparse?'Sparse sample':pence(cell.average)+'/l')+' · '+cell.count+' reports'+(cell.unusual?' · Check price':'');
      dot.bindTooltip(tip,{direction:'top'}).on('click',()=>{haptic('interaction');playSound('station');show(cell);}).addTo(layer);
    }
    return ()=>{layer.clearLayers();layer.remove();canvas.remove();};
  },[map,grid?.cells,cuts]);
  const unavailable=failed||offline;
  if(!grid)return unavailable?
    <button className="heat-key" disabled={offline} onClick={()=>{setFailed(false);retry(v=>v+1);}}>
      {offline?'Offline · Heatmap unavailable':'Heatmap unavailable · Retry'}
    </button>:<span role="status" className="heat-key">Loading prices…</span>;

  const warn=offline?'Offline':failed?'Refresh failed':grid.mode==='demo'?'Sample data':retained(grid)?'Retained prices':'';
  const current=panel&&panel!=='list'?grid.cells.find(c=>c.x===panel.x&&c.y===panel.y):null;
  return <>
    <button className="heat-key" data-sound="open" aria-label="Price key and area list" onClick={()=>show('list')}>
      <span><List size={16}/>{warn||(!grid.cells.length?'No reports here':'Areas · UK '+(grid.average?.toFixed(1)??'—')+'p/l')}</span>
      {cuts.length>0&&<span className="heat-scale" aria-hidden="true">
        <span>{colours.slice(0,5).map(c=><i key={c} style={{background:c}}/>)}</span>
        <span>{cuts.map(c=><b key={c}>{c.toFixed(1)}</b>)}</span>
        <small><i style={{background:colours[5]}}/> Under {grid.minimum} reports · p/l</small>
      </span>}
    </button>
    {panel&&<Overlay title={current?'Area prices':'Price key and areas'} onClose={()=>show(null)}
      onBack={current?()=>show('list'):undefined}>
      <section className="heat-panel">
        <header><strong>{fuelName[fuel]} · UK {grid.average===null?'unavailable':pence(grid.average)+'/l'}</strong>
          <p>{grid.count.toLocaleString('en-GB')} stations · Collected {dateTime(grid.last_success)}</p>
          {warn&&<strong role="status">{warn} · Check prices before travelling</strong>}
        </header>
        {current?<Area key={JSON.stringify([grid.last_success,current.x,current.y])} grid={grid} cell={current}
          failed={unavailable} onStation={id=>{show(null);onStation(id);}}/>:
          <AreaList grid={grid} cuts={cuts} onChoose={show}/>}
      </section>
    </Overlay>}
  </>;
}

function AreaList({grid,cuts,onChoose}:{grid:Grid;cuts:number[];onChoose:(cell:Cell)=>void}){
  const [limit,more]=useState(24);
  const sorted=useMemo(()=>[...grid.cells].sort((a,b)=>a.label.localeCompare(b.label)),[grid.cells]);
  return <>
    {cuts.length>0&&<dl className="heat-stats">{descriptions.map((text,i)=><div key={text}>
      <dt><i style={{background:colours[i]}}/>{text}</dt>
      <dd>{i===0?'Below '+cuts[0].toFixed(1)+'p':i===4?cuts[3].toFixed(1)+'p or more':
        i===5?'Under '+grid.minimum+' reports':cuts[i-1].toFixed(1)+' to <'+cuts[i].toFixed(1)+'p'}</dd>
    </div>)}</dl>}
    <p>Each dot shows one grid cell near a reporting station. Bands start at 1p and 4p from the UK mean rounded to 0.1p/l. Zoom changes the grid. Blank areas have no observations in view.</p>
    <p>All eligible reports count, including unusual prices. The grid ignores local search filters. Place names identify a sample site, not administrative boundaries.</p>
    <h2>{sorted.length?sorted.length+' areas in view':'No reports in view. Zoom out or change fuel.'}</h2>
    {sorted.slice(0,limit).map(c=><button className="heat-row" key={c.x+'-'+c.y} onClick={()=>onChoose(c)}>
      <i style={{background:colours[band(c,cuts)]}}/>
      <span>{c.label}<small>{c.count} reports · {descriptions[band(c,cuts)]}{c.unusual?' · Check price':''}</small></span>
      <strong>{c.sparse?'View':pence(c.average)}</strong><ChevronRight size={16}/>
    </button>)}
    {limit<sorted.length&&<button className="secondary" onClick={()=>more(n=>n+24)}>Show more areas</button>}
  </>;
}

function Area({grid,cell,failed,onStation}:{grid:Grid;cell:Cell;failed:boolean;onStation:Props['onStation']}){
  const [offset,setOffset]=useState<number|null>(null);
  const cost=costDifference(grid,cell,failed);
  return <>
    <h2>Near {cell.label}</h2>
    <p>{cell.count} of {cell.available} non-closed stations in this cell reported this fuel. Prices cover observed stations across the full cell, not every forecourt or town nearby.</p>
    {cell.sparse&&<p className="quality-note">Too few reports for an area comparison. Figures below describe only the reported sample.</p>}
    {!!cell.unusual&&<p className="quality-note">{cell.unusual} unusual {cell.unusual===1?'price':'prices'} included. {priceWarning}</p>}
    <dl className="heat-stats">
      <div><dt>Reported mean</dt><dd>{pence(cell.average)}/l</dd></div>
      <div><dt>Median</dt><dd>{pence(cell.median)}/l</dd></div>
      <div><dt>Lowest report</dt><dd>{formatPrice(cell.low)}p/l</dd></div>
      <div><dt>Highest report</dt><dd>{formatPrice(cell.high)}p/l</dd></div>
      {!cell.sparse&&<div><dt>Mean vs UK</dt><dd>{delta(cell.difference)}/l</dd></div>}
    </dl>
    {cost===null?<p>50-litre comparison unavailable for this sample.</p>:
      <p className="heat-estimate">50 litres · <strong>{Math.abs(cost)<.005?'Same cost to the penny':money(Math.abs(cost))+(cost<0?' less':' more')}</strong> than at the UK mean, before travel.</p>}
    {offset===null?<button className="primary" onClick={()=>setOffset(0)}>Inspect stations in this area</button>:
      <StationPage key={offset} grid={grid} cell={cell} offset={offset} change={setOffset} onStation={onStation}/>}
  </>;
}

function StationPage({grid,cell,offset,change,onStation}:{grid:Grid;cell:Cell;offset:number;change:(n:number)=>void;onStation:Props['onStation']}){
  const [page,setPage]=useState<Page|null>(null),[error,setError]=useState(false);
  useEffect(()=>{
    const ctrl=new AbortController();
    const query=new URLSearchParams({fuel:grid.fuel,level:String(grid.level),x:String(cell.x),y:String(cell.y),revision:grid.last_success??'',offset:String(offset)});
    void api<Page>('/heatmap/stations?'+query,ctrl.signal).then(result=>{
      if(!ctrl.signal.aborted)setPage(result);
    }).catch(()=>{if(!ctrl.signal.aborted)setError(true);});
    return ()=>ctrl.abort();
  },[grid.fuel,grid.level,grid.last_success,cell.x,cell.y,offset]);
  if(!page)return <p role="status">{error?'Station list unavailable. Reopen the area after prices refresh.':'Loading stations…'}</p>;
  const end=offset+page.stations.length;
  return <>
    <strong role="status">{offset+1}–{end} of {page.count} stations</strong>
    {page.stations.map(s=><button key={s.id} data-sound="station" className="heat-row" onClick={()=>onStation(s.id)}>
      <RetailerLogo brand={s.brand}/><span>{s.name}<small>{s.postcode}{s.price_warning?' · Check price':''}</small></span>
      <strong>{formatPrice(s.price)}p</strong><ChevronRight size={16}/>
    </button>)}
    {offset>0&&<button className="secondary" onClick={()=>change(Math.max(0,offset-30))}>Previous stations</button>}
    {end<page.count&&<button className="secondary" onClick={()=>change(end)}>Next stations</button>}
  </>;
}
