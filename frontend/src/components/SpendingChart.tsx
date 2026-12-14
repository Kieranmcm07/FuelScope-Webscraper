import Disclosure from './Disclosure';
import {useMemo,useState} from 'react';
import {Bar,BarChart,Line,LineChart,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {fuelName} from '../types';
import type {Refuel} from '../personalData';
import {paidPence,type EconomyPoint} from '../fuelSpending';

export default function SpendingChart({records,economy}:{records:Refuel[];economy:EconomyPoint[]}){
 const [view,setView]=useState(()=>records.length && records[0].completed.slice(0,7)===records.at(-1)?.completed.slice(0,7)?'day':'spend');
 const data=useMemo(()=>{
  if(view==='economy')return economy.slice(-60).map(p=>({label:`${p.completed.slice(0,10)} · ${records.find(r=>r.id===p.id)?.vehicleName??'Vehicle'}`,value:Number(p.mpg.toFixed(1))}));
  if(view==='price')return [...records].sort((a,b)=>a.completed.localeCompare(b.completed)).slice(-60).map(r=>({label:r.completed.slice(0,10),value:r.price}));
  const groups=new Map<string,{label:string;value:number}>();
  for(const r of records){const key=view==='vehicle'?r.vehicleId??'unassigned':view==='fuel'?r.fuel:r.completed.slice(0,view==='year'?4:view==='day'?10:7),label=view==='vehicle'?r.vehicleName??'Unassigned':view==='fuel'?fuelName[r.fuel]:key;
   const item=groups.get(key)??{label,value:0};item.value+=view==='litres'?r.litres:paidPence(r)/100;groups.set(key,item);}
  const ordered=[...groups].sort(([a],[b])=>a.localeCompare(b));
  return (view==='day'?ordered.slice(-60):ordered).map(([,v])=>({...v,value:Number(v.value.toFixed(2))}));
 },[records,economy,view]);
 const unit=view==='litres'?'litres':view==='price'?'p/l':view==='economy'?'UK MPG':'£';
 const axes=<><XAxis dataKey="label" tick={{fontSize:11,fill:'var(--muted)'}} minTickGap={30}/><YAxis width={50} tick={{fontSize:11,fill:'var(--muted)'}}/><Tooltip contentStyle={{background:'var(--surface)',color:'var(--text)',borderColor:'var(--line)'}} formatter={v=>[`${v} ${unit}`,'Recorded']}/></>;
 return <div className="spending-chart"><label className="personal-label">Chart<select value={view} onChange={e=>setView(e.target.value)}><option value="spend">Monthly spending (£)</option><option value="year">Yearly spending (£)</option><option value="day">Spending by date (£, latest 60)</option><option value="litres">Monthly litres</option><option value="price">Purchase prices (latest 60)</option><option value="vehicle">Spending by vehicle</option><option value="fuel">Spending by fuel</option><option value="economy">Recorded economy (latest 60)</option></select></label>{data.length?<><small>Only dates and categories with records are shown. Gaps may mean missing visits.</small><div className="spending-plot" role="img" aria-label={`Recorded fuel chart in ${unit}. Values available in the table below.`}><ResponsiveContainer width="100%" height="100%">{view==='price'?<LineChart data={data} margin={{right:12,top:10,bottom:5}}>{axes}<Line dataKey="value" type="linear" stroke="var(--blue)" dot={{r:3}} isAnimationActive={false}/></LineChart>:<BarChart data={data} margin={{right:12,top:10,bottom:5}}>{axes}<Bar dataKey="value" fill="var(--blue)" radius={[4,4,0,0]} isAnimationActive={false}/></BarChart>}</ResponsiveContainer></div><Disclosure title={<>View chart values</>}><table className="personal-table"><thead><tr><th scope="col">Period or category</th><th scope="col">{unit}</th></tr></thead><tbody>{data.map((v,i)=><tr key={i}><th scope="row">{v.label}</th><td>{v.value.toFixed(2)}</td></tr>)}</tbody></table></Disclosure></>:<p>No records available for this chart.</p>}</div>;
}
