import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, X } from 'lucide-react';

export default function Overlay({ title, onClose, onBack, direction='forward', children }: { title: string; onClose: () => void; onBack?:()=>void;direction?:'forward'|'back';children: ReactNode }) {
  const [closing,setClosing]=useState(false);const closeTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  function requestClose(){if(closing)return;if(matchMedia('(prefers-reduced-motion: reduce)').matches){onClose();return;}setClosing(true);closeTimer.current=setTimeout(onClose,140);}
  useEffect(()=>{setClosing(false);return()=>clearTimeout(closeTimer.current);},[title]);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(() => { const el = dialog.current; el?.showModal(); return () => el?.close(); }, []);
  useEffect(()=>{heading.current?.focus();},[title]);
  return <dialog ref={dialog} className={`overlay ${closing?'overlay-closing':''}`} aria-labelledby="overlay-title" onCancel={e=>{e.preventDefault();requestClose();}} onClick={e => { if (e.target === e.currentTarget) requestClose(); }}>
    <div className="overlay-inner"><header className="overlay-heading"><button className={`icon-button ${onBack?'':'mobile-panel-back'}`} onClick={onBack??requestClose} aria-label={onBack?'Back to previous panel':'Back to map'}><ArrowLeft size={20}/></button><h1 id="overlay-title" tabIndex={-1} ref={heading}>{title}</h1><button className="icon-button" onClick={requestClose} aria-label="Close panel"><X size={20}/></button></header>
      <div key={title} className={`overlay-content slide-${direction}`}>{children}</div>
    </div>
  </dialog>;
}
