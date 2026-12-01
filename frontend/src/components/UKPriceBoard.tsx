import {useEffect,useState} from 'react';
import {api,dateTime,formatPrice,type Fuel} from '../types';
type FuelStats={average:number|null;count:number;complete_seven_days:boolean;observed_from:string|null;observed_to:string|null;low:{price:number;station:{name:string;postcode:string;city:string;updated_at:string};observed_at:string}|null};
type Stats={mode:'demo'|'live';last_success:string|null;fuels:Record<Fuel,FuelStats>};
export type BoardColor='theme'|'amber'|'green'|'ice';
const segments:Record<string,string>={'0':'ab cdef'.replaceAll(' ',''),'1':'bc','2':'abged','3':'abgcd','4':'fgbc','5':'afgcd','6':'afgecd','7':'abc','8':'abcdefg','9':'abfgcd','-':'g'};
const lines:Record<string,[number,number,number,number]>={a:[6,3,18,3],b:[21,6,21,19],c:[21,25,21,38],d:[6,41,18,41],e:[3,25,3,38],f:[3,6,3,19],g:[6,22,18,22]};
function Digits({value}:{value:string}) {
 return <span className="led-digits" aria-label={`${value} pence per litre`} key={value}>{[...value].map((digit,i)=>digit==='.'?<svg key={i} viewBox="0 0 8 44" className="led-dot" aria-hidden="true"><circle cx="4" cy="40" r="2.5"/></svg>:<svg key={i} viewBox="0 0 24 44" aria-hidden="true">{Object.entries(lines).map(([id,[x1,y1,x2,y2]])=><line key={id} x1={x1} y1={y1} x2={x2} y2={y2} className={segments[digit]?.includes(id)?'lit':'unlit'}/>)}</svg>)}</span>;
}
export default function UKPriceBoard({color,onColor}:{color:BoardColor;onColor:(c:BoardColor)=>void}) {
 const [data,setData]=useState<Stats|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 useEffect(()=>{const ctrl=new AbortController();const refresh=()=>{void api<Stats>('/statistics/uk',ctrl.signal).then(r=>{setData(r);setError('');}).catch(()=>{if(!ctrl.signal.aborted)setError('UK figures could not refresh.');});};refresh();const timer=setInterval(()=>{if(!document.hidden)refresh();},60000);return()=>{ctrl.abort();clearInterval(timer);};},[attempt]);
 return <section className={`uk-price-board board-${color}`} aria-label="UK fuel price board"><header><div><span>F U E L S C O P E</span><h2>UK Fuel Prices</h2></div><select aria-label="Price board colour" value={color} onChange={e=>onColor(e.target.value as BoardColor)}><option value="theme">Theme</option><option value="amber">Amber</option><option value="green">Green</option><option value="ice">Ice blue</option></select></header>
 {data?.mode==='demo'&&<p className="board-note">Fictional demo figures. Not real UK prices.</p>}
 {(['E10','B7_STANDARD','E5'] as Fuel[]).map(f=>{const item=data?.fuels[f];return <div className="board-fuel" key={f}><div><strong>{f==='B7_STANDARD'?'Diesel':f==='E10'?'Unleaded':'Super'}</strong><small>{f==='B7_STANDARD'?'B7':f} · UK average</small></div><div className={!data&&!error?'board-loading':''}><Digits value={item?.average!=null?item.average.toFixed(1):'---.-'}/><small>p/l · {item?.count.toLocaleString()??'—'} eligible stations</small></div></div>;})}
 {(['E10','B7_STANDARD'] as Fuel[]).map(f=>{const item=data?.fuels[f];return <div className="board-low" key={f}><strong>{f==='E10'?'Unleaded':'Diesel'} · {item?.complete_seven_days?'7-day recorded low':'Available recorded low'}</strong>{item?.low?<><span>{formatPrice(item.low.price)}p/l · {item.low.station.name}</span><span>{item.low.station.city} {item.low.station.postcode}</span><small>{item.complete_seven_days?'Past seven days':`Partial observations: ${dateTime(item.observed_from)} to ${dateTime(item.observed_to)}`}</small><small>Retailer updated {dateTime(item.low.station.updated_at)}</small></>:<span>Insufficient recorded history</span>}</div>;})}
 <p className="board-note">All eligible validated prices are included, including unusual values. No retailer weighting. Partial records are not a complete seven-day comparison.</p>
 <footer>Last collection: {dateTime(data?.last_success??null)}</footer>{error&&<p className="board-note" role="status">{error} {data?'Showing previous figures.':''}<button className="text-button" onClick={()=>setAttempt(n=>n+1)}>Retry</button></p>}
 </section>;
}
