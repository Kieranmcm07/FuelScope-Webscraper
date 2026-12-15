import {useState,useSyncExternalStore} from 'react';
import {updateFeed,type UpdateAction} from '../updateStatus';
import {lastBackup,saveLocalBackup} from '../saveLocalBackup';
import Disclosure from './Disclosure';

export default function SoftwareUpdates(){
  const state=useSyncExternalStore(updateFeed.subscribe,updateFeed.snapshot);
  const unavailable=useSyncExternalStore(updateFeed.subscribe,updateFeed.failed);
  const [error,setError]=useState('');
  const [saving,setSaving]=useState(false);
  const [saved,setSaved]=useState('');
  async function backup(){
    setSaving(true);setSaved('');
    try{setSaved(await saveLocalBackup());}finally{setSaving(false);}
  }
  function send(action:UpdateAction,value?:boolean){
    setError('');
    void updateFeed.send(action,value).catch(()=>setError('This action is unavailable. Reopen About and try again.'));
  }
  const busy=state?.phase==='checking'||state?.phase==='downloading';
  const locked=busy||state?.phase==='installing';
  const offer=updateFeed.offer();
  return <Disclosure title={offer?'Software updates · '+offer.version+' available':'Software updates'} className="personal-details apk-updates">
    {unavailable&&<p role="alert">Android update information is unavailable.</p>}
    {error&&<p role="alert">{error}</p>}
    {state&&<>
      <p><strong>Installed {state.name}</strong> · build {state.code} · {state.channel}</p>
      <p><strong>Back up before updating.</strong> Uninstalling or clearing app storage can erase your Garage, spending and favourites. Save the JSON file in a private local folder outside the app.</p>
      <p className="small">{lastBackup()}</p>
      <div className="personal-actions"><button className="secondary" disabled={saving||locked} onClick={backup}>Prepare backup</button></div>
      <small role="status">{saved}</small>
      <p>Restore via Settings → Personal data → Import backup. Review the preview before confirming.</p>
      {!state.enabled?<p>{state.channel==='debug'
        ?'Debug builds update manually. The release installs alongside this app. Keep this copy until you have restored and checked your records.'
        :state.message||'Online distribution is disabled for this build.'}</p>:<>
        <p>For this release, choose Update in Android. If asked to uninstall, stop and keep your current app.</p>
        <label className="toggle-setting"><span>Automatically check for updates<small>Contacts GitHub at most once a day on launch or return. You choose when to download and install.</small></span>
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
