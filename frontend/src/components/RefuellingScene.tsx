import {useEffect,useId,useRef,useState} from 'react';

export default function RefuellingScene(){
 const ref=useRef<HTMLElement>(null),id=useId().replaceAll(':','');
 const [flash,setFlash]=useState(false),flashTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 useEffect(()=>()=>clearTimeout(flashTimer.current),[]);
 const [visible,setVisible]=useState(false),[awake,setAwake]=useState(!document.hidden);
 useEffect(()=>{const update=()=>setAwake(!document.hidden);document.addEventListener('visibilitychange',update);const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{threshold:.15});if(ref.current)observer.observe(ref.current);return()=>{observer.disconnect();document.removeEventListener('visibilitychange',update);};},[]);
 return <figure ref={ref} className={`refuelling-scene ${visible&&awake?'scene-running':''}`}>
 <button type="button" className="scene-tap" aria-label="Light up the car headlights" title="Tap the car to light its headlights" data-sound="none" onClick={()=>{if(flash)return;setFlash(true);flashTimer.current=setTimeout(()=>setFlash(false),700);}}>
 <svg viewBox="0 0 720 290" role="img" aria-labelledby={`${id}-title`}><title id={`${id}-title`}>An original FuelScope sports saloon connected to a fuel pump</title>
 <defs>
  <linearGradient id={`${id}-paint`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--car-highlight)"/><stop offset=".45" stopColor="var(--car-paint)"/><stop offset="1" stopColor="var(--car-shadow)"/></linearGradient>
  <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#344454"/><stop offset="1" stopColor="#080f18"/></linearGradient>
  <radialGradient id={`${id}-light`}><stop stopColor="var(--blue)" stopOpacity=".15"/><stop offset="1" stopColor="var(--blue)" stopOpacity="0"/></radialGradient>
  <clipPath id={`${id}-bodyclip`}><path d="M89 181Q102 166 162 160L229 122Q253 108 327 108L389 111Q423 118 467 154L530 163Q549 165 554 184L551 207H96Q81 204 89 181Z"/></clipPath>
 </defs>
 <ellipse cx="350" cy="205" rx="315" ry="110" fill={`url(#${id}-light)`}/>
 <path d="M36 240H681M82 250H632" stroke="var(--line)" strokeWidth="1"/>
 <ellipse cx="318" cy="227" rx="245" ry="11" fill="#000" opacity=".32"/>
 <g className="scene-pump"><rect x="592" y="99" width="67" height="136" rx="10" fill="var(--subtle)" stroke="var(--line)" strokeWidth="2"/><path d="M592 124V109Q592 99 602 99H649Q659 99 659 109V124Z" fill="var(--action)"/>
 <text x="625" y="115" textAnchor="middle" fontSize="9" fontWeight="700" fill="white" letterSpacing="1">FUEL</text>
 <rect x="602" y="134" width="47" height="25" rx="4" fill="#080d0b"/>
 <path d="M609 146H642" stroke="#e9b643" strokeWidth="5" strokeDasharray="3 4" className="scene-meter"/>
 <rect x="605" y="173" width="12" height="17" rx="2" fill="var(--line)"/><path d="M626 177H645M626 184H639" stroke="var(--muted)" strokeWidth="2"/>
 <path d="M584 235H666" stroke="var(--muted)" strokeWidth="5" strokeLinecap="round"/>
 </g>
 <path d="M653 165C687 168 684 221 664 225C624 233 586 148 540 165" fill="none" stroke="#0a1019" strokeWidth="9"/>
 <path d="M653 165C687 168 684 221 664 225C624 233 586 148 540 165" fill="none" stroke="var(--blue)" strokeOpacity=".7" strokeWidth="2" strokeDasharray="4 20" className="scene-flow"/>
 <path d="M89 181Q102 166 162 160L229 122Q253 108 327 108L389 111Q423 118 467 154L530 163Q549 165 554 184L551 207H96Q81 204 89 181Z" fill={`url(#${id}-paint)`} stroke="var(--car-highlight)" strokeOpacity=".5"/>
 <path d="M182 158L239 124Q265 115 322 116L383 119Q413 127 444 154Z" fill={`url(#${id}-glass)`} stroke="#7e95a7" strokeWidth="1.5"/>
 <path d="M302 116L298 157M389 121L404 155" stroke="var(--car-shadow)" strokeWidth="7"/>
 <path d="M100 179Q252 168 537 177M241 164L235 204M406 161L418 204" fill="none" stroke="var(--car-shadow)" strokeOpacity=".7"/>
 <path d="M271 174H291M426 175H443" stroke="var(--car-highlight)" strokeWidth="3" strokeLinecap="round"/>
 <path d="M92 186L125 182L119 190L90 193Z" fill="#e5f7ff"/><path d="M526 177L551 181V187L527 184Z" fill="#e67c78"/>
 <path d="M100 209H540" stroke="#111b25" strokeWidth="7"/>
 <path d="M246 151L229 150Q224 151 225 157L243 160Z" fill="var(--car-paint)" stroke="var(--car-highlight)"/>
 <g clipPath={`url(#${id}-bodyclip)`}><path d="M180 102L260 102L340 215L260 215Z" fill="#fff" opacity=".09" className="scene-reflection"/></g>
 {[177,469].map(x=><g key={x}><circle cx={x} cy="207" r="32" fill="#070c12"/><circle cx={x} cy="207" r="24" fill="#35414c" stroke="#8794a0" strokeWidth="2"/>{[0,72,144,216,288].map(angle=><path key={angle} d={`M${x-3} 204L${x-7} 187L${x-1} 185L${x+3} 205Z`} fill="#b6c1ca" transform={`rotate(${angle} ${x} 207)`}/>)}<circle cx={x} cy="207" r="7" fill="#14212d" stroke="#7f8e9b"/></g>)}
 <rect x="528" y="158" width="17" height="10" rx="3" fill="var(--car-shadow)"/><path d="M544 163L552 167L552 179" fill="none" stroke="#252f39" strokeWidth="7" strokeLinecap="round"/>
 {flash&&<ellipse className="scene-beam" cx="80" cy="188" rx="58" ry="12" fill="var(--blue)" aria-hidden="true"/>}
 </svg></button>
 <figcaption><span className="scene-eyebrow">A better stop along the way</span><strong>Less searching. More road ahead.</strong><span>Independent fuel comparisons. Always free.</span></figcaption>
 </figure>;
}
