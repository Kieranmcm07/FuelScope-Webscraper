import {useEffect,useRef,useState} from 'react';
import {toolbarVisualFits} from '../ambientMotion';

/** Decorative only: never represents a route, collection or live vehicle. */
export default function ToolbarDrive(){
 const root=useRef<HTMLDivElement>(null),[visible,setVisible]=useState(false);
 useEffect(()=>{
  const parent=root.current?.parentElement;if(!parent)return;let frame=0;
  const measure=()=>{frame=0;const end=parent.getBoundingClientRect().right,controls=parent.querySelector('.filter-line')?.getBoundingClientRect();setVisible(!!controls&&toolbarVisualFits(innerWidth,end-controls.right));};
  const resize=()=>{if(!frame)frame=requestAnimationFrame(measure);};const observer=new ResizeObserver(resize);observer.observe(parent);for(const el of parent.querySelectorAll('.search-line,.filter-line'))observer.observe(el);
  resize();
  return()=>{cancelAnimationFrame(frame);observer.disconnect();};
 },[]);
 return <div ref={root} className={`toolbar-drive ${visible?'drive-visible':''}`} aria-hidden="true">
  <svg viewBox="0 0 190 48" width="190" height="48" fill="none" focusable="false">
   <path d="M0 40C55 40 62 5 112 8S158 36 190 16" stroke="var(--line)" strokeWidth="1"/>
   <path d="M0 45C56 45 73 10 116 13S159 40 190 22" stroke="var(--line)" strokeWidth="1"/>
   <g className="energy-track energy-track-back"><path d="M-80 40C-25 40 -18 5 32 8S78 36 110 16S166 8 212 20S270 38 300 10" stroke="var(--ambient-a)" strokeWidth="2.5"/><path d="M-80 45C-24 45 -7 10 36 13S79 40 110 22S166 14 212 26S270 44 300 16" stroke="var(--ambient-b)" strokeWidth="1.5"/></g>
   <g className="energy-core"><path d="M136 8C132 14 124 21 124 28a12 12 0 0 0 24 0c0-7-8-14-12-20Z" fill="var(--surface)" stroke="var(--blue)" strokeWidth="1.5"/><path d="M138 19l-7 10h6l-3 8 9-12h-6Z" fill="var(--accent-2)"/></g>
   <path d="M6 5H41M6 8H23" stroke="var(--muted)" opacity=".3"/>
  </svg>
 </div>;
}
