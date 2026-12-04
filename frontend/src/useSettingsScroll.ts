import {useEffect,useRef,useState,type RefObject} from 'react';
import {activeSettingsSection,navRevealLeft} from './uiInteractions';

export function useSettingsScroll(root:RefObject<HTMLDivElement|null>,touch:boolean){
 const [active,setActive]=useState('appearance'),previous=useRef(active);
 useEffect(()=>{
  const panel=root.current,scroller=panel?.closest<HTMLElement>('.overlay-content'),nav=panel?.querySelector<HTMLElement>('.settings-jumps');
  if(!panel||!scroller||!nav)return;
  let frame=0;
  const update=()=>{frame=0;const viewport=scroller.getBoundingClientRect(),threshold=viewport.top+nav.offsetHeight+14;
   const sections=Array.from(panel.querySelectorAll<HTMLElement>('fieldset[id^="settings-"]')).map(el=>({id:el.id.replace('settings-',''),top:el.getBoundingClientRect().top}));
   const id=activeSettingsSection(sections,threshold,scroller.scrollTop,scroller.clientHeight,scroller.scrollHeight);
   if(id&&id!==previous.current){previous.current=id;setActive(id);}
   const button=nav.querySelector<HTMLElement>(`[aria-controls="settings-${id}"]`);
   if(button){nav.style.setProperty('--category-x',`${button.offsetLeft}px`);nav.style.setProperty('--category-width',`${button.offsetWidth}px`);
    const left=navRevealLeft(nav.scrollLeft,nav.clientWidth,button.offsetLeft,button.offsetWidth);if(left!==nav.scrollLeft)nav.scrollTo({left,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
   }
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
  const observer=new ResizeObserver(schedule);observer.observe(panel);observer.observe(scroller);
  scroller.addEventListener('scroll',schedule,{passive:true});schedule();
  return()=>{cancelAnimationFrame(frame);observer.disconnect();scroller.removeEventListener('scroll',schedule);};
 },[root,touch]);
 return active;
}
