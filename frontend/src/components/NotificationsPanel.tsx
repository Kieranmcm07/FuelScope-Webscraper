import { Bell, Trash2, TrendingDown, Bookmark, Radio, Sparkles, CheckCheck, X, ArrowUpRight, Inbox } from 'lucide-react';
import { dateTime, fuelName, type Fuel, type Station } from '../types';
import type { Notice, PriceAlert } from '../notifications';
import { useState } from 'react';
import EmailAlerts from './EmailAlerts';
import RetailerLogo from './RetailerLogo';
import type {Location} from '../types';

export function AlertEditor({station,fuel,onAdd}:{station:Station;fuel:Fuel;onAdd:(rule:PriceAlert)=>void}) {
  const [threshold,setThreshold]=useState('');
  return <form className="alert-editor" onSubmit={e=>{e.preventDefault();const amount=Number(threshold);if(amount>0&&amount<1000){onAdd({id:`${station.id}:${fuel}`,stationId:station.id,stationName:station.name,fuel,threshold:amount});setThreshold('');}}}><label>Alert below this {fuelName[fuel].toLowerCase()} price <span><input aria-label="Alert threshold in pence per litre" type="number" min="0.001" max="999.999" step="any" value={threshold} onChange={e=>setThreshold(e.target.value)} required placeholder="p / litre"/><button className="secondary" type="submit"><Bell size={16}/>Set alert</button></span></label><p>Checks while FuelScope is open. No email or background push notifications.</p></form>;
}
type Props={enabled:{area:boolean;saved:boolean};toggleLocal:(key:'area'|'saved')=>void;savedCount:number;onReadOne:(id:string)=>void;area:Location|null;onDismiss:(id:string)=>void;onOpen:(n:Notice)=>void;notices:Notice[];alerts:PriceAlert[];stations:Station[];onClear:()=>void;onRemove:(id:string)=>void;onSave:(rule:PriceAlert)=>void;onPause:(id:string)=>void;onRead:()=>void;demo:boolean};
export default function NotificationsPanel({enabled,toggleLocal,savedCount,onReadOne,area,onDismiss,onOpen,notices,alerts,stations,onClear,onRemove,onSave,onPause,onRead,demo}:Props) {
  const [tab,setTab]=useState<'activity'|'prices'|'email'>('activity'),[confirmClear,setConfirmClear]=useState(false);
  const [filter,setFilter]=useState('all'),[unreadOnly,setUnreadOnly]=useState(false);
  const visible=notices.filter(n=>(filter==='all'||n.category===filter)&&(!unreadOnly||!n.read));
  const [editing,setEditing]=useState<PriceAlert|null>(null),[creating,setCreating]=useState(false),[stationId,setStationId]=useState(''),[fuel,setFuel]=useState<Fuel>('E10'),[threshold,setThreshold]=useState('');
  function edit(rule:PriceAlert){setEditing(rule);setStationId(rule.stationId);setFuel(rule.fuel);setThreshold(String(rule.threshold));setCreating(true);}
  return <div className="notifications-panel"><nav className="notification-tabs" aria-label="Notification sections">{([['activity','Activity'],['prices','Price alerts'],['email','Email alerts']] as const).map(([id,label])=><button key={id} aria-current={tab===id?'page':undefined} onClick={()=>{setTab(id);setConfirmClear(false);}}>{label}{id==='activity'&&notices.some(n=>!n.read)&&<span>{notices.filter(n=>!n.read).length}</span>}</button>)}</nav>
    <div key={tab} className="notification-tab-content">
    {tab==='prices'&&<>
    <div className="local-alerts">
      <h2>On this device</h2>
      {(['saved','area'] as const).map(key=><label key={key} className="check-setting">
        <input type="checkbox" disabled={demo} checked={enabled[key]} onChange={()=>toggleLocal(key)}/>
        <span><strong>{key==='area'?'New lows in this search':'Saved station price changes'}</strong>
        <small>{demo?'Demo only':!enabled[key]?'Paused':key==='saved'&&!savedCount?'Waiting for a saved station':key==='area'&&!area?'Enabled · follows the current search':'Enabled'} · while FuelScope is open</small></span>
      </label>)}
      <h2>Target prices · {alerts.filter(a=>!a.paused).length} enabled</h2>
    </div><div className="notification-actions"><button className="primary" onClick={()=>{setEditing(null);setStationId(stations[0]?.id??'');setCreating(true);}} disabled={demo}><Bell size={17}/>Create Price Alert</button></div>
    <p className="panel-description">Local alerts check saved stations while FuelScope is open. For alerts when the app is closed, use Email alerts.{demo?' Alerts are unavailable for demo prices.':''}</p>
    {creating&&<form className="alert-form" onSubmit={e=>{e.preventDefault();const chosen=stations.find(s=>s.id===stationId),amount=Number(threshold);if(!chosen||!chosen.prices.some(p=>p.fuel===fuel)||amount<=0||amount>=1000)return;onSave({id:`${stationId}:${fuel}`,stationId,stationName:chosen.name,fuel,threshold:amount,paused:editing?.paused??false});if(editing&&editing.id!==`${stationId}:${fuel}`)onRemove(editing.id);setCreating(false);}}><h2>{editing?'Edit price alert':'Create price alert'}</h2>
      <label>Saved station<select required aria-label="Saved station for alert" value={stationId} onChange={e=>setStationId(e.target.value)}><option value="" disabled>Choose a saved station</option>{stations.map(s=><option key={s.id} value={s.id}>{s.name} / {s.postcode}</option>)}</select></label>
      {!stations.length&&<p>Save a station first. Saved stations must have an available fuel price.</p>}
      <label>Fuel<select value={fuel} onChange={e=>setFuel(e.target.value as Fuel)}>{(['E10','E5','B7_STANDARD'] as Fuel[]).map(f=><option key={f} value={f}>{fuelName[f]} / {f==='B7_STANDARD'?'B7':f}</option>)}</select></label>
      <label>Target price (pence per litre)<input required type="number" min="0.001" max="999.999" step="any" value={threshold} onChange={e=>setThreshold(e.target.value)}/></label>
      {stationId&&!stations.find(s=>s.id===stationId)?.prices.some(p=>p.fuel===fuel)&&<p role="status">This fuel has no available price at the selected station.</p>}
      <div className="notification-actions"><button className="primary" type="submit" disabled={!stations.find(s=>s.id===stationId)?.prices.some(p=>p.fuel===fuel)}>Save alert</button><button className="secondary" type="button" onClick={()=>setCreating(false)}>Cancel</button></div></form>}
    <h2 className="sr-only">Your local price alerts</h2>{alerts.length===0?<p>No price alerts set.</p>:<ul className="alert-rules">{alerts.map(a=><li key={a.id}><span><strong>{a.stationName}</strong><small>{fuelName[a.fuel]} below {a.threshold}p/l{a.paused?' / Paused':' / Enabled'}</small></span><div><button className="text-button" onClick={()=>edit(a)}>Edit</button><button className="text-button" onClick={()=>onPause(a.id)}>{a.paused?'Resume':'Pause'}</button><button className="icon-button" onClick={()=>onRemove(a.id)} aria-label={`Remove ${a.stationName} ${fuelName[a.fuel]} alert`}><Trash2 size={17}/></button></div></li>)}</ul>}
    </>}
    {tab==='email'&&<p className="panel-description">Station drops, area lows, targets and snapshots run after email verification. To remove a rule, use its signed unsubscribe link. To change it, remove it and verify a replacement.</p>}
    {tab==='email'&&<EmailAlerts stations={stations} area={area} expanded/>}
    {tab==='activity'&&<section className="activity-section" aria-label="Notification activity"><div className="activity-heading"><div><h2>Activity <span>{notices.filter(n=>!n.read).length} unread</span></h2></div><button className="text-button" onClick={onRead} disabled={!notices.some(n=>!n.read)}><CheckCheck size={15}/>Mark all read</button></div>
    <div className="activity-filters"><div aria-label="Activity category">{[['all','All'],['prices','Prices'],['saved','Saved'],['service','Service'],['app','App']].map(([id,label])=><button key={id} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}</div><label><input type="checkbox" checked={unreadOnly} onChange={e=>setUnreadOnly(e.target.checked)}/>Unread only</label></div>
    {!visible.length?<div className="activity-empty"><Inbox size={32}/><strong>{notices.length?'Nothing matches this filter':'No new notifications.'}</strong><button className="text-button" onClick={()=>setTab('prices')}>Manage price alerts</button></div>:<ol className="activity-list">{visible.map(n=>{const brand=n.brand||stations.find(s=>s.id===n.stationId)?.brand;const Icon=n.category==='prices'?TrendingDown:n.category==='saved'?Bookmark:n.category==='service'?Radio:Sparkles;return <li key={n.id} className={n.read?'':'activity-unread'}>
      <div className="activity-icon">{brand?<RetailerLogo brand={brand}/>:<Icon size={20}/>}</div><div className="activity-body"><header><span className="activity-category">{n.category||'app'}{n.fuel&&<b>{n.fuel==='B7_STANDARD'?'Diesel B7':n.fuel}</b>}</span><time dateTime={n.created} title={dateTime(n.created)}>{activityTime(n.created)}</time></header><strong>{n.title}</strong><p>{n.message}</p>{(n.occurrences||0)>1&&<small>{n.occurrences} matching legacy entries combined</small>}
      <div className="activity-actions">{(n.stationId||n.action)&&<button onClick={()=>onOpen(n)}>{n.stationId?'View station':n.action==='reload'?'Refresh app':'Collection details'}<ArrowUpRight size={13}/></button>}{!n.read&&<button onClick={()=>onReadOne(n.id)}><CheckCheck size={14}/>Mark read</button>}</div></div>
      <button className="activity-dismiss" onClick={()=>onDismiss(n.id)} aria-label={`Dismiss ${n.title}`}><X size={15}/></button></li>;})}</ol>}
    {confirmClear?<div className="clear-confirm" role="group" aria-label="Confirm clear activity"><p>Clear activity? Your alert rules will stay.</p><button className="secondary" onClick={()=>{onClear();setConfirmClear(false);}}>Clear activity</button><button className="text-button" autoFocus onClick={()=>setConfirmClear(false)}>Cancel</button></div>:<button className="text-button activity-clear" onClick={()=>setConfirmClear(true)} disabled={!notices.length}><Trash2 size={14}/>Clear activity</button>}<p className="small">Clearing activity does not reset alert rules or price-event deduplication.</p></section>}

    </div>
  </div>;
}

function activityTime(value:string){const minutes=Math.max(0,Math.floor((Date.now()-Date.parse(value))/60000));if(minutes<1)return 'Just now';if(minutes<60)return `${minutes}m ago`;if(minutes<1440)return `${Math.floor(minutes/60)}h ago`;return dateTime(value);}
