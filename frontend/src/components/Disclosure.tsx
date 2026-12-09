import {useId,useState,type ReactNode} from 'react';
import {ChevronDown} from 'lucide-react';

export default function Disclosure({title,icon,children,className='',defaultOpen=false,open:controlled,onOpenChange,lockedOpen=false}:{title:ReactNode;icon?:ReactNode;children:ReactNode;className?:string;defaultOpen?:boolean;open?:boolean;onOpenChange?:(open:boolean)=>void;lockedOpen?:boolean}){
  const [local,setLocal]=useState(defaultOpen),id=useId(),open=lockedOpen||(controlled??local);
  const toggle=()=>{setLocal(!open);onOpenChange?.(!open);};
  const label=<>{icon}<span>{title}</span>{!lockedOpen&&<ChevronDown className="disclosure-chevron" size={18}/>}</>;
  return <section className={`disclosure ${className||'personal-details'}`} data-open={open}>
    {lockedOpen?<div className="disclosure-heading">{label}</div>:<button type="button" className="disclosure-heading" aria-expanded={open} aria-controls={id} onClick={toggle}>{label}</button>}
    <div id={id} className="disclosure-body" aria-hidden={!open} inert={!open}><div><div className="disclosure-content">{children}</div></div></div>
  </section>;
}
