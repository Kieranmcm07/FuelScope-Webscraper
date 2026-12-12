import {priceWarning,discrepancyUrl,licenceUrl} from '../types';
import Disclosure from './Disclosure';
import {useMemo,useState} from 'react';
import {CartesianGrid,Line,LineChart,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {dateTime,formatPrice,type Fuel} from '../types';
import RetailerLogo from './RetailerLogo';
import type {Stats} from './UKPriceBoard';


import {Comparison,Distribution} from './MarketBreakdown';
import {fuels,codes,price,series} from '../market';
import './market.css';

const colours={E10:'var(--blue)',E5:'var(--warning)',B7_STANDARD:'var(--success)'};
const names={E10:'Unleaded',E5:'Super',B7_STANDARD:'Diesel'};
const sections=['Trends','Price bands','Retailers','Regions'] as const;

function Trends({data,fuel}:{data:Stats;fuel:Fuel}){
  const [days,setDays]=useState<7|30>(7),[compare,setCompare]=useState(false);
  const [figures,setFigures]=useState(false);
  const item=data.fuels[fuel],range=item.ranges?.[days];
  const points=useMemo(()=>series(data,fuel,days,compare),[data,fuel,days,compare]);
  const lines=compare?fuels:[fuel];
  const counts=useMemo(()=>new Map(item.history?.map(p=>[Date.parse(p.observed_at),p.count])),[item]);
  const observations=points.filter(p=>p[fuel]!=null);
  return <>
  <h3>Verified changes · {codes[fuel]}</h3>
  <div className="dashboard-changes">
    {(['24h','7d','30d'] as const).map(period=>{
      const change=item.changes?.[period];
      const verified=change?.coverage_verified===true;
      const delta=verified?Number(change.difference.toFixed(3)):0;
      const magnitude=Math.abs(delta);
      const label=magnitude<.05&&magnitude>0?delta.toFixed(3):delta.toFixed(1);
      return <div key={period}>
        <span>{period==='24h'?'Since yesterday':period==='7d'?'Past seven days':'Past 30 days'}</span>
        {verified?<><strong className={delta<0?'trend-down':delta>0?'trend-up':''}>
          <span aria-hidden="true">{delta<0?'↓ ':delta>0?'↑ ':'→ '}</span>{delta>0?'+':''}{label}p/l
        </strong><small>{change.to_count.toLocaleString()} matched stations</small>
          <small>{dateTime(change.from)} to {dateTime(change.to)}</small></>:
          <><strong>Unavailable</strong><small>Insufficient comparable records</small></>}
      </div>;
    })}
  </div>
  <p>Changes require the same eligible stations throughout, a recent collection and no gap over ten minutes. Comparisons use the same UK local time on earlier dates.</p>
  <div className="market-period">
    <div role="group" aria-label="Chart range">{([7,30] as const).map(n=><button key={n} aria-pressed={days===n} onClick={()=>setDays(n)}>{n} days</button>)}</div>
    <label><input type="checkbox" checked={compare} onChange={e=>setCompare(e.target.checked)}/>Compare fuels</label>
  </div>
  {points.some(p=>lines.some(f=>p[f]!=null))?<>

    <div className="market-legend">{lines.map(f=><span key={f}><i style={{borderColor:colours[f],borderTopStyle:f==='E5'?'dashed':f==='B7_STANDARD'?'dotted':'solid'}}/>{codes[f]}</span>)}</div>
    <div className="dashboard-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={points} margin={{top:12,right:12,left:-12,bottom:5}} accessibilityLayer>
      <CartesianGrid stroke="var(--line)" vertical={false}/>
      <XAxis dataKey="time" type="number" domain={['dataMin','dataMax']} tickFormatter={v=>new Date(v).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'Europe/London'})} minTickGap={36} tick={{fill:'var(--muted)',fontSize:11}} tickLine={false}/>
      <YAxis domain={['dataMin - 0.5','dataMax + 0.5']} tick={{fill:'var(--muted)',fontSize:11}} tickFormatter={v=>v.toFixed(1)} tickLine={false}/>
      <Tooltip contentStyle={{background:'var(--surface)',border:'1px solid var(--line)',borderRadius:8,color:'var(--text)',fontSize:12}} itemStyle={{color:'var(--text)'}} labelFormatter={v=>dateTime(new Date(Number(v)).toISOString())} formatter={(value:number,name:string)=>[value.toFixed(2)+' p/l',name]}/>
      {lines.map(f=><Line key={f} name={codes[f]} dataKey={f} type="linear" stroke={colours[f]} strokeDasharray={f==='E5'?'7 3':f==='B7_STANDARD'?'2 3':undefined} strokeWidth={2} dot={points.length<3?{r:3}:false} connectNulls={false} isAnimationActive={false}/>)}
    </LineChart></ResponsiveContainer></div>
    {range&&range.observations>0&&<p><strong>{codes[fuel]} · {range.complete?'Continuous':'Partial'} coverage</strong><br/>
      {range.observations.toLocaleString()} collections · {dateTime(range.first)} to {dateTime(range.last)}<br/>
      Recorded UK average low {price(range.low)} · high {price(range.high)}</p>}
    <p>Chart samples the last available UK average each hour and shows gaps over ten minutes. Station coverage can change. Highs and lows use all available collections in this range.</p>
    <Disclosure className="dashboard-observations" open={figures} onOpenChange={setFigures} title={'View recorded figures · '+codes[fuel]}>
      {figures&&<table><caption>Recorded chart samples · UK time</caption><thead><tr><th>Collected</th><th>p/l</th><th>Stations</th></tr></thead>
        <tbody>{observations.slice().reverse().map(p=><tr key={p.time}><td>{dateTime(new Date(p.time).toISOString())}</td><td>{p[fuel]?.toFixed(2)}</td><td>{counts.get(p.time)?.toLocaleString()}</td></tr>)}</tbody></table>}
    </Disclosure>
  </>:<p>No recorded national averages for this range.</p>}
  </>;
}

