import { useEffect, useLayoutEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import {haptic} from '../haptics';
import {playSound} from '../sounds';
import {exitOnce,PANEL_EXIT_MS} from '../uiInteractions';

export default function Overlay({ panel, title, onClose, onBack, direction='forward', children, closeRequested=false }: { panel?: string; title: string; onClose: () => void; onBack?:()=>void;direction?:'forward'|'back';children: ReactNode;closeRequested?:boolean }) {
  const [closing,setClosing]=useState(false),headingId=useId();
  const latestClose=useRef(onClose);latestClose.current=onClose;
  const exit=useRef<ReturnType<typeof exitOnce>|null>(null),backdropPress=useRef(false);
  function requestClose(){if(closing)return;playSound('close');setClosing(true);exit.current?.start();}
  useEffect(()=>{setClosing(false);const task=exitOnce(()=>latestClose.current(),(document.documentElement.dataset.animations==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches)?0:PANEL_EXIT_MS);exit.current=task;return()=>task.dispose();},[title]);
  useEffect(()=>{if(closeRequested)requestClose();},[closeRequested]);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { const el = dialog.current; el?.showModal(); return () => el?.close(); }, []);
  const previous = useRef(panel);
  const fromVehicle = useRef(false);
  useEffect(()=>{
    const origin = panel==='more' && direction==='back'
      ? dialog.current?.querySelector<HTMLButtonElement>('[data-destination="'+previous.current+'"]') : null;
    const shortcut = origin && fromVehicle.current && previous.current==='garage'
      ? dialog.current?.querySelector<HTMLButtonElement>('.more-vehicle') : null;
    (shortcut || origin || heading.current)?.focus();
    previous.current=panel;
  },[panel,title,direction]);
  return <dialog data-panel={panel} ref={dialog} className={`overlay ${closing?'overlay-closing':''}`} aria-labelledby={headingId} onCancel={e=>{e.preventDefault();e.stopPropagation();haptic('interaction');requestClose();}} onPointerDown={e=>{backdropPress.current=e.target===e.currentTarget;}} onClick={e => {
      if (panel==='more') fromVehicle.current=!!(e.target as Element).closest('.more-vehicle');
      if (e.target === e.currentTarget&&backdropPress.current){haptic('interaction');requestClose();}
    }}>
    <div className="overlay-inner" inert={closing}><header className="overlay-heading"><button type="button" className={`icon-button ${onBack?'':'mobile-panel-back'}`} onClick={onBack??requestClose} aria-label={onBack?'Back to previous panel':'Back to map'}><ArrowLeft size={20}/></button><h1 id={headingId} tabIndex={-1} ref={heading}>{title}</h1><button type="button" className="icon-button" onClick={requestClose} aria-label="Close panel"><X size={20}/></button></header>
      <div key={title} className={`overlay-content slide-${direction}`}>{children}</div>
    </div>
  </dialog>;
}
