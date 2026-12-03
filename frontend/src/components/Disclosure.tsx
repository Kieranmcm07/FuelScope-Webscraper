import {useId,useState,type ReactNode} from 'react';
import {ChevronDown} from 'lucide-react';

export default function Disclosure({title,icon,children}:{title:string;icon?:ReactNode;children:ReactNode}){
  const [open,setOpen]=useState(false),id=useId();
  return <section className="disclosure personal-details" data-open={open}>
    <button type="button" className="disclosure-heading" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)}>{icon}<span>{title}</span><ChevronDown className="disclosure-chevron" size={18}/></button>
    <div id={id} className="disclosure-body" aria-hidden={!open} inert={!open}><div><div className="disclosure-content">{children}</div></div></div>
  </section>;
}
