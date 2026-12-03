import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ChevronDown,ChevronUp} from 'lucide-react';
import {formatPrice} from '../types';
import {mobileQuery,nearestSheet,readSheetPosition,sheetGeometry,stepSheet,type SheetPosition} from '../mobileLayout';
export default function BottomSheet({children,title,lowest,demo=false,revealKey,warning}:{children:ReactNode;title:string;lowest?:number|null;demo?:boolean;revealKey?:string;warning?:string}){
 const pane=useRef<HTMLElement>(null),[position,setPosition]=useState<SheetPosition>(()=>{try{return readSheetPosition(localStorage);}catch{return 'collapsed';}});
 const [geometry,setGeometry]=useState(()=>sheetGeometry(650,116)),[dragging,setDragging]=useState(false),[mobile,setMobile]=useState(()=>matchMedia(mobileQuery).matches);
 const visible=geometry[position],size=geometry.expanded;
 const previousView=useRef(revealKey);
 useEffect(()=>{if(previousView.current!==revealKey&&mobile&&position==='collapsed')setPosition('half');previousView.current=revealKey;},[revealKey,mobile,position]);
 const drag=useRef<{y:number;height:number;next:number;moved:boolean}|null>(null),frame=useRef(0),body=useRef<HTMLDivElement>(null);
 function commit(next:SheetPosition){setPosition(next);try{localStorage.setItem('fuelscope-mobile-sheet',next);}catch{/* Session preference still works. */}}
 useEffect(()=>{const el=pane.current,parent=el?.parentElement;if(!parent)return;const media=matchMedia(mobileQuery),controls=parent.querySelector<HTMLElement>('.search-controls');
 const resize=()=>{setMobile(media.matches);if(media.matches){const next=sheetGeometry(parent.clientHeight,(controls?.offsetTop??8)+(controls?.offsetHeight??104));setGeometry(old=>old.expanded===next.expanded&&old.half===next.half?old:next);}};
 resize();const observer=new ResizeObserver(resize);observer.observe(parent);if(controls)observer.observe(controls);media.addEventListener('change',resize);
 return()=>{observer.disconnect();media.removeEventListener('change',resize);cancelAnimationFrame(frame.current);};},[]);
 // Collapsed content is not keyboard-focusable. Desktop always exposes the full list.
 useEffect(()=>{if(body.current)body.current.inert=mobile&&position==='collapsed';},[mobile,position]);
 function finish(cancel=false){const state=drag.current;if(!state)return;cancelAnimationFrame(frame.current);frame.current=0;drag.current=null;setDragging(false);if(!cancel)commit(state.moved?nearestSheet(state.next,geometry):position==='expanded'?'collapsed':stepSheet(position,1));pane.current?.style.removeProperty('transform');}
 return <section ref={pane} className={`station-pane ${dragging?'dragging':''} ${position==='collapsed'?'collapsed':''}`} data-position={position} style={{'--sheet-size':`${size}px`,'--sheet-offset':`${size-visible}px`,'--sheet-visible':`${visible}px`} as React.CSSProperties} aria-label={title}>
 <div className="sheet-toolbar"><button className="sheet-handle" aria-label={`${title}. ${position==='expanded'?'Collapse results':'Expand results'}`} aria-expanded={position!=='collapsed'} aria-controls="sheet-results"
 onPointerDown={e=>{if(e.button!==0)return;e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);drag.current={y:e.clientY,height:visible,next:visible,moved:false};setDragging(true);}}
 onPointerMove={e=>{const state=drag.current;if(!state)return;e.stopPropagation();const delta=state.y-e.clientY;state.moved||=Math.abs(delta)>6;state.next=Math.max(geometry.collapsed,Math.min(size,state.height+delta));if(!frame.current)frame.current=requestAnimationFrame(()=>{frame.current=0;if(pane.current&&drag.current)pane.current.style.transform=`translate3d(0,${size-drag.current.next}px,0)`;});}}
 onPointerUp={()=>finish()} onPointerCancel={()=>finish(true)} onLostPointerCapture={()=>finish(true)}
 onClick={e=>{if(e.detail===0)commit(position==='expanded'?'collapsed':stepSheet(position,1));}}
 onKeyDown={e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();commit(stepSheet(position,e.key==='ArrowUp'?1:-1));}else if(e.key==='Home'||e.key==='End'){e.preventDefault();commit(e.key==='Home'?'collapsed':'expanded');}}}>
 <span className="grabber"/><span className="sheet-summary"><span>{demo?'Demo · fictional stations':title}</span><small className={warning?'sheet-warning':undefined}>{warning?warning:lowest!=null?<>{demo?'Sample lowest':'Lowest'} <strong>{formatPrice(lowest)}p</strong> / litre</>:'Browse stations on the map'}</small></span></button>
 <div className="sheet-position-actions"><button className="icon-button" aria-label="Show fewer results" disabled={position==='collapsed'} onClick={()=>commit(stepSheet(position,-1))}><ChevronDown size={20}/></button><button className="icon-button" aria-label="Show more results" disabled={position==='expanded'} onClick={()=>commit(stepSheet(position,1))}><ChevronUp size={20}/></button></div></div>
 <div ref={body} className="sheet-body" id="sheet-results">{children}</div></section>;
}
