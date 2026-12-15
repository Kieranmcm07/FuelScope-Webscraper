import {useRef,useState} from 'react';
import Overlay from './Overlay';

type Confirmation={message:string;action:()=>void};
function ConfirmDialog({value,onDone}:{value:Confirmation;onDone:()=>void}){
  const accepted=useRef(false),[closing,setClosing]=useState(false);
  return <Overlay title="Confirm deletion" closeRequested={closing} onClose={()=>{onDone();if(accepted.current)value.action();}}><p className="panel-description">{value.message}</p><div className="personal-actions"><button className="secondary" data-sound="none" type="button" onClick={()=>setClosing(true)}>Cancel</button><button className="primary" data-sound="none" data-haptic="warning" type="button" onClick={()=>{accepted.current=true;setClosing(true);}}>Delete</button></div></Overlay>;
}
export function useConfirm(){
  const [pending,setPending]=useState<Confirmation|null>(null);
  return {ask:(message:string,action:()=>void)=>setPending({message,action}),dialog:pending?<ConfirmDialog value={pending} onDone={()=>setPending(null)}/>:null};
}
