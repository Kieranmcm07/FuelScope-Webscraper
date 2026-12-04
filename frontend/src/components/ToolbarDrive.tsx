import {useEffect,useRef,useState} from 'react';

/** Decorative only: never represents a route, collection or live vehicle. */
export default function ToolbarDrive(){
 const root=useRef<HTMLDivElement>(null),[visible,setVisible]=useState(false),[awake,setAwake]=useState(!document.hidden);
 useEffect(()=>{
  const parent=root.current?.parentElement;if(!parent)return;let frame=0;
  const measure=()=>{frame=0;const end=parent.getBoundingClientRect().right,controls=parent.querySelector('.filter-line')?.getBoundingClientRect();setVisible(!!controls&&end-controls.right>220&&innerWidth>1200);};
  const resize=()=>{if(!frame)frame=requestAnimationFrame(measure);};const observer=new ResizeObserver(resize);observer.observe(parent);for(const el of parent.querySelectorAll('.search-line,.filter-line'))observer.observe(el);
  const wake=()=>setAwake(!document.hidden);document.addEventListener('visibilitychange',wake);resize();
  return()=>{cancelAnimationFrame(frame);observer.disconnect();document.removeEventListener('visibilitychange',wake);};
 },[]);
 return <div ref={root} className={`toolbar-drive ${visible?'drive-visible':''} ${awake?'drive-awake':''}`} aria-hidden="true">
  <svg viewBox="0 0 190 48" width="190" height="48">
   <path d="M5 42H184" stroke="var(--line)"/><path className="drive-road" d="M8 45H128" stroke="var(--muted)" strokeDasharray="10 12" opacity=".4"/>
   <g className="drive-car"><path d="M15 30L25 26L38 14Q42 11 54 11H70L86 24L110 28Q116 30 116 36H13Z" fill="var(--car-paint)" stroke="var(--car-highlight)" strokeWidth="1.3"/>
    <path d="M33 24L42 15H54V24ZM58 15H69L80 24H58Z" fill="var(--car-shadow)"/><path d="M61 29H68M104 29H113" stroke="var(--car-highlight)" strokeWidth="2" strokeLinecap="round"/>
    {[34,94].map(x=><g key={x}><circle cx={x} cy="35" r="7" fill="var(--car-shadow)" stroke="var(--car-highlight)"/><g className="drive-wheel"><path d={`M${x-4} 35H${x+4}M${x} 31V39`} stroke="var(--car-highlight)" strokeWidth="1.4"/></g></g>)}
   </g>
   <path d="M158 39V9Q158 6 161 6H173Q176 6 176 9V39M155 40H179" fill="var(--subtle)" stroke="var(--blue)" strokeWidth="1.6"/>
   <rect x="162" y="11" width="10" height="8" rx="1" fill="var(--blue-soft)" stroke="var(--blue)"/>
   <path d="M176 13L183 20V32Q183 37 179 32V27H176" fill="none" stroke="var(--accent-2)" strokeWidth="1.5"/>
  </svg>
 </div>;
}
