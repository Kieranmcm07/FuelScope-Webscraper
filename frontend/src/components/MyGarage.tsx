import {playSound} from '../sounds';
import Disclosure from './Disclosure';
﻿import {useConfirm} from './useConfirm';
import {haptic} from '../haptics';
import {useEffect,useMemo,useState} from 'react';
import {CarFront,Check,Plus} from 'lucide-react';
import {fuelName,money,type Fuel,type Results} from '../types';
import {personalKeys,readGarage,readRefuels,ukDay,saveGarage,validGarage,type GarageVehicle} from '../personalData';
import {recordedEconomy,spendingSummary} from '../fuelSpending';
import {vehicleEstimates} from '../vehicleEstimates';

const newVehicle=():GarageVehicle=>({id:crypto.randomUUID(),nickname:'My car',makeModel:'',fuel:'E10',tank:50,mpg:40,refill:40,colour:'#568bbd'});
export default function MyGarage({onCalculator,onFuel,onRefuel,data,fuel}:{onCalculator:()=>void;onFuel:(fuel:Fuel)=>void;onRefuel:(id:string)=>void;data:Results|null;fuel:Fuel}){
  const confirmation=useConfirm(),[garage,setGarage]=useState(readGarage),[edit,setEdit]=useState<GarageVehicle|null>(null),[message,setMessage]=useState('');
  const [records]=useState(readRefuels),economy=useMemo(()=>recordedEconomy(records),[records]);
  const selected=garage.vehicles.find(v=>v.id===garage.selectedId);
  useEffect(()=>{const sync=(e:StorageEvent)=>{if(e.key===personalKeys.garage)setGarage(readGarage());};window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync);},[]);
  function persist(next:typeof garage){if(!saveGarage(next)){haptic('warning');playSound('warning');setMessage('Could not save your garage. Check the details and browser storage permissions.');return false;}setGarage(next);setMessage('Garage saved on this device.');return true;}
  function save(){if(!edit)return;const current=readGarage(),vehicle={...edit,nickname:edit.nickname.trim(),makeModel:edit.manufacturer||edit.model?[edit.manufacturer,edit.model].filter(Boolean).join(' '):edit.makeModel};
    const next={...current,vehicles:[...current.vehicles.filter(v=>v.id!==vehicle.id),vehicle],selectedId:current.selectedId??vehicle.id};
    if(!validGarage(next)){haptic('warning');playSound('warning');setMessage('Enter a name, a 1–200 litre tank, 1–200 UK MPG and a refill no larger than the tank. Check optional year and mileage.');return;}
    if(persist(next)){setEdit(null);haptic();playSound('confirmation');}
  }
  const price=(v:GarageVehicle)=>data?.status.mode==='live'&&data.status.last_success&&v.fuel===fuel?data.average:null;
  return <section className="personal-panel">{confirmation.dialog}<p>Vehicles stay on this device. Your selected vehicle sets the calculator defaults.</p>
    <>{records.some(r=>!r.vehicleId)&&<p className="small">Assign older refuels to a vehicle in Fuel spending & savings.</p>}</>
    <div className="garage-cards">{garage.vehicles.map(v=>{const estimate=vehicleEstimates(v.tank,v.tank,v.mpg,0,price(v));return <article className={`garage-card ${v.id===garage.selectedId?'selected':''}`} key={v.id}>
      <div className="garage-profile"><CarFront size={48} style={{color:v.colour||'var(--blue)'}} aria-hidden="true"/><div><h2>{v.nickname}</h2><p>{[v.makeModel,v.year].filter(Boolean).join(' · ')||'Vehicle profile'}</p><small>{fuelName[v.fuel]} · {v.id===garage.selectedId?'Selected default':'Saved vehicle'}</small></div></div>
      <dl className="personal-metrics"><div><dt>Tank / typical refill</dt><dd>{v.tank} / {v.refill} litres</dd></div><div><dt>Estimated / recorded economy</dt><dd>{v.mpg} / {economy.filter(p=>p.vehicleId===v.id).at(-1)?.mpg.toFixed(1)??'?'} UK MPG</dd></div><div><dt>Estimated full range</dt><dd>{estimate?.range.toFixed(0)} miles</dd></div><div><dt>Estimated full tank</dt><dd>{estimate?.fullCost==null?'Price unavailable':money(estimate.fullCost)}</dd></div><div><dt>Recorded spending this month</dt><dd>{money(spendingSummary(records,ukDay().slice(0,7)+'-01',ukDay(),v.id).pence/100)}</dd></div></dl>
      {price(v)!==null&&<small>Cost uses the loaded {fuelName[v.fuel].toLowerCase()} search average, {price(v)?.toFixed(1)}p/l. Check current pump prices.</small>}
      <div className="personal-actions"><button className="secondary" aria-pressed={v.id===garage.selectedId} onClick={()=>persist({...readGarage(),selectedId:v.id})}><Check size={16}/>{v.id===garage.selectedId?'Selected':'Use vehicle'}</button><button className="primary" onClick={()=>onRefuel(v.id)}>Quick refuel</button><button className="text-button" onClick={()=>setEdit(v)}>Edit</button><button className="text-button" onClick={()=>confirmation.ask(`Delete ${v.nickname}? Its fuel records will be kept with its recorded vehicle name.`,()=>{const current=readGarage(),vehicles=current.vehicles.filter(x=>x.id!==v.id);persist({...current,vehicles,selectedId:current.selectedId===v.id?vehicles[0]?.id??null:current.selectedId});})}>Delete</button></div>
    </article>;})}</div>
    {!garage.vehicles.length&&<p>No vehicles yet. Add your everyday car to prefill fuel estimates.</p>}
    {!edit&&<button className="secondary" disabled={garage.vehicles.length>=20} onClick={()=>{setEdit(newVehicle());setMessage('');}}><Plus size={17}/>Add vehicle</button>}
    {edit&&<form onSubmit={e=>{e.preventDefault();save();}} className="personal-details"><h3>{garage.vehicles.some(v=>v.id===edit.id)?'Edit vehicle':'Add vehicle'}</h3><div className="personal-fields">
      <label>Nickname<input required maxLength={80} value={edit.nickname} onChange={e=>setEdit({...edit,nickname:e.target.value})}/></label>
      {(['manufacturer','model'] as const).map(k=><label key={k}>{k==='manufacturer'?'Manufacturer':'Model'} (optional)<input maxLength={80} value={edit[k]??''} onChange={e=>setEdit({...edit,[k]:e.target.value})}/></label>)}
      {edit.makeModel&&!edit.manufacturer&&!edit.model&&<p className="small">Existing make/model: {edit.makeModel}. Retained unless replaced above.</p>}
      <label>Model year (optional)<input type="number" min="1886" max="2100" value={edit.year??''} onChange={e=>setEdit({...edit,year:e.target.value===''?undefined:Number(e.target.value)})}/></label>
      <label>Fuel<select value={edit.fuel} onChange={e=>setEdit({...edit,fuel:e.target.value as Fuel})}>{(['E10','E5','B7_STANDARD'] as Fuel[]).map(f=><option key={f} value={f}>{fuelName[f]} ({f==='B7_STANDARD'?'B7':f})</option>)}</select></label>
      {(['tank','mpg','refill'] as const).map(k=><label key={k}>{k==='tank'?'Tank capacity (litres)':k==='mpg'?'Estimated economy (UK MPG)':'Typical refill (litres)'}<input required type="number" min="1" max={k==='refill'?edit.tank:200} step="0.1" value={edit[k]||''} onChange={e=>setEdit({...edit,[k]:Number(e.target.value)})}/></label>)}
      <label>Current odometer (miles, optional)<input type="number" min="0" max="2000000" step="0.1" value={edit.odometer??''} onChange={e=>setEdit({...edit,odometer:e.target.value===''?undefined:Number(e.target.value)})}/></label>
      <label>Vehicle colour<input type="color" value={edit.colour??'#568bbd'} onChange={e=>setEdit({...edit,colour:e.target.value})}/></label>
    </div><div className="personal-actions"><button className="primary" data-sound="none">Save vehicle</button><button type="button" className="secondary" onClick={()=>setEdit(null)}>Cancel</button></div></form>}
    {selected&&<><div className="personal-actions"><button className="secondary" onClick={onCalculator}>Open fuel calculator</button><button className="secondary" onClick={()=>{onFuel(selected.fuel);setMessage(`Search fuel set to ${fuelName[selected.fuel]}.`);}}>Search for this vehicle's fuel</button></div><RangeCalculator key={`${selected.id}:${selected.mpg}:${selected.tank}`} vehicle={selected} initialPrice={price(selected)}/></>}
    {message&&<p role="status">{message}</p>}
  </section>;
}
function RangeCalculator({vehicle,initialPrice}:{vehicle:GarageVehicle;initialPrice:number|null}){
  const [unit,setUnit]=useState('percent'),[remaining,setRemaining]=useState('50'),[mpg,setMpg]=useState(String(vehicle.mpg)),[distance,setDistance]=useState(''),[price,setPrice]=useState(initialPrice?.toFixed(1)??'');
  const litres=unit==='percent'?Number(remaining)*vehicle.tank/100:Number(remaining);
  const result=remaining!==''&&mpg!==''?vehicleEstimates(vehicle.tank,litres,Number(mpg),distance===''?0:Number(distance),price===''?null:Number(price)):null;
  return <Disclosure className="personal-details" title={<>Estimated remaining range · {vehicle.nickname}</>}><p>Estimates from your inputs, not live vehicle telemetry. Allow a safety margin; actual consumption varies.</p><div className="personal-fields">
    <label>Remaining fuel unit<select value={unit} onChange={e=>{setUnit(e.target.value);setRemaining('');}}><option value="percent">Percentage of tank</option><option value="litres">Litres</option></select></label>
    <label>Remaining fuel ({unit==='percent'?'%':'litres'})<input type="number" min="0" max={unit==='percent'?100:vehicle.tank} step="0.1" value={remaining} onChange={e=>setRemaining(e.target.value)}/></label>
    <label>Economy (UK MPG)<input type="number" min="1" max="200" step="0.1" value={mpg} onChange={e=>setMpg(e.target.value)}/></label>
    <label>Intended journey (miles)<input type="number" min="0" max="10000" step="0.1" value={distance} onChange={e=>setDistance(e.target.value)}/></label>
    <label>Estimated fuel price (p/l)<input type="number" min="0.01" max="10000" step="any" value={price} onChange={e=>setPrice(e.target.value)}/><small>{initialPrice===null?'Enter a price to estimate costs.':'Prefilled from your loaded search average; adjust if needed.'}</small></label>
  </div>{result?<dl className="personal-metrics" aria-live="polite"><div><dt>Remaining range</dt><dd>{result.range.toFixed(0)} miles</dd></div><div><dt>Journey fuel needed</dt><dd>{distance===''?'Enter a journey':`${result.needed.toFixed(2)} litres`}</dd></div><div><dt>Journey fuel cost</dt><dd>{distance===''?'Enter a journey':result.journeyCost===null?'Enter a price':money(result.journeyCost)}</dd></div><div><dt>Fill remaining capacity</dt><dd>{result.fillCost===null?'Enter a price':money(result.fillCost)}</dd></div></dl>:<p>Enter valid remaining fuel, economy and journey distance.</p>}</Disclosure>;
}
