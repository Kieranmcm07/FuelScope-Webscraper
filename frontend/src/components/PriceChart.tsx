import { useEffect, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { TrendingDown } from 'lucide-react';
import { api, formatPrice, type Fuel, type Station } from '../types';

import {historyStats, type DayPoint} from '../stationInsights';
const cache=new Map<string,{time:number;points:DayPoint[]}>();

export default function PriceChart({ station, fuel, demo, initialDays=30, collected }: { collected?:string|null; initialDays?:number; station: Station | null; fuel: Fuel; demo: boolean }) {
  const [days, setDays] = useState(initialDays);
  const id=station?.id;
  const key=JSON.stringify([id,fuel,days,demo,collected??station?.retrieved_at]);
  const [response,setResponse]=useState<{key:string;points:DayPoint[];error?:string}>();
  useEffect(()=>{
    if(!id)return;
    const hit=cache.get(key);
    if(hit&&Date.now()-hit.time<300000){setResponse({key,points:hit.points});return;}
    const ctrl=new AbortController();
    api<{points:DayPoint[]}>('/stations/'+encodeURIComponent(id)+'/history?fuel='+fuel+'&days='+days,ctrl.signal)
      .then(({points})=>{
        if(ctrl.signal.aborted)return;
        if(cache.size>=24)cache.delete(cache.keys().next().value!);
        cache.set(key,{time:Date.now(),points});
        setResponse({key,points});
      }).catch(()=>{if(!ctrl.signal.aborted)setResponse({key,points:[],error:'History unavailable. Try again later.'});});
    return ()=>ctrl.abort();
  },[id,fuel,days,key]);
  const current=response?.key===key?response:undefined;
  const loading=!!id&&!current,error=current?.error;
  const stats=historyStats(current?.points??[],days);
  return <section className="panel chart-panel">
    <div className="panel-heading"><div><h2><TrendingDown size={18} /> Price history</h2><p>{station?.name || 'Select a station to see its history'}</p></div>
      <select aria-label="History period" value={days} onChange={e => setDays(Number(e.target.value))}><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option></select></div>
    {stats.low!==null&&stats.high!==null&&<div className="history-summary">
      <strong>Low {formatPrice(stats.low)}p · High {formatPrice(stats.high)}p</strong>
      <span>{stats.change===null?'One observation':stats.change===0?'No net change':(stats.change>0?'Up ':'Down ')+formatPrice(Number(Math.abs(stats.change).toFixed(3)))+'p/l'} · {stats.changes} changes between recorded days</span>
      {stats.count<days&&<small>Partial history. Missing dates are gaps. Changes compare available observations only.</small>}
    </div>}
    <div className="chart-area">
      {loading ? <div className="empty">Loading price history…</div> : error ? <div role="alert" className="empty">{error}</div> : !stats.count ? <div className="empty">No observations yet. History builds as prices are collected.</div> :
      <ResponsiveContainer width="100%" height="100%"><LineChart data={stats.chart} margin={{ top: 16, right: 20, bottom: 0, left: -20 }} accessibilityLayer>
        <CartesianGrid stroke="var(--line)" vertical={false} strokeDasharray="3 5" />
        <XAxis dataKey="date" tickFormatter={d => new Date(d+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'})} tick={{fill:'var(--muted)', fontSize:12}} tickLine={false} axisLine={false} minTickGap={35} />
        <YAxis domain={['dataMin - 1', 'dataMax + 1']} tickFormatter={n => n.toFixed(0)} tick={{fill:'var(--muted)',fontSize:12}} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={{background:'var(--surface)',border:'1px solid var(--line)',borderRadius:8,color:'var(--text)'}} formatter={(v: number) => [`${formatPrice(v)} p/l`, 'Price']} labelFormatter={d => new Date(d+'T12:00:00').toLocaleDateString('en-GB')} />
        <Line type="linear" dataKey="price" stroke="var(--green)" strokeWidth={2.5} connectNulls={false} dot={{r:days>30?2:3}} activeDot={{r:5,fill:'var(--green)',stroke:'var(--surface)',strokeWidth:3}} isAnimationActive={false}/>
      </LineChart></ResponsiveContainer>}
    </div><div className="panel-foot">{demo ? 'Simulated history · not actual fuel prices' : 'FuelScope history · last observation per UTC day · p/l'}<span>{stats.count} of {days} UTC days</span></div>
  </section>;
}
