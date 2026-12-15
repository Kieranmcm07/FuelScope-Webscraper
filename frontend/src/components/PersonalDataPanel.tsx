import {android} from '../platform';
import Disclosure from './Disclosure';
﻿import {useEffect,useState} from 'react';
import {Download,Upload} from 'lucide-react';
import {createBackup,deletePersonalData,importBackup,MAX_BACKUP_BYTES,parseBackup,restorePreviousPersonalData,type PersonalBackup} from '../personalBackup';

export default function PersonalDataPanel(){
 const [preview,setPreview]=useState<PersonalBackup|null>(null),[mode,setMode]=useState<'merge'|'replace'>('merge'),[confirmed,setConfirmed]=useState(false),[message,setMessage]=useState(''),[download,setDownload]=useState(''),[action,setAction]=useState<'delete'|'restore'|null>(null),[busy,setBusy]=useState(false);
 useEffect(()=>()=>{if(download)URL.revokeObjectURL(download);},[download]);
 const run=(fn:()=>void)=>{try{fn();}catch(error){setMessage(error instanceof Error?error.message:'Could not complete the change.');}};
 async function saveLocal(){
   if(!android)return;
   setBusy(true);
   try{
     const content=JSON.stringify(createBackup(),null,2);
     if(new Blob([content]).size>MAX_BACKUP_BYTES){setMessage('Backup exceeds the 4 MB import limit.');return;}
     const result=await android.save({kind:'json',content});
     setMessage(result.saved?'Backup saved. Keep it private.':'Save cancelled.');
   }catch{setMessage('Could not save the backup. Please retry.');}
   finally{setBusy(false);}
 }
 async function load(file:File|undefined){setPreview(null);setConfirmed(false);setMessage('');if(!file)return;if(file.size>MAX_BACKUP_BYTES){setMessage('Choose a FuelScope JSON backup smaller than 4 MB.');return;}setBusy(true);try{setPreview(parseBackup(await file.text()));}catch(error){setMessage(error instanceof Error?error.message:'Could not read this file.');}finally{setBusy(false);}}
 return <section className="personal-panel"><p>Garage vehicles, refuel and savings records, budgets, quiz history, saved stations, local price alerts and preferences stay in this app or browser. Clearing site storage removes them. Download a backup to transfer them to another device.</p>
 <p className="small">Backups contain personal information; keep them private. They exclude precise locations, diagnostics, credentials and email-management tokens. Server email subscriptions are not exported, restored or cancelled here. Vehicle photographs are not supported in this release.</p>
 <div className="personal-actions"><button className="secondary" disabled={busy} onClick={()=>android?void saveLocal():run(()=>{setDownload(URL.createObjectURL(new Blob([JSON.stringify(createBackup(),null,2)],{type:'application/json'})));setMessage('Backup ready. Save the file somewhere safe.');})}><Download size={17}/>Prepare backup</button>{download&&<a className="primary" href={download} download={`fuelscope-personal-${new Date().toISOString().slice(0,10)}.json`}>Download JSON backup</a>}</div>
 <label className="personal-label"><span><Upload size={16}/> Import backup (JSON, up to 4 MB)</span><input disabled={busy} type="file" accept={android?undefined:".json,application/json"} onChange={e=>{void load(e.target.files?.[0]);e.target.value='';}}/></label>
 {busy&&<p role="status">Preparing or checking your backup…</p>}
 {preview&&<div className="personal-details"><h3>Import preview</h3><p>{preview.data.garage.vehicles.length} vehicles · {preview.data.refuels.length} refuels · {preview.data.favourites.length} saved stations · {preview.data.alerts.length} local alerts · {preview.data.quizzes.length} quiz entries</p><p className="small">Exported {new Date(preview.exportedAt).toLocaleString('en-GB')}.</p><label className="personal-label">Import method<select value={mode} onChange={e=>{setMode(e.target.value as typeof mode);setConfirmed(false);}}><option value="merge">Merge with this device</option><option value="replace">Replace supported personal data</option></select></label>
 <p>{mode==='merge'?'Existing IDs and duplicate visits win. Current settings, selected vehicle and budget stay unchanged; new unique records are added.':'Replaces the supported data listed above, including your settings and budget. Other local data and server subscriptions stay unchanged.'}</p><p>Close FuelScope in other tabs first. One pre-import snapshot is kept locally for recovery; export a file as your long-term backup. The page will reload after a successful import.</p><label className="personal-check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I have reviewed this import and want to {mode} this data.</label><div className="personal-actions"><button className="primary" disabled={!confirmed} onClick={()=>run(()=>{importBackup(preview,mode);window.location.reload();})}>Confirm import</button><button className="secondary" onClick={()=>setPreview(null)}>Cancel</button></div></div>}
 <Disclosure className="personal-details" title={<>Recovery and deletion</>}><p>Restore the last pre-import snapshot, or delete the supported personal data listed above. Deletion also removes that snapshot. Other site settings, activity history and server email alerts are unaffected. To erase local data, use the app storage or browser site settings; unsubscribe from emails using their links.</p><div className="personal-actions"><button className="secondary" onClick={()=>setAction('restore')}>Restore previous local snapshot</button><button className="text-button" onClick={()=>setAction('delete')}>Delete supported personal data</button></div>{action&&<div role="group" aria-label="Confirm personal data change"><p>{action==='delete'?'Delete the listed personal data and recovery snapshot from this device? Download a backup first.':'Replace the listed personal data with the last local recovery snapshot?'} This reloads FuelScope.</p><div className="personal-actions"><button className="primary" onClick={()=>run(()=>{if(action==='delete')deletePersonalData();else restorePreviousPersonalData();window.location.reload();})}>Confirm {action==='delete'?'deletion':'restore'}</button><button className="secondary" onClick={()=>setAction(null)}>Cancel</button></div></div>}</Disclosure>
 {message&&<p role="status">{message}</p>}
 </section>;
}
