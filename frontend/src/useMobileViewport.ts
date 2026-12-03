import {useEffect} from 'react';
import {keyboardVisible,mobileQuery} from './mobileLayout';
/** Visual viewport affects overlays only; opening the keyboard does not resize the map. */
export function useMobileViewport(){
 useEffect(()=>{const viewport=window.visualViewport,media=matchMedia(mobileQuery);let frame=0;
 const measure=()=>{frame=0;const root=document.documentElement,active=document.activeElement;
 const editing=!!active?.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]),textarea,[contenteditable=true]');
 root.dataset.mobile=String(media.matches);root.dataset.keyboard=String(media.matches&&keyboardVisible(window.innerHeight,viewport?.height??window.innerHeight,editing,viewport?.scale??1));
 root.style.setProperty('--mobile-visible-height',`${viewport?.height??window.innerHeight}px`);root.style.setProperty('--mobile-viewport-top',`${viewport?.offsetTop??0}px`);
 };
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure);};measure();viewport?.addEventListener('resize',schedule);viewport?.addEventListener('scroll',schedule);media.addEventListener('change',schedule);window.addEventListener('resize',schedule);document.addEventListener('focusin',schedule);document.addEventListener('focusout',schedule);
 return()=>{cancelAnimationFrame(frame);viewport?.removeEventListener('resize',schedule);viewport?.removeEventListener('scroll',schedule);media.removeEventListener('change',schedule);window.removeEventListener('resize',schedule);document.removeEventListener('focusin',schedule);document.removeEventListener('focusout',schedule);delete document.documentElement.dataset.keyboard;delete document.documentElement.dataset.mobile;document.documentElement.style.removeProperty('--mobile-visible-height');document.documentElement.style.removeProperty('--mobile-viewport-top');};
 },[]);
}
