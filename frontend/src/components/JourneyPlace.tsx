import {android,getCurrentPosition} from '../platform';
import {useEffect,useRef,useState} from 'react';
import {LocateFixed,MapPin,Search} from 'lucide-react';
import {deviceArea} from '../preferences';
import {api,type Location} from '../types';
import {playSound} from '../sounds';

export default function JourneyPlace({departure=false,value,onChange}:{
  departure?:boolean;value:Location|null;onChange:(place:Location|null)=>void;
}){
  const label=departure?'Departure':'Destination';
  const [text,setText]=useState(''),[matches,setMatches]=useState<Location[]>([]);
  const [busy,setBusy]=useState(''),[error,setError]=useState('');
  const request=useRef<AbortController|null>(null);
  useEffect(()=>()=>request.current?.abort(),[]);
  function reset(){
    request.current?.abort();
    setBusy('');setError('');setMatches([]);
  }
  function choose(place:Location){
    reset();setText(place.source==='device'?'':place.name);onChange(place);
  }
  async function search(){
    if(busy||text.trim().length<2)return;
    reset();
    const ctrl=request.current=new AbortController();
    setBusy('Finding places…');
    try{
      const response=await api<{results:Location[]}>('/search?q='+encodeURIComponent(text.trim()),ctrl.signal);
      if(ctrl.signal.aborted)return;
      const places=response.results.filter(p=>deviceArea(p.latitude,p.longitude,0));
      if(!places.length)setError('No UK match. Try a full postcode or a town.');
      else if(places.length===1)choose(places[0]);
      else setMatches(places);
    }catch{if(!ctrl.signal.aborted)setError('Place search unavailable. Try again shortly.');}
    finally{if(!ctrl.signal.aborted)setBusy('');}
  }
  function locate(){
    reset();
    if(!android&&!navigator.geolocation){setError('Location unavailable. Enter a UK town or postcode.');return;}
    const ctrl=request.current=new AbortController();
    setBusy('Finding your position…');
    getCurrentPosition(({coords})=>{
      if(ctrl.signal.aborted)return;
      const area=deviceArea(coords.latitude,coords.longitude,coords.accuracy);
      if(!area||!Number.isFinite(coords.accuracy)||coords.accuracy>2000){
        setBusy('');setError('No reliable UK position. Enter a town or postcode.');return;
      }
      choose(area);playSound('location');
    },e=>{
      if(ctrl.signal.aborted)return;
      setBusy('');setError((e.code===1?'Location permission declined.':e.code===3?'Location timed out.':'Location unavailable.')+' Enter a UK town or postcode.');
    },{enableHighAccuracy:true,maximumAge:0,timeout:10000});
  }
  return <div className="journey-place">
    <strong><MapPin size={16} aria-hidden="true"/>{label}</strong>
    {value?<div className="journey-chosen"><span>{value.name}{value.source==='device'?' · approx. ±'+Math.round(value.accuracy??0)+' m':''}</span>
      <button className="text-button" aria-label={'Change '+label.toLowerCase()} onClick={()=>{reset();onChange(null);}}>Change</button></div>:<>
      <form autoComplete="off" onSubmit={e=>{e.preventDefault();void search();}}>
        <input type="search" aria-label={label+' town or postcode'} placeholder="UK town or postcode" maxLength={120} value={text} onChange={e=>{reset();setText(e.target.value);}}/>
        <button className="secondary" aria-label={'Find '+label.toLowerCase()} disabled={!!busy||text.trim().length<2}><Search size={18}/>Find</button>
      </form>
      {departure&&<button className="text-button" disabled={!!busy} onClick={locate}><LocateFixed size={17}/>Use my current location</button>}
      {busy&&<small role="status">{busy}</small>}
      {error&&<small role="alert">{error}</small>}
      {matches.map((p,i)=><button className="secondary" key={i} onClick={()=>choose(p)}>{p.name}</button>)}
    </>}
  </div>;
}
