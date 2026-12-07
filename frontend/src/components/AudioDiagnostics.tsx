import {useSyncExternalStore} from 'react';
import {audioSnapshot,subscribeAudio} from '../sounds';

export default function AudioDiagnostics(){
 const state=useSyncExternalStore(subscribeAudio,audioSnapshot,audioSnapshot);
 return <details className="motion-diagnostics"><summary>Audio diagnostics <small>Local only</small></summary>
  <p>Use Preview sound above to test recovery. These counters stay in this tab and are not transmitted.</p>
  <dl>{Object.entries({Context:state.state,'Resume attempts':state.attempts,'Failures / timeouts':state.failures,Recoveries:state.recoveries,'Contexts created':state.contexts,Status:state.status}).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
 </details>;
}
