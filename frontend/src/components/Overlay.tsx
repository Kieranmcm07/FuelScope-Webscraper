import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowLeft, X } from 'lucide-react';

export default function Overlay({ title, onClose, onBack, direction='forward', children }: { title: string; onClose: () => void; onBack?:()=>void;direction?:'forward'|'back';children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(() => { const el = dialog.current; el?.showModal(); return () => el?.close(); }, []);
  useEffect(()=>{heading.current?.focus();},[title]);
  return <dialog ref={dialog} className="overlay" aria-labelledby="overlay-title" onCancel={e=>{e.preventDefault();onClose();}} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="overlay-inner"><header className="overlay-heading">{onBack&&<button className="icon-button" onClick={onBack} aria-label="Back to previous panel"><ArrowLeft size={20}/></button>}<h1 id="overlay-title" tabIndex={-1} ref={heading}>{title}</h1><button className="icon-button" onClick={onClose} aria-label="Close panel"><X size={20}/></button></header>
      <div key={title} className={`overlay-content slide-${direction}`}>{children}</div>
    </div>
  </dialog>;
}
