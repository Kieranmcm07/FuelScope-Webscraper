import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ChevronDown,ChevronUp} from 'lucide-react';
const stops=[.16,.49,1];
export default function BottomSheet({children,title}:{children:ReactNode;title:string}){
 const pane=useRef<HTMLElement>(null),[level,setLevel]=useState(.49),[size,setSize]=useState(560),[dragging,setDragging]=useState(false);
 const drag=useRef<{y:number;level:number;next:number;moved:boolean}|null>(null),frame=useRef(0);
 useEffect(()=>{const el=pane.current,parent=el?.parentElement;if(!parent)return;const resize=()=>setSize(Math.max(200,Math.min(window.innerHeight*.78,parent.clientHeight-140)));resize();const observer=new ResizeObserver(resize);observer.observe(parent);return()=>{observer.disconnect();cancelAnimationFrame(frame.current);};},[]);
 function finish(cancel=false){const state=drag.current;if(!state)return;cancelAnimationFrame(frame.current);frame.current=0;drag.current=null;setDragging(false);setLevel(cancel?level:state.moved?stops.reduce((a,b)=>Math.abs(b-state.next)<Math.abs(a-state.next)?b:a):level>.7?.49:1);pane.current?.style.removeProperty('transform');}
 return <section ref={pane} className={`station-pane ${dragging?'dragging':''} ${level<.2?'collapsed':''}`} style={{'--sheet-size':`${size}px`,'--sheet-offset':`${(1-level)*size}px`,'--sheet-visible':`${level*size}px`} as React.CSSProperties} aria-label={title}>
 <button className="sheet-handle" aria-label={level>.7?'Collapse station list':'Expand station list'} aria-expanded={level>.7}
 onPointerDown={e=>{if(e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);drag.current={y:e.clientY,level,next:level,moved:false};setDragging(true);}}
 onPointerMove={e=>{const state=drag.current;if(!state)return;const delta=state.y-e.clientY;state.moved||=Math.abs(delta)>5;state.next=Math.max(.16,Math.min(1,state.level+delta/size));if(!frame.current)frame.current=requestAnimationFrame(()=>{frame.current=0;if(pane.current&&drag.current)pane.current.style.transform=`translate3d(0,${(1-drag.current.next)*size}px,0)`;});}}
 onPointerUp={()=>finish()} onPointerCancel={()=>finish(true)} onLostPointerCapture={()=>finish(true)}
 onClick={e=>{if(e.detail===0)setLevel(level>.7?.49:1);}}
 onKeyDown={e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();setLevel(e.key==='ArrowUp'?1:.16);}}}>
 <span className="grabber"/><span>{title}</span>{level>.7?<ChevronDown size={16}/>:<ChevronUp size={16}/>}</button>
 <div className="sheet-body">{children}</div></section>;
}
