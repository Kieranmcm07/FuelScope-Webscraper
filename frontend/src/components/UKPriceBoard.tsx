import type {Market,HistoryRange} from '../market';
import {priceWarning} from '../types';
import Disclosure from './Disclosure';
import {lazy,Suspense,memo,useEffect,useRef,useState} from 'react';
import {api,dateTime,formatPrice,type Fuel} from '../types';
import {mobileQuery} from '../mobileLayout';
import {subscribeRefresh,olderSnapshot} from '../refresh';
const UKDashboard=lazy(()=>import('./UKDashboard'));
type Change={coverage_verified?:boolean;difference:number;from:string;to:string;from_count:number;to_count:number};
type Extreme={price:number;tied_count:number;station:{price_warning?:boolean;name:string;brand:string;city:string;postcode:string;updated_at:string}};
export type FuelStats={market?:Market;ranges?:Partial<Record<7|30,HistoryRange>>;flagged_count?:number;comparison_note?:string;changes?:Partial<Record<'24h'|'7d'|'30d',Change|null>>;history?:{observed_at:string;average:number|null;count:number}[];current_lowest?:Extreme|null;current_highest?:Extreme|null;average:number|null;count:number;complete_seven_days:boolean;observed_from:string|null;observed_to:string|null;low:{price_warning?:boolean;price:number;station:{name:string;postcode:string;city:string;updated_at:string};observed_at:string}|null};
export type Stats={mode:'demo'|'live';last_success:string|null;fuels:Record<Fuel,FuelStats>};
const segments:Record<string,string>={'0':'abcdef','1':'bc','2':'abged','3':'abgcd','4':'fgbc','5':'afgcd','6':'afgecd','7':'abc','8':'abcdefg','9':'abfgcd','-':'g'};
const shapes:Record<string,string>={a:'5,1 21,1 24,4 21,7 5,7 2,4',b:'22,8 25,5 28,8 28,23 25,26 22,23',c:'22,31 25,28 28,31 28,46 25,49 22,46',d:'5,47 21,47 24,50 21,53 5,53 2,50',e:'0,31 3,28 6,31 6,46 3,49 0,46',f:'0,8 3,5 6,8 6,23 3,26 0,23',g:'5,24 21,24 24,27 21,30 5,30 2,27'};
const Digits=memo(function Digits({value}:{value:string}) {
 return <span className="led-digits" aria-label={value.includes('-')?'Average unavailable':`${value} pence per litre`}>{[...value].map((digit,i)=>digit==='.'?<svg key={i} viewBox="0 0 8 54" className="led-dot" aria-hidden="true"><circle cx="4" cy="50" r="3"/></svg>:<svg key={`${i}:${digit}`} viewBox="0 0 28 54" className={digit==='-'?'led-pending':'led-digit'} aria-hidden="true">{Object.entries(shapes).map(([id,points])=><polygon key={id} points={points} className={segments[digit]?.includes(id)?'lit':'unlit'}/>)}</svg>)}</span>;
});
function UKPriceBoard({dashboard=false,onTrends}:{dashboard?:boolean;onTrends?:()=>void}) {
 const [data,setData]=useState<Stats|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 const [lowsOpen,setLowsOpen]=useState(()=>!matchMedia(mobileQuery).matches);
 useEffect(()=>{const media=matchMedia(mobileQuery),update=()=>setLowsOpen(!media.matches);media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
 const latest=useRef<Stats|null>(null);
 const [starting,setStarting]=useState(false);const powered=!!data;
 useEffect(()=>{if(!powered)return;setStarting(true);const timer=setTimeout(()=>setStarting(false),650);return()=>clearTimeout(timer);},[powered]);
 useEffect(()=>{let controller:AbortController|null=null,disposed=false;
 const refresh=()=>{if(controller)return;controller=new AbortController();const ctrl=controller;
 void api<Stats>(dashboard?'/statistics/uk?view=market':'/statistics/uk?view=board',ctrl.signal).then(r=>{if(disposed||ctrl.signal.aborted||olderSnapshot(latest.current?.last_success,r.last_success))return;
 if(JSON.stringify(latest.current)!==JSON.stringify(r)){latest.current=r;setData(r);}setError('');
 }).catch(()=>{if(!disposed&&!ctrl.signal.aborted)setError('UK figures could not refresh.');}).finally(()=>{controller=null;});};
 refresh();const unsubscribe=subscribeRefresh(refresh);return()=>{disposed=true;controller?.abort();unsubscribe();};},[attempt,dashboard]);

 const retry=error&&<p className="board-note" role="status">{error} {data?'Showing previous figures.':''}<button className="text-button" onClick={()=>setAttempt(n=>n+1)}>Retry</button></p>;
 const board=<section className={`uk-price-board board-amber ${data?'board-powered':''} ${starting?'board-starting':''}`} aria-label="UK fuel price board"><header><div><span>F U E L S C O P E</span><h2>UK Fuel Prices</h2></div><span className="board-unit">PENCE<br/>PER LITRE</span></header>
 {data?.mode==='demo'&&<p className="board-note">Fictional demo figures. Not real UK prices.</p>}
 <div className="board-averages">{(['E10','B7_STANDARD','E5'] as Fuel[]).map(f=>{const item=data?.fuels[f];return <div className="board-fuel" data-fuel={f} key={f}><div><strong>{f==='B7_STANDARD'?'Diesel':f==='E10'?'Unleaded':'Super'}</strong><small>{f==='B7_STANDARD'?'B7':f} · UK average</small></div><div className={!data&&!error?'board-loading':''}><Digits value={item?.average!=null?item.average.toFixed(1):'---.-'}/><small>p/l · {item?.count.toLocaleString()??'—'} eligible stations</small></div></div>;})}
 </div><Disclosure className="board-records" open={lowsOpen} onOpenChange={setLowsOpen} title={<>Recorded lows & methodology</>}>
 {(['E10','B7_STANDARD'] as Fuel[]).map(f=>{const item=data?.fuels[f];return <div className="board-low" key={f}><strong>{f==='E10'?'Unleaded':'Diesel'} · {item?.complete_seven_days?'7-day recorded low':'Available recorded low'}</strong>{item?.low?<><span>{formatPrice(item.low.price)}p/l · {item.low.station.name}</span>{item.low.price_warning&&<small>{priceWarning}</small>}<span>{item.low.station.city} {item.low.station.postcode}</span><small>{item.complete_seven_days?'Past seven days':`Partial observations: ${dateTime(item.observed_from)} to ${dateTime(item.observed_to)}`}</small><small>Retailer updated {dateTime(item.low.station.updated_at)}</small></>:<span>Insufficient recorded history</span>}</div>;})}
 <p className="board-note">Eligible means open stations with a valid price for this fuel. All eligible prices are included, including unusual values. No retailer weighting. Historical warnings mark lows at least 40% and 30p below the collection average with 30+ stations. Partial records are not a complete seven-day comparison.</p>
 </Disclosure>{data&&onTrends&&<button className="board-trends-button secondary" onClick={onTrends}>View price trends</button>}
 <footer>Last collection: {dateTime(data?.last_success??null)}</footer>{!dashboard&&retry}
 </section>;
 if(!dashboard)return board;
 const loading=<p role="status" className="empty">Loading UK market data…</p>;
 return <>{retry}{data?<Suspense fallback={loading}><UKDashboard data={data}/></Suspense>:!error&&loading}
   {data&&<Disclosure title="Forecourt board & recorded lows">{board}</Disclosure>}</>;
}

export default memo(UKPriceBoard);
