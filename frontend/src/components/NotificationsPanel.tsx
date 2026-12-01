import { Bell, Trash2 } from 'lucide-react';
import { dateTime, fuelName, type Fuel, type Station } from '../types';
import type { Notice, PriceAlert } from '../notifications';
import { useState } from 'react';

export function AlertEditor({station,fuel,onAdd}:{station:Station;fuel:Fuel;onAdd:(rule:PriceAlert)=>void}) {
  const [threshold,setThreshold]=useState('');
  return <form className="alert-editor" onSubmit={e=>{e.preventDefault();const amount=Number(threshold);if(amount>0&&amount<1000){onAdd({id:`${station.id}:${fuel}`,stationId:station.id,stationName:station.name,fuel,threshold:amount});setThreshold('');}}}><label>Alert below this {fuelName[fuel].toLowerCase()} price <span><input aria-label="Alert threshold in pence per litre" type="number" min="0.001" max="999.999" step="any" value={threshold} onChange={e=>setThreshold(e.target.value)} required placeholder="p / litre"/><button className="secondary" type="submit"><Bell size={16}/>Set alert</button></span></label><p>Checks while FuelScope is open. No email or background push notifications.</p></form>;
}
type Props={notices:Notice[];alerts:PriceAlert[];stations:Station[];onClear:()=>void;onRemove:(id:string)=>void;onSave:(rule:PriceAlert)=>void;onPause:(id:string)=>void;onRead:()=>void;onTest:()=>void;demo:boolean};
export default function NotificationsPanel({notices,alerts,stations,onClear,onRemove,onSave,onPause,onRead,onTest,demo}:Props) {
  const [editing,setEditing]=useState<PriceAlert|null>(null),[creating,setCreating]=useState(false),[stationId,setStationId]=useState(''),[fuel,setFuel]=useState<Fuel>('E10'),[threshold,setThreshold]=useState('');
  function edit(rule:PriceAlert){setEditing(rule);setStationId(rule.stationId);setFuel(rule.fuel);setThreshold(String(rule.threshold));setCreating(true);}
  return <div className="notifications-panel"><div className="notification-actions"><button className="primary" onClick={()=>{setEditing(null);setStationId(stations[0]?.id??'');setCreating(true);}} disabled={demo}><Bell size={17}/>Create Price Alert</button><button className="secondary" onClick={onTest}>Test notification</button></div>
    <p>Local alerts check while FuelScope is open in a visible tab. No email or background push delivery. {demo?'Live alerts are disabled for fictional demo prices.':''}</p>
    {creating&&<form className="alert-form" onSubmit={e=>{e.preventDefault();const chosen=stations.find(s=>s.id===stationId),amount=Number(threshold);if(!chosen||!chosen.prices.some(p=>p.fuel===fuel)||amount<=0||amount>=1000)return;onSave({id:`${stationId}:${fuel}`,stationId,stationName:chosen.name,fuel,threshold:amount,paused:editing?.paused??false});if(editing&&editing.id!==`${stationId}:${fuel}`)onRemove(editing.id);setCreating(false);}}><h2>{editing?'Edit price alert':'Create price alert'}</h2>
      <label>Saved station<select required aria-label="Saved station for alert" value={stationId} onChange={e=>setStationId(e.target.value)}><option value="" disabled>Choose a saved station</option>{stations.map(s=><option key={s.id} value={s.id}>{s.name} / {s.postcode}</option>)}</select></label>
      {!stations.length&&<p>Save a station first. Saved stations must have an available fuel price.</p>}
      <label>Fuel<select value={fuel} onChange={e=>setFuel(e.target.value as Fuel)}>{(['E10','E5','B7_STANDARD'] as Fuel[]).map(f=><option key={f} value={f}>{fuelName[f]} / {f==='B7_STANDARD'?'B7':f}</option>)}</select></label>
      <label>Target price (pence per litre)<input required type="number" min="0.001" max="999.999" step="any" value={threshold} onChange={e=>setThreshold(e.target.value)}/></label>
      {stationId&&!stations.find(s=>s.id===stationId)?.prices.some(p=>p.fuel===fuel)&&<p role="status">This fuel has no available price at the selected station.</p>}
      <div className="notification-actions"><button className="primary" type="submit" disabled={!stations.find(s=>s.id===stationId)?.prices.some(p=>p.fuel===fuel)}>Save alert</button><button className="secondary" type="button" onClick={()=>setCreating(false)}>Cancel</button></div></form>}
    <h2>Your price alerts</h2>{alerts.length===0?<p>No price alerts set.</p>:<ul className="alert-rules">{alerts.map(a=><li key={a.id}><span><strong>{a.stationName}</strong><small>{fuelName[a.fuel]} below {a.threshold}p/l{a.paused?' / Paused':''}</small></span><div><button className="text-button" onClick={()=>edit(a)}>Edit</button><button className="text-button" onClick={()=>onPause(a.id)}>{a.paused?'Resume':'Pause'}</button><button className="icon-button" onClick={()=>onRemove(a.id)} aria-label={`Remove ${a.stationName} ${fuelName[a.fuel]} alert`}><Trash2 size={17}/></button></div></li>)}</ul>}
    <div className="panel-heading"><h2>Recent activity ({notices.filter(n=>!n.read).length} unread)</h2><div><button className="text-button" onClick={onRead}>Mark all read</button><button className="text-button" onClick={onClear} disabled={!notices.length}>Clear history</button></div></div>
    {!notices.length?<div className="empty"><Bell size={24}/><p>No notifications yet.</p></div>:<ol className="notification-list">{notices.map(n=><li key={n.id} className={!n.read?'unread-notice':''}><strong>{n.title}</strong><p>{n.message}</p><small>{dateTime(n.created)}</small></li>)}</ol>}
  </div>;
}
