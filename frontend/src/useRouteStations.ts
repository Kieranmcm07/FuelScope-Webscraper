import {useEffect,useMemo,useState} from 'react';
import {api,type Fuel,type Status} from './types';
import {fresh} from './journey';
import {olderSnapshot} from './refresh';
import {latestOnly} from './routeOptions';
import type {Geometry,Candidate,Site} from './routeGeometry';

type Index={fuel:Fuel;last_success:string;stations:Site[]};
const empty:Candidate[]=[];
export function useRouteStations(route:Geometry|null,radius:number,fuel:Fuel,online:boolean,status?:Status|null){
  const [data,setData]=useState<Index|null>(null);
  const [failed,setFailed]=useState(false);
  const [attempt,retry]=useState(0);
  const stamp=status?.last_success;
  const enabled=!!route;
  useEffect(()=>{
    if(!enabled){setData(null);setFailed(false);return;}
    if(!online)return;
    setFailed(false);
    return latestOnly(signal=>api<Index>('/journey/stations?fuel='+fuel,signal),next=>{
      if(next.fuel!==fuel||!Array.isArray(next.stations)||next.stations.length>20000||
         !Number.isFinite(Date.parse(next.last_success))||olderSnapshot(stamp,next.last_success)){
        setFailed(true);return;
      }
      setData(old=>old?.fuel===fuel&&
        (old.last_success===next.last_success||olderSnapshot(old.last_success,next.last_success))?old:next);
    },()=>setFailed(true));
  },[enabled,online,fuel,stamp,attempt]);
  const index=data?.fuel===fuel?data:null;
  const work=useMemo(()=>route&&index?{route,stations:index.stations,radius}:null,[route,index,radius]);
  const [result,setResult]=useState<{work:typeof work;rows:Candidate[];error?:string}|null>(null);
  useEffect(()=>{
    if(!work){setResult(null);return;}
    let worker:Worker;
    const error=()=>setResult({work,rows:empty,error:'Unable to match this track. Try a shorter file or manual mileage.'});
    try{
      worker=new Worker(new URL('./corridor.worker.ts',import.meta.url),{type:'module'});
      worker.onmessage=({data})=>{setResult({work,rows:data.rows??empty,error:data.error});worker.terminate();};
      worker.onerror=()=>{error();worker.terminate();};
      worker.postMessage(work);
    }catch{error();}
    return ()=>{worker?.terminate();};
  },[work]);
  const matched=work&&result?.work===work?result:null;
  return {rows:matched?.rows??empty,stamp:index?.last_success,failed,
    valid:!!index&&online&&!failed&&fresh(status??undefined)&&stamp===index.last_success,
    loading:online&&!failed&&!matched,error:matched?.error,retry:()=>retry(n=>n+1)};
}
