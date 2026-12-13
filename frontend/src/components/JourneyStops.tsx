import {useEffect,useMemo,useState} from 'react';
import {api,dateTime,formatPrice,money,priceWarning,type Fuel,type Location,type Results} from '../types';
import {choices,fresh,stationKey} from '../journey';
import {olderSnapshot,reuseRecords,subscribeRefresh} from '../refresh';
import {collectionLabel} from '../collectionLabel';
import {reportedOpen} from '../stationFilters';
import Disclosure from './Disclosure';
import StationDetails from './StationDetails';
import RetailerLogo from './RetailerLogo';

type Load={key:string;data?:Results;error?:boolean};

export function useStops(place:Location|null,fuel:Fuel,radius:number,online:boolean){
  const key=stationKey(place,fuel,radius);
  const [load,setLoad]=useState<Load>({key:''}),[attempt,retry]=useState(0);
  const [pick,setPick]=useState({key,id:''});
  if(pick.key!==key)setPick({key,id:''});
  useEffect(()=>{
    if(!key||!online)return;
    const ctrl=new AbortController();
    let pending=false;
    async function refresh(){
      if(pending||ctrl.signal.aborted)return;
      pending=true;
      try{
        const data=await api<Results>(key,ctrl.signal);
        if(!ctrl.signal.aborted)setLoad(old=>{
          const previous=old.key===key?old.data:undefined;
          if(olderSnapshot(previous?.status.last_success,data.status.last_success))return old;
          return {key,data:{...data,stations:reuseRecords(previous?.stations,data.stations)}};
        });
      }catch{
        if(!ctrl.signal.aborted)setLoad(old=>({key,error:true,data:old.key===key?old.data:undefined}));
      }finally{pending=false;}
    }
    void refresh();
    const unsubscribe=subscribeRefresh(refresh);
    return ()=>{ctrl.abort();unsubscribe();};
  },[key,online,attempt]);
  const current=key&&load.key===key?load:null;
  const data=current?.data,failed=!!current?.error;
  const rows=useMemo(()=>choices(data?.stations??[],fuel,radius),[data?.stations,fuel,radius]);
  const id=pick.key===key?pick.id:'';
  const station=id?rows.find(s=>s.id===id):rows[0];
  const valid=online&&!failed&&fresh(data?.status);
  return {key,rows,station,data,valid,failed,online,id,
    choose:(id:string)=>setPick({key,id}),retry:()=>retry(n=>n+1)};
}

export default function JourneyStops({stop,label,litres,saved,onSave,onPick}:{
  stop:ReturnType<typeof useStops>;onPick:()=>void;label:string;litres:number|null;saved:string[];onSave:(id:string)=>void;
}){
  const [open,setOpen]=useState(false);
  const {data,station:s,rows,failed,online,valid}=stop;
  const status=data?.status;
  const hours=s?reportedOpen(s):null;
  const demo=status?.mode==='demo';
  return <section className="journey-stop" aria-label={label}>
    <h3>{label}</h3>
    {!online&&<small role="status">Offline. Estimates based on station prices are paused.</small>}
    {failed&&online&&<div role="status">Could not refresh prices. <button className="text-button" onClick={stop.retry}>Retry</button></div>}
    {!data&&!failed&&online&&<p role="status">Checking local prices…</p>}
    {status&&<small>{!valid&&online&&!failed&&!demo?'Retained or unavailable data':collectionLabel(status,!online,failed)} · {dateTime(status.last_success)}</small>}
    {data&&!rows.length&&<p>{valid?'No matching stations. Try a wider radius.':'No current results available.'}</p>}
    {rows.length>0&&<>
      {!s&&<p role="status">Your station is no longer in these results. Choose another.</p>}
      {rows.length>1||!s?<label className="personal-label">Compare station
        <select value={stop.id} onChange={e=>{onPick();stop.choose(e.target.value);setOpen(false);}}>
          <option value="">Automatic · lowest unflagged first</option>
          {!s&&<option disabled value={stop.id}>Unavailable</option>}
          {rows.map(row=><option key={row.id} value={row.id}>{formatPrice(row.price)}p · {row.name} · {row.postcode}{row.price_warning?' · Check price':''}</option>)}
        </select>
      </label>:null}
      {s&&<>
        <div className="personal-station"><RetailerLogo brand={s.brand}/><div><strong>{s.name}</strong>
          <small>{s.postcode} · {s.distance?.toFixed(1)} mi straight-line</small></div>
          <strong>{formatPrice(s.price)}<small>p / litre</small></strong></div>
        {s.price_warning&&<p className="quality-note">{priceWarning}</p>}
        {valid&&!s.price_warning&&litres!==null&&<strong>{money(s.price*litres/100)} for {litres} litres</strong>}
        <small>{hours===null?'Hours unknown':hours?'Usually open now':'Outside usual hours'} · Retailer updated {dateTime(s.updated_at)}</small>
        <Disclosure title="Details, save & directions" open={open} onOpenChange={setOpen}>
          {open&&<StationDetails key={s.id} station={s} demo={demo} saved={saved.includes(s.id)}
            onSave={()=>onSave(s.id)} collected={status?.last_success} average={!data?.listing_limited?data?.average:null}/>}
        </Disclosure>
      </>}
    </>}
  </section>;
}
