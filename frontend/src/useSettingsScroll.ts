import {useEffect,useRef,useState,type RefObject} from 'react';
import {activeSettingsSection,navRevealLeft,scrollSettingsSection,settingsSectionIntent} from './uiInteractions';

export function useSettingsScroll(root:RefObject<HTMLDivElement|null>,touch:boolean){
 const [active,setActive]=useState('appearance'),previous=useRef(active),intent=useRef(settingsSectionIntent()),scheduleRef=useRef(()=>{});
 const navigate=(id:string)=>{if(!root.current)return;intent.current.select(id);scrollSettingsSection(root.current,id,matchMedia('(prefers-reduced-motion: reduce)').matches);scheduleRef.current();};
 useEffect(()=>{
  const panel=root.current,scroller=panel?.closest<HTMLElement>('.overlay-content'),nav=panel?.querySelector<HTMLElement>('.settings-jumps');
  if(!panel||!scroller||!nav)return;
  let frame=0;
  const update=()=>{frame=0;const viewport=scroller.getBoundingClientRect(),threshold=Math.max(viewport.top,nav.getBoundingClientRect().bottom)+12;
   const sections=Array.from(panel.querySelectorAll<HTMLElement>('fieldset[id^="settings-"]')).map(el=>({id:el.id.replace('settings-',''),top:el.getBoundingClientRect().top}));
   const id=intent.current.resolve(activeSettingsSection(sections,threshold,scroller.scrollTop,scroller.clientHeight,scroller.scrollHeight));
   if(id&&id!==previous.current){previous.current=id;setActive(id);}
   const button=nav.querySelector<HTMLElement>(`[aria-controls="settings-${id}"]`);
   if(button){nav.style.setProperty('--category-x',`${button.offsetLeft}px`);nav.style.setProperty('--category-width',`${button.offsetWidth}px`);
    const left=navRevealLeft(nav.scrollLeft,nav.clientWidth,button.offsetLeft,button.offsetWidth);if(left!==nav.scrollLeft)nav.scrollTo({left,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
   }
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
  scheduleRef.current=schedule;
  const manual=(event:Event)=>{const target=event.target as HTMLElement;if(event.type==='pointerdown'&&target!==scroller)return;if(target.closest?.('.settings-jumps'))return;if(event instanceof KeyboardEvent&&(target.closest?.('input,select,textarea,[contenteditable=true]')||!['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key)))return;intent.current.release();schedule();};
  for(const type of ['wheel','touchmove','keydown','pointerdown'])scroller.addEventListener(type,manual,{passive:true});
  const observer=new ResizeObserver(schedule);observer.observe(panel);observer.observe(scroller);
  scroller.addEventListener('scroll',schedule,{passive:true});schedule();
  return()=>{scheduleRef.current=()=>{};for(const type of ['wheel','touchmove','keydown','pointerdown'])scroller.removeEventListener(type,manual);cancelAnimationFrame(frame);observer.disconnect();scroller.removeEventListener('scroll',schedule);};
 },[root,touch]);
 return {active,navigate};
}