export default function UKDashboard({data}:{data:Stats}){
 const [fuel,setFuel]=useState<Fuel>('E10'),item=data.fuels[fuel];
 const [section,setSection]=useState<typeof sections[number]>('Trends');
 const age=data.last_success?Date.now()-Date.parse(data.last_success):NaN;
 const status=data.mode==='demo'?'Fictional demo figures':!Number.isFinite(age)||age<0?'Freshness unknown':age>660000?'Delayed · retained figures':'Recent collection';
 return <section className="uk-dashboard market" aria-label="UK fuel statistics">
  <div className="market-status"><strong>{status}</strong><span>Last collection · {dateTime(data.last_success)}</span></div>
  <div className="market-selector" role="group" aria-label="Choose fuel by UK average in pence per litre">
    {fuels.map(f=><button key={f} disabled={!data.fuels[f]} aria-pressed={fuel===f} onClick={()=>setFuel(f)} data-sound="fuel">
      <span>{names[f]}</span><strong>{price(data.fuels[f]?.average)}</strong><small>{codes[f]} · UK avg</small>
    </button>)}
  </div>
  <p className="market-count"><strong>{codes[fuel]} · {item.count.toLocaleString()} eligible stations</strong>
    <span>{item.flagged_count==null?'Flag count unavailable':item.flagged_count.toLocaleString()+' unusual reports'}</span></p>
  <div className="market-sections" role="group" aria-label="Market view">{sections.map(name=>
    <button key={name} aria-pressed={section===name} onClick={()=>setSection(name)}>{name}</button>)}</div>
  {section==='Trends'?<Trends data={data} fuel={fuel}/>:!item.market?<p>Market breakdowns are unavailable from this server.</p>:
    !item.count||item.average===null?<p>No eligible reports for this fuel at this collection.</p>:
    section==='Price bands'?<Distribution market={item.market} average={item.average} count={item.count} unusual={item.flagged_count??0}/>:
    <Comparison key={section} market={item.market} average={item.average} retailer={section==='Retailers'}/>}
  <h3>Latest collected price range</h3>
<div className="dashboard-range">{([['current_lowest','Lowest'],['current_highest','Highest']] as const).map(([key,label])=>{const record=item[key];return <article key={key}><span>{label}</span>{record?<><div><RetailerLogo brand={record.station.brand}/><strong>{formatPrice(record.price)}<small> p/l</small></strong></div>{record.station.price_warning&&<small className="quality-note">{priceWarning}</small>}<p>{record.station.name}<br/>{record.station.city} {record.station.postcode}</p>{record.tied_count>1&&<small>{record.tied_count} stations share this price; one shown.</small>}<small>Retailer updated {dateTime(record.station.updated_at)}</small></>:<p>Not available</p>}</article>;})}</div>
  <Disclosure title="How to read these figures">
    <p>Each eligible station counts once for the selected fuel. All reported prices are included, even unusual ones. Averages are not guaranteed forecourt prices. Confirm before travelling.</p>
    <p>For each fuel with 30+ reports, flags require a gap from the UK median of at least 30p, 25% and six median absolute deviations. With five other reports within ten miles we also require 25p and 20% from their median in the same direction. Otherwise the UK gap must reach 40%. A flag does not prove an error.</p>
  </Disclosure>
  <p>Source: UK Government Fuel Finder · <a href={licenceUrl} target="_blank" rel="noreferrer">OGL v3.0</a> · <a href={discrepancyUrl} target="_blank" rel="noreferrer">Report a Discrepancy</a></p>
 </section>;
}
