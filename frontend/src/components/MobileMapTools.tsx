import {useEffect,useRef,useState} from 'react';
import {LocateFixed,SlidersHorizontal,Plus,Minus,RotateCcw,Expand} from 'lucide-react';
type Props={locating:boolean;canFit:boolean;onLocate:()=>void;onReset:()=>void;onFit:()=>void;onZoom:(delta:number)=>void};
export default function MobileMapTools({locating,canFit,onLocate,onReset,onFit,onZoom}:Props){
 const [open,setOpen]=useState(false),root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(!open)return;const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!root.current?.contains(e.target))setOpen(false);};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside);},[open]);
 function action(fn:()=>void){fn();setOpen(false);trigger.current?.focus({preventScroll:true});}
 return <div ref={root} className="mobile-map-tools" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();setOpen(false);trigger.current?.focus();}}}>
  <div className="map-tools-rail"><button data-sound="none" className="map-tool-location" aria-label="Use my current location" disabled={locating} onClick={onLocate}><LocateFixed size={19}/></button><button ref={trigger} className="map-tools-toggle" aria-expanded={open} aria-controls="mobile-map-tools-menu" aria-label="Map tools" onClick={()=>setOpen(v=>!v)}><SlidersHorizontal size={18}/></button>
  <div className="map-tools-zoom"><button aria-label="Zoom in" onClick={()=>onZoom(.5)}><Plus size={19}/></button><button aria-label="Zoom out" onClick={()=>onZoom(-.5)}><Minus size={19}/></button></div></div>
  {open&&<div className="map-tools-menu" id="mobile-map-tools-menu" role="group" aria-label="Map tools"><button data-sound="none" disabled={locating} onClick={()=>action(onLocate)}><LocateFixed size={17}/>Current location</button><button onClick={()=>onZoom(.5)}><Plus size={17}/>Zoom in</button><button onClick={()=>onZoom(-.5)}><Minus size={17}/>Zoom out</button><button onClick={()=>action(onReset)}><RotateCcw size={17}/>Reset UK view</button><button disabled={!canFit} onClick={()=>action(onFit)}><Expand size={17}/>Fit results</button></div>}
 </div>;
}
