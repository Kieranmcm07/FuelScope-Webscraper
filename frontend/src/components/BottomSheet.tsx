import { useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export default function BottomSheet({ children, title }: { children: ReactNode; title: string }) {
  const [height, setHeight] = useState(38);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ y: number; height: number; moved: boolean } | null>(null);
  function snap(value: number) { setHeight([12, 38, 78].reduce((a, b) => Math.abs(b - value) < Math.abs(a - value) ? b : a)); }
  return <section className={`station-pane ${dragging ? 'dragging' : ''} ${height < 20 ? 'collapsed' : ''}`} style={{ '--sheet-height': `${height}dvh` } as React.CSSProperties} aria-label={title}>
    <button className="sheet-handle" aria-label={height > 50 ? 'Collapse station list' : 'Expand station list'} aria-expanded={height > 50}
      onPointerDown={e => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { y: e.clientY, height, moved: false }; setDragging(true); }}
      onPointerMove={e => { if (!drag.current) return; const delta = drag.current.y - e.clientY; if (Math.abs(delta) > 5) drag.current.moved = true; setHeight(Math.max(12, Math.min(78, drag.current.height + delta / window.innerHeight * 100))); }}
      onPointerUp={() => { const moved = drag.current?.moved; drag.current = null; setDragging(false); if (moved) snap(height); else setHeight(height > 50 ? 38 : 78); }}
      onPointerCancel={() => { drag.current = null; setDragging(false); snap(height); }}
      onClick={e => { if (e.detail === 0) setHeight(height > 50 ? 38 : 78); }}
      onKeyDown={e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); setHeight(e.key === 'ArrowUp' ? 78 : 12); } }}>
      <span className="grabber"/><span>{title}</span>{height > 50 ? <ChevronDown size={16}/> : <ChevronUp size={16}/>}
    </button>
    {children}
  </section>;
}
