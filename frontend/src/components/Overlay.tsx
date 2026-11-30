import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export default function Overlay({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const el = dialog.current; el?.showModal(); return () => el?.close(); }, []);
  return <dialog ref={dialog} className="overlay" aria-labelledby="overlay-title" onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="overlay-inner"><header className="overlay-heading"><h1 id="overlay-title">{title}</h1><button className="icon-button" onClick={onClose} aria-label="Close panel"><X size={20}/></button></header>
      <div className="overlay-content">{children}</div>
    </div>
  </dialog>;
}
