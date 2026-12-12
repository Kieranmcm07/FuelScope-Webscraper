import {useMemo,useState} from 'react';
import {difference,distribution,price,sortGroups,type Market,type MarketGroup} from '../market';
import {formatPrice,licenceUrl} from '../types';
import RetailerLogo from './RetailerLogo';

type Props={market:Market;average:number;count:number;unusual:number};

export function Distribution({market,average,count,unusual}:Props){
  const bands=distribution(market);
  const peak=Math.max(1,...market.bands);
  const popular=bands.filter(b=>b.count===peak);
  return <>
    <h3>Where prices cluster</h3>
    <div className="market-metrics">
      <span>Median<strong>{price(market.median)}</strong></span>
      <span>UK average<strong>{price(average)}</strong></span>
      <span>Below average<strong>{(100*market.below_average/count).toFixed(1)}%</strong></span>
    </div>
    <p>{popular.length===1?'Most common band · '+popular[0].label:popular.length+' bands tied for most common'} · {peak.toLocaleString()} stations {popular.length>1?'each':''}</p>
    <ol className="market-bands" aria-label="Stations by reported pence per litre">
      {bands.map(b=><li key={b.label}><span>{b.label}</span>
        <span className="market-track" aria-hidden="true"><i style={{width:100*b.count/peak+'%'}}/></span>
        <strong>{b.count.toLocaleString()}</strong></li>)}
    </ol>
    <p>Each 2p band includes its lower edge. The first and last bins include all prices beyond the central range. All {unusual.toLocaleString()} unusual reports are included.</p>
  </>;
}

function MarketRow({row,average,retailer,scale}:{row:MarketGroup;average:number;retailer:boolean;scale:number}){
  const delta=row.average-average;
  const length=50*Math.abs(delta)/scale;
  return <li>
    <div className="market-group">
      {retailer&&<RetailerLogo brand={row.name}/>}
      <div><strong>{row.name}</strong><small>{row.count.toLocaleString()} {row.count===1?'station':'stations'}{row.count<10?' · Small sample':''}</small></div>
      <div><strong>{price(row.average)}</strong><small>{difference(delta)} vs UK</small></div>
    </div>
    <div className="market-delta" aria-hidden="true"><i style={{width:length+'%',left:(delta<0?50-length:50)+'%'}}/></div>
    <div className="market-facts"><span>Median {price(row.median)}</span>
      <span>Range {formatPrice(row.low)}–{formatPrice(row.high)}p</span>
      <span className={row.unusual?'market-caution':''}>{row.unusual} unusual</span></div>
  </li>;
}

export function Comparison({market,average,retailer}:{market:Market;average:number;retailer:boolean}){
  const [order,setOrder]=useState('average'),[english,setEnglish]=useState(false);
  const [limit,setLimit]=useState(12),[query,setQuery]=useState('');
  const groups=retailer?market.retailers:english?market.regions:market.nations;
  const rows=useMemo(()=>sortGroups(groups.filter(row=>row.name.toLowerCase().includes(query.trim().toLowerCase())),order),[groups,order,query]);
  const scale=groups.reduce((max,row)=>Math.max(max,Math.abs(row.average-average)),.01);
  const unknown=market.nations.find(n=>n.name==='Unknown')?.count??0;
  return <>
    <h3>{retailer?'Retailer averages':'Regional averages'}</h3>
    <div className="market-controls">
      {retailer?<label>Find retailer<input type="search" value={query} placeholder="Retailer name" onChange={e=>{setQuery(e.target.value);setLimit(12);}}/></label>:
        <label>Geography<select value={english?'england':'uk'} onChange={e=>setEnglish(e.target.value==='england')}>
          <option value="uk">UK nations</option><option value="england">English regions</option></select></label>}
      <label>Sort by<select value={order} onChange={e=>{setOrder(e.target.value);setLimit(12);}}>
        <option value="average">Lowest average</option><option value="count">Most stations</option><option value="name">Name A–Z</option>
      </select></label>
    </div>
    <p>Centre line · UK average {price(average)} per litre. Left is cheaper, right is dearer. Differences use unrounded averages and are shown to 0.01p.</p>
    {retailer?<p>Prices vary by station. Averages from fewer than ten reports are marked as small samples. Independent is a group of reports, not one chain.</p>:
      <p>Station coordinates matched offline to January 2021 boundaries. Unknown region · {unknown.toLocaleString()} stations. Uncertain matches stay in UK totals only.</p>}
    {rows.length?<ol className="market-list">{rows.slice(0,limit).map(row=>
      <MarketRow key={row.name} row={row} average={average} retailer={retailer} scale={scale}/>)}</ol>:
      <p role="status">{query?'No matching retailer.':'No eligible reports in this grouping.'}</p>}
    {limit<rows.length&&<button className="secondary" onClick={()=>setLimit(limit+12)}>Show more · {rows.length-limit} remaining</button>}
    {!retailer&&<p>Source: <a href="https://www.data.gov.uk/dataset/772cce9d-962b-477f-98bb-7f31dbe8b66a/international-territorial-level-1-january-2021-boundaries-uk-bgc" target="_blank" rel="noreferrer">Office for National Statistics</a> licensed under the <a href={licenceUrl} target="_blank" rel="noreferrer">Open Government Licence v.3.0</a>. Contains OS data © Crown copyright and database right 2021.</p>}
  </>;
}
