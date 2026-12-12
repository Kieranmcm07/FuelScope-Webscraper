import {priceWarning} from '../types';
import Disclosure from './Disclosure';
import {useState} from 'react';
import {CartesianGrid,Line,LineChart,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {dateTime,formatPrice,fuelName,type Fuel} from '../types';
import RetailerLogo from './RetailerLogo';
import type {Stats} from './UKPriceBoard';

export default function UKDashboard({data}:{data:Stats}){
 const [fuel,setFuel]=useState<Fuel>('E10'),item=data.fuels[fuel];
 const points=(item.history??[]).map(point=>({...point,time:Date.parse(point.observed_at)}));
 return <section className="uk-dashboard" aria-label="UK fuel statistics">
  <div className="fuel-switch dashboard-fuels" aria-label="Chart fuel">{(['E10','E5','B7_STANDARD'] as Fuel[]).map(f=><button key={f} aria-pressed={fuel===f} className={fuel===f?'active':''} onClick={()=>setFuel(f)}>{fuelName[f]}</button>)}</div>
  <h3>{fuelName[fuel]} average price</h3>
  <div className="dashboard-changes">{(['24h','7d','30d'] as const).map(period=>{const recorded=item.changes?.[period],change=recorded?.coverage_verified===true?recorded:null;return <div key={period}><span>{period==='24h'?'Since yesterday':period==='7d'?'Past seven days':'Past 30 days'}</span><strong className={change?change.difference<0?'trend-down':change.difference>0?'trend-up':'':''}>{change&&<span aria-hidden="true">{change.difference<0?'\u2193 ':change.difference>0?'\u2191 ':'\u2192 '}</span>}{change?`${change.difference>0?'+':''}${change.difference.toFixed(1)}p/l`:'Unavailable'}</strong><small>{change?`${change.from_count.toLocaleString()} to ${change.to_count.toLocaleString()} stations`:'Insufficient comparable records'}</small>{change&&<small>{dateTime(change.from)} to {dateTime(change.to)}</small>}</div>;})}</div>
  {points.some(p=>p.average!==null)?<>
   <div className="dashboard-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={points} margin={{top:12,right:12,left:-18,bottom:5}} accessibilityLayer>
    <CartesianGrid stroke="var(--line)" vertical={false}/><XAxis dataKey="time" type="number" domain={['dataMin','dataMax']} tickFormatter={v=>new Date(v).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'Europe/London'})} minTickGap={45} tick={{fill:'var(--muted)',fontSize:11}} tickLine={false}/>
    <YAxis domain={['dataMin - 1','dataMax + 1']} tick={{fill:'var(--muted)',fontSize:11}} tickFormatter={v=>v.toFixed(0)} tickLine={false}/>
    <Tooltip contentStyle={{background:'var(--surface)',border:'1px solid var(--line)',borderRadius:8,color:'var(--text)'}} labelFormatter={v=>dateTime(new Date(Number(v)).toISOString())} formatter={(value:number)=>[`${value.toFixed(1)} p/l`,'UK average']}/>
    <Line dataKey="average" type="linear" stroke="var(--blue)" strokeWidth={2} dot={points.length===1?{r:4}:false} connectNulls={false} isAnimationActive={false}/>
   </LineChart></ResponsiveContainer></div>
   <Disclosure className="dashboard-observations" title={<>View recorded figures</>}><div><table><caption>Last recorded average per hour, with gaps shown in the chart</caption><thead><tr><th>Collected</th><th>p/l</th><th>Stations</th></tr></thead><tbody>{[...points].reverse().filter(p=>p.average!==null).map(p=><tr key={p.observed_at}><td>{dateTime(p.observed_at)}</td><td>{p.average!.toFixed(1)}</td><td>{p.count.toLocaleString()}</td></tr>)}</tbody></table></div></Disclosure>
  </>:<p className="board-note">No recorded national averages are available yet.</p>}
  <p className="board-note">Each point is an actual collection, sampled hourly. Chart station coverage can vary, so changes in the plotted average are not necessarily fuel price movements. Gaps longer than ten minutes are left blank. Trend changes require the same verified eligible station set throughout, with no gaps over ten minutes. Comparisons use the same UK local clock time on earlier dates, accounting for GMT/BST. Older records without station-set verification cannot establish a trend. Prices are in pence per litre.</p>
  <h3>Latest collected price range</h3>
  <p className="calc-note">All reports included. {item.flagged_count??"Unknown"} unusual. For each fuel with 30+ reports, flags require a gap from the UK median of at least 30p, 25% and six median absolute deviations. With five other reports within ten miles we also require 25p and 20% from their median in the same direction. Otherwise the UK gap must reach 40%. A flag does not prove an error.</p><div className="dashboard-range">{([['current_lowest','Lowest'],['current_highest','Highest']] as const).map(([key,label])=>{const record=item[key];return <article key={key}><span>{label}</span>{record?<><div><RetailerLogo brand={record.station.brand}/><strong>{formatPrice(record.price)}<small> p/l</small></strong></div>{record.station.price_warning&&<small className="quality-note">{priceWarning}</small>}<p>{record.station.name}<br/>{record.station.city} {record.station.postcode}</p>{record.tied_count>1&&<small>{record.tied_count} stations share this price; one shown.</small>}<small>Retailer updated {dateTime(record.station.updated_at)}</small></>:<p>Not available</p>}</article>;})}</div>
  <p className="board-note">All eligible prices are included, including unusual values. Regional comparisons are not shown because validated regional classifications are unavailable.</p>
 </section>;
}
