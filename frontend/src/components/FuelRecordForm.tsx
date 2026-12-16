import Disclosure from './Disclosure';
﻿import {useEffect,useRef,useState} from 'react';
import {fuelName,money,type Fuel} from '../types';
import {readGarage,ukDay,type Refuel} from '../personalData';
import {purchaseValues,validDay} from '../fuelSpending';

export default function FuelRecordForm({record,initialVehicleId,onSave,onCancel}:{record:Refuel|null;initialVehicleId?:string|null;onSave:(r:Refuel)=>boolean;onCancel:()=>void}){
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{heading.current?.focus();},[]);
 const [garage]=useState(readGarage),[id]=useState(()=>record?.id??crypto.randomUUID());
 const initial=record?.vehicleId??initialVehicleId??garage.selectedId??'';
 const vehicle=garage.vehicles.find(v=>v.id===initial);
 const [vehicleId,setVehicleId]=useState(initial),[fuel,setFuel]=useState<Fuel>(record?.fuel??vehicle?.fuel??'E10'),[date,setDate]=useState(record?.completed.slice(0,10)??ukDay()),[station,setStation]=useState(record?.station??'');
 const [litres,setLitres]=useState(record?String(record.litres):''),[price,setPrice]=useState(record?String(record.price):''),[total,setTotal]=useState(record?.totalPence!==undefined?String(record.totalPence/100):'');
 const [odometer,setOdometer]=useState(record?.odometer===undefined?'':String(record.odometer)),[fullTank,setFullTank]=useState(record?.fullTank??false),[notes,setNotes]=useState(record?.notes??''),[error,setError]=useState('');
 const [referencePrice,setReferencePrice]=useState(record?.referencePrice??0),[travelCost,setTravelCost]=useState(record?.travelCost??0);
 const values=purchaseValues(litres,price,total);
 function save(){if(!values||!validDay(date)||date>ukDay()||odometer!==''&&(!Number.isFinite(Number(odometer))||Number(odometer)<0||Number(odometer)>2000000)){setError('Check the date, mileage and purchase values. Enter any two of litres, price and total; all three must agree to within a penny.');return;}
  const v=garage.vehicles.find(x=>x.id===vehicleId);
  const next:Refuel={...(record??{id,manual:true,stationId:'',alternativeId:'',alternative:'',referencePrice:0,travelCost:0,collected:'',retailerUpdated:'',referenceUpdated:''}),completed:date,station:station.trim(),fuel,...values,...(record&&!record.manual?{referencePrice,travelCost}:{}),vehicleId:vehicleId||undefined,vehicleName:vehicleId?(v?.nickname??record?.vehicleName??'Removed vehicle'):undefined,odometer:odometer===''?undefined:Number(odometer),fullTank,notes:notes.trim()};
  if(onSave(next))onCancel();
 }
 return <form className="personal-details" onSubmit={e=>{e.preventDefault();save();}}><h3 ref={heading} tabIndex={-1}>{record?'Edit refuel':'Record a completed refuel'}</h3><p>Enter receipt values after filling up. No station search is required.</p><div className="personal-fields">
  <label>Vehicle<select value={vehicleId} onChange={e=>{setVehicleId(e.target.value);const v=garage.vehicles.find(x=>x.id===e.target.value);if(v&&!record)setFuel(v.fuel);}}><option value="">Unassigned</option>{vehicleId&&!garage.vehicles.some(v=>v.id===vehicleId)&&<option value={vehicleId}>{record?.vehicleName??'Removed vehicle'}</option>}{garage.vehicles.map(v=><option key={v.id} value={v.id}>{v.nickname}</option>)}</select></label>
  <label>Date<input type="date" required max={ukDay()} value={date} onChange={e=>setDate(e.target.value)}/></label>
  <label>Station (optional)<input maxLength={200} required={!!record&&!record.manual} value={station} onChange={e=>setStation(e.target.value)}/></label>
  <label>Fuel<select value={fuel} disabled={!!record&&!record.manual} onChange={e=>setFuel(e.target.value as Fuel)}>{(['E10','E5','B7_STANDARD'] as Fuel[]).map(f=><option key={f} value={f}>{fuelName[f]} ({f==='B7_STANDARD'?'B7':f})</option>)}</select></label>
  <label>Litres purchased<input type="number" min="0.1" max="200" step="any" value={litres} onChange={e=>setLitres(e.target.value)}/></label>
  <label>Price paid (pence/litre)<input type="number" min="0.01" max="10000" step="any" value={price} onChange={e=>setPrice(e.target.value)}/></label>
  <label>Total paid (£)<input type="number" min="0.01" max="20000" step="0.01" value={total} onChange={e=>setTotal(e.target.value)}/></label>
  <label>Odometer (miles, optional)<input type="number" min="0" max="2000000" step="0.1" value={odometer} onChange={e=>setOdometer(e.target.value)}/></label>
  <label className="personal-wide">Notes (optional)<textarea maxLength={1000} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
 </div><label className="personal-check"><input type="checkbox" checked={fullTank} onChange={e=>setFullTank(e.target.checked)}/>Tank filled completely</label>
 <p className="small" aria-live="polite">{values?`${values.litres.toFixed(2)} litres at ${values.price.toFixed(2)}p/l · ${money(values.totalPence/100)}`:'Enter any two purchase values. Leave the third blank to calculate it.'}</p>
 {record&&!record.manual&&<Disclosure title={<>Original savings comparison</>}><p>Against {record.alternative}. This is the original snapshot, not a reconstructed historical price.</p><div className="personal-fields"><label>Alternative price (p/l)<input type="number" required min="0.01" max="10000" step="any" value={referencePrice} onChange={e=>setReferencePrice(Number(e.target.value))}/></label><label>Additional travel fuel cost (?)<input type="number" min="0" max="10000" step="any" value={travelCost} onChange={e=>setTravelCost(Number(e.target.value))}/></label></div><p>Correct the purchase values above; the captured comparison and travel cost are retained.</p></Disclosure>}
 {error&&<p role="alert">{error}</p>}<div className="personal-actions"><button className="primary" data-sound="none">Save refuel</button><button type="button" className="secondary" onClick={onCancel}>Cancel</button></div></form>;
}
