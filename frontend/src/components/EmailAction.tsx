import {useEffect,useRef,useState} from 'react';
import {ShieldCheck,CheckCircle2} from 'lucide-react';
import {exitOnce,PANEL_EXIT_MS} from '../uiInteractions';
import {api} from '../types';
import {playSound} from '../sounds';

export default function EmailAction(){
 const [action]=useState(()=>{const match=location.hash.match(/^#email-(verify|unsubscribe)=([A-Za-z0-9_-]+)$/);return match?{kind:match[1],token:match[2]}:null;});
 const [closing,setClosing]=useState(false),exit=useRef<ReturnType<typeof exitOnce>|null>(null);
 const [message,setMessage]=useState(''),[done,setDone]=useState(false),[busy,setBusy]=useState(false),[closed,setClosed]=useState(false),[failed,setFailed]=useState(false);const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{const task=exitOnce(()=>setClosed(true),matchMedia('(prefers-reduced-motion: reduce)').matches?0:PANEL_EXIT_MS);exit.current=task;return()=>task.dispose();},[]);
 useEffect(()=>{if(action){history.replaceState(history.state,'',location.pathname+location.search);heading.current?.focus();}},[action]);
 if(!action||closed)return null;
 return <section className={`email-action ${closing?'is-closing':''}`} inert={closing} role="region" aria-labelledby="email-action-heading"><div className="email-action-icon">{done?<CheckCircle2 size={24} aria-hidden="true"/>:<ShieldCheck size={24} aria-hidden="true"/>}</div><span className="email-wordmark">FuelScope</span><h2 ref={heading} tabIndex={-1} id="email-action-heading">{done?'You’re all set':action.kind==='verify'?'Confirm your email alerts':'Stop this email alert'}</h2><p role={failed?'alert':'status'}>{message||(action.kind==='verify'?'Confirm to activate the fuel updates you requested.':'Confirm to unsubscribe and delete this email rule. Other subscriptions are unchanged.')}</p><div>{!done&&<button data-sound="none" className="primary" disabled={busy} onClick={async()=>{setBusy(true);setFailed(false);try{const result=await api<{message:string}>(`/email/${action.kind}`,undefined,{token:action.token});setMessage(result.message);setDone(true);playSound('confirmation');}catch(error){setMessage((error as Error).message);setFailed(true);playSound('error');}finally{setBusy(false);}}}>{busy?'Working...':action.kind==='verify'?'Confirm my alerts':'Unsubscribe & delete'}</button>}<button className="secondary" onClick={()=>{setClosing(true);exit.current?.start();}}>{done?'Back to FuelScope':'Not now'}</button></div><small>No action is taken just by opening this link.</small></section>;
}
