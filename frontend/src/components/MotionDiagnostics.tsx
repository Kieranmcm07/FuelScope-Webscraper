import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {CarFront,Play} from 'lucide-react';
import {clearMotionDiagnostics,enableMotionDiagnostics,motionSnapshot,runMotionTest,subscribeMotion} from '../motionDiagnostics';
import {release,validRelease} from '../release';

export default function MotionDiagnostics({enabled,reduced}:{enabled:boolean;reduced:boolean}){
 const trace=useSyncExternalStore(subscribeMotion,motionSnapshot,motionSnapshot);
 const [version,setVersion]=useState(''),[checking,setChecking]=useState(false),[open,setOpen]=useState(trace.enabled);
 const icon=useRef<SVGSVGElement>(null),sampleButton=useRef<HTMLButtonElement>(null),stop=useRef(()=>{}),request=useRef<AbortController|null>(null);
 useEffect(()=>()=>{stop.current();request.current?.abort();},[]);
 function test(target:Element|null){if(!target)return;enableMotionDiagnostics(true);stop.current();stop.current=runMotionTest(target,!enabled||reduced);}
 async function checkVersion(){if(request.current)return;const controller=new AbortController();request.current=controller;setChecking(true);try{
  const response=await fetch('/release.json',{cache:'no-store',signal:controller.signal});if(!response.ok)throw Error();const latest:unknown=await response.json();if(!validRelease(latest))throw Error();
  setVersion(latest.id===release.id?'This tab matches the deployed build.':`Different deployed build: ${latest.id}. Reload when convenient; unsaved form entries will be lost.`);
 }catch{if(!controller.signal.aborted)setVersion('Could not check the deployed build. Local development or an older release may not publish release.json.');}finally{request.current=null;if(!controller.signal.aborted)setChecking(false);}}
 return <details className="motion-diagnostics" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>Animation diagnostics <small>Local only</small></summary>
  <p>Use this to diagnose your phone. No diagnostic information is sent anywhere. Keep tracing enabled, try ordinary controls, then return here.</p>
  <dl><div><dt>Running build</dt><dd>{release.id}</dd></div><div><dt>Built</dt><dd>{release.builtAt||'Development server'}</dd></div><div><dt>System reduced motion</dt><dd>{reduced?'On':'Off'}</dd></div><div><dt>FuelScope animations</dt><dd>{enabled?'On':'Off'}</dd></div><div><dt>Touch listeners</dt><dd>{trace.installed?'Installed':'Not installed'}</dd></div><div><dt>Last pointer</dt><dd>{trace.pointer}</dd></div><div><dt>Web Animations API</dt><dd>{typeof Element!=='undefined'&&'animate' in Element.prototype?'Available':'Unavailable'}</dd></div><div><dt>Independent scale property</dt><dd>{typeof CSS!=='undefined'&&CSS.supports('scale','1')?'Supported':'Not supported'}</dd></div><div><dt>Service worker</dt><dd>{typeof navigator!=='undefined'&&navigator.serviceWorker?.controller?'Controls this tab (offline page only)':'No controller'}</dd></div></dl>
  <div className="diagnostic-actions"><button type="button" className="secondary" onClick={()=>enableMotionDiagnostics(!trace.enabled)}>{trace.enabled?'Stop tracing':'Start tracing'}</button><button type="button" className="secondary" onClick={clearMotionDiagnostics}>Clear trace</button><button type="button" className="secondary" disabled={checking} onClick={()=>void checkVersion()}>{checking?'Checking...':'Check deployed version'}</button></div>
  {version&&<p role="status">{version}</p>}
  <div className="motion-test" data-motion-test><button ref={sampleButton} type="button" className="secondary" data-sound="none" disabled={!enabled||reduced} onClick={()=>test(sampleButton.current)}><Play size={18}/>Test button movement</button><button type="button" className="secondary" data-sound="none" disabled={!enabled||reduced} onClick={()=>test(icon.current)}><CarFront ref={icon} size={30}/>Test icon movement</button></div>
  <p>The standalone tests move sideways for 0.8 seconds. Compare the actual movement with the frame measurements below. “Connected=false” means React removed that element. Tracing stores only 80 recent events in this tab’s memory.</p>
  <ol className="motion-trace" aria-label="Recent motion diagnostics">{[...trace.entries].reverse().map(entry=><li key={entry.id}><strong>{entry.time} · {entry.kind}</strong><code>{entry.detail}</code></li>)}</ol>
 </details>;
}
