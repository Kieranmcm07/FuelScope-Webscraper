import Disclosure from './Disclosure';
import { Clock3, RefreshCw, ShieldCheck, AlertTriangle } from 'lucide-react';
import { dateTime, type Status } from '../types';

export default function SyncStatus({ status }: { status?: Status }) {
  if (!status || status.mode === 'demo') return null;
  const attention = status.stale || !!status.error;
  return <section className={`sync-status ${attention ? 'needs-attention' : ''}`} aria-label="Data collection status" aria-live="polite">
    <div className="sync-state">{attention ? <AlertTriangle size={18}/> : status.refreshing ? <RefreshCw size={18}/> : <ShieldCheck size={18}/>}
      <span><strong>{status.error ? 'Showing the last validated snapshot' : status.refreshing ? 'Collecting the latest prices' : status.stale ? 'Cached prices may be out of date' : 'Connected to Fuel Finder'}</strong>
      <small>{status.error || (status.stale ? 'Check the pump price before travelling.' : 'Central backend collection · every five minutes or sooner')}</small></span></div>
    <div className="sync-times"><span><Clock3 size={13}/> Retrieved successfully <strong>{dateTime(status.last_success)}</strong></span><span>Next attempt <strong>{status.refreshing ? 'In progress' : dateTime(status.next_refresh)}</strong></span></div>
    {status.warning && <p className="sync-notice">{status.warning}</p>}
    {status.configuration_notice && <Disclosure className="config-notice" title={<>Refresh configuration notice</>}><p>{status.configuration_notice}</p></Disclosure>}
  </section>;
}
