import { Bell, Trash2 } from 'lucide-react';
import { dateTime, fuelName, type Fuel, type Station } from '../types';
import type { Notice, PriceAlert } from '../notifications';
import { useState } from 'react';

export function AlertEditor({station,fuel,onAdd}:{station:Station;fuel:Fuel;onAdd:(rule:PriceAlert)=>void}) {
  const [threshold,setThreshold]=useState('');
  return <form className="alert-editor" onSubmit={e=>{e.preventDefault();const amount=Number(threshold);if(amount>0&&amount<1000){onAdd({id:`${station.id}:${fuel}`,stationId:station.id,stationName:station.name,fuel,threshold:amount});setThreshold('');}}}><label>Alert below this {fuelName[fuel].toLowerCase()} price <span><input aria-label="Alert threshold in pence per litre" type="number" min="0.001" max="999.999" step="any" value={threshold} onChange={e=>setThreshold(e.target.value)} required placeholder="p / litre"/><button className="secondary" type="submit"><Bell size={16}/>Set alert</button></span></label><p>Checks while FuelScope is open. No email or background push notifications.</p></form>;
}
export default function NotificationsPanel({notices,alerts,onClear,onRemove}:{notices:Notice[];alerts:PriceAlert[];onClear:()=>void;onRemove:(id:string)=>void}) {
  return <div className="notifications-panel"><h2>Price alerts</h2><p>Save a station, open its details and set a price threshold for E10, E5 or diesel. Alerts are local to this browser and checked while FuelScope is open. No messages are sent when the app is closed.</p>
    {alerts.length===0?<p>No price alerts set.</p>:<ul className="alert-rules">{alerts.map(a=><li key={a.id}><span><strong>{a.stationName}</strong><small>{fuelName[a.fuel]} below {a.threshold}p/l</small></span><button className="icon-button" onClick={()=>onRemove(a.id)} aria-label={`Remove ${a.stationName} ${fuelName[a.fuel]} alert`}><Trash2 size={17}/></button></li>)}</ul>}
    <div className="panel-heading"><h2>Recent activity</h2><button className="text-button" onClick={onClear} disabled={!notices.length}>Clear activity</button></div>
    {!notices.length?<div className="empty"><Bell size={24}/><p>No notifications yet.</p></div>:<ol className="notification-list">{notices.map(n=><li key={n.id}><strong>{n.title}</strong><p>{n.message}</p><small>{dateTime(n.created)}</small></li>)}</ol>}
  </div>;
}
