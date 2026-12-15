import {registerPlugin,type PluginListenerHandle} from '@capacitor/core';
import {useEffect,useState} from 'react';
import Disclosure from './Disclosure';

interface UpdateState {
  name:string; code:number; channel:'release'|'debug'; enabled:boolean; automatic:boolean;
  last:number; phase:'idle'|'checking'|'downloading'|'ready'|'installing'; percent:number;
  permitted:boolean; message:string;
  offer?:{version:string;code:number;size:number;date:string;notes:string};
}
type Action='auto'|'check'|'permission'|'download'|'cancel'|'install'|'later';
const updates=registerPlugin<{
  status():Promise<UpdateState>;
  addListener(name:'status',listener:(state:UpdateState)=>void):Promise<PluginListenerHandle>;
  action(data:{action:Action;value?:boolean}):Promise<void>;
}>('FuelScopeUpdates');

export default function SoftwareUpdates(){
  const [state,setState]=useState<UpdateState>();
  const [error,setError]=useState('');
  useEffect(()=>{
    let closed=false;
    const receive=(next:UpdateState)=>{if(!closed){setState(next);setError('');}};
    const listener=updates.addListener('status',receive);
    void listener.then(()=>updates.status()).then(receive).catch(()=>{
      if(!closed)setError('Android update information is unavailable.');
    });
    return ()=>{closed=true;void listener.then(handle=>handle.remove()).catch(()=>{});};
  },[]);
  function send(action:Action,value?:boolean){
    setError('');
    void updates.action({action,value}).catch(()=>setError('This action is unavailable. Reopen About and try again.'));
  }
  const busy=state?.phase==='checking'||state?.phase==='downloading';
  const locked=busy||state?.phase==='installing';
  const offer=state?.offer;
  return <Disclosure title={offer?'Software updates · '+offer.version+' available':'Software updates'} className="personal-details apk-updates">
    {error&&<p role="alert">{error}</p>}
    {state&&<>
      <p><strong>Installed {state.name}</strong> · build {state.code} · {state.channel}</p>
      {!state.enabled?<p>{state.channel==='debug'
        ?'Development builds are updated manually. A release installs separately. Back up your records before switching apps.'
        :state.message||'Online distribution is disabled for this build.'}</p>:<>
        <label className="toggle-setting"><span>Automatically check for updates<small>Checks GitHub at most daily on launch or return. GitHub receives your network request. Downloads require approval.</small></span>
          <input type="checkbox" checked={state.automatic} onChange={event=>send('auto',event.target.checked)}/></label>
        <p>Last check: {state.last?new Date(state.last).toLocaleString('en-GB'):'Never'}</p>
        <div className="personal-actions">
          <button className="secondary" disabled={locked||state.phase==='ready'} onClick={()=>send('check')}>Check for updates</button>
          {busy&&<button className="secondary" onClick={()=>send('cancel')}>{state.phase==='checking'?'Cancel check':'Cancel download'}</button>}
        </div>
        <p role="status">{state.message}</p>
        {state.phase==='downloading'&&<div><progress aria-label="APK download" value={state.percent} max={100}/> {state.percent}%</div>}
        {offer&&<>
          <h3>FuelScope {offer.version} · build {offer.code}</h3>
          <p>{offer.date} · {(offer.size/1_000_000).toFixed(1)} MB · release</p>
          <p>{offer.notes}</p>
          {!state.permitted&&<p>Android requires approval for this source. If blocked, keep device protections enabled and use the web app.</p>}
          {!locked&&<div className="personal-actions">
            {!state.permitted?<button className="secondary" onClick={()=>send('permission')}>Review Android permission</button>
              :state.phase==='ready'?<button className="primary" onClick={()=>send('install')}>Review installation in Android</button>
              :<button className="primary" onClick={()=>send('download')}>Download and install</button>}
            <button className="secondary" onClick={()=>send('later')}>Remind me later</button>
          </div>}
          <p>Only proceed while parked. Android has the final say. For manual updates, verify the package and signer first.</p>
        </>}
        <a href="https://github.com/Kieranmcm07/FuelScope-Webscraper/releases" target="_blank" rel="noreferrer">Official release files and notes</a>
      </>}
    </>}
  </Disclosure>;
}
