import {describeControl,initialiseMotionDiagnostics,motionInstalled,motionLog,observeAnimation} from './motionDiagnostics.ts';
/** Imperative animations survive React className updates and finish after release. */
export function installTouchFeedback(root:HTMLElement,reduced:()=>boolean=()=>document.documentElement.dataset.animations==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches){
 let control:HTMLElement|null=null,pointer=-1,x=0,y=0,timer:ReturnType<typeof setTimeout>|undefined;
 initialiseMotionDiagnostics();motionInstalled(true);
 let animations:Animation[]=[],observers:(()=>void)[]=[],replacement:MutationObserver|undefined;
 const actionable='button,a[href],summary,[role=button],label';
 const stopAnimations=()=>{for(const animation of animations){motionLog('cancel-request',`cleanup; previous state=${animation.playState}`);animation.cancel();}animations=[];for(const stop of observers)stop();observers=[];};
 const clear=(reason:string|Event='cleanup')=>{if(control)motionLog('clear',typeof reason==='string'?reason:reason.type);clearTimeout(timer);replacement?.disconnect();replacement=undefined;stopAnimations();control?.classList.remove('touch-pressed');control=null;pointer=-1;};
 const animate=(element:Element|null,frames:Keyframe[],duration:number,fill:FillMode='none')=>{if(!element)return;if(!element.animate){motionLog('unsupported',`Animation API unavailable: ${describeControl(element)}`);return;}try{const animation=element.animate(frames,{duration,fill,easing:'cubic-bezier(.2,.75,.25,1)'});animations.push(animation);observers.push(observeAnimation(animation,element,`${describeControl(element)} ${duration}ms`));}catch{motionLog('error','Animation call failed');}};
 const down=(event:PointerEvent)=>{
  clear('new pointer');
  const target=(event.target as Element)?.closest<HTMLElement>(actionable);
  if(!target)return;
  motionLog('handler-down',`button=${event.button}`,event.pointerType);if(!['touch','pen'].includes(event.pointerType)||reduced()||event.button!==0){motionLog('suppressed',`pointer=${event.pointerType}; reduced=${reduced()}; button=${event.button}`);return;}
  if(target.matches(':disabled,[aria-disabled=true]')||target.closest('[inert],.sheet-handle,[data-motion-test]')){motionLog('suppressed','Disabled, inert, drag handle or standalone test');return;}
  if(target.tagName==='LABEL'&&!target.querySelector('input:not(:disabled)')){motionLog('suppressed','Label has no enabled input');return;}
  control=target;pointer=event.pointerId;x=event.clientX;y=event.clientY;control.classList.add('touch-pressed');
  // Leaflet owns marker transforms. Animate only its inner content.
  animate(target.matches('.price-pin')?target.querySelector('.pin-content'):target,[{scale:'1'},{scale:'.91'}],90,'forwards');
 };
 const move=(event:PointerEvent)=>{if(event.pointerId===pointer&&Math.hypot(event.clientX-x,event.clientY-y)>8)clear('drag threshold');};
 const release=(target:HTMLElement)=>{
  animate(target.matches('.price-pin')?target.querySelector('.pin-content'):target,[{scale:'.91'},{scale:'1.035',offset:.6},{scale:'1'}],300);
  // Independent properties preserve existing transforms, including chevron state.
  animate(target.querySelector('svg.lucide')??target.querySelector('.theme-preview'),[{scale:'.9',rotate:'-10deg'},{scale:'1.16',rotate:'5deg',offset:.55},{scale:'1',rotate:'0deg'}],320);
 };
 const up=(event:PointerEvent)=>{
  if(event.pointerId!==pointer)return;
  motionLog('handler-up','matching pointer=true',event.pointerType);
  pointer=-1;if(reduced()){clear();return;}stopAnimations();
  const target=control;if(!target)return;release(target);
  // React may remove a menu item on click. Transfer the tail once to a visible
  // destination control, never a cloned button, whole page or delayed navigation.
  const Observer=root.ownerDocument?.defaultView?.MutationObserver;
  if(Observer){replacement=new Observer(()=>{
   if(target.isConnected!==false)return;
   if(reduced()){clear();return;}
   // showModal runs after React's commit; do not animate navigation behind it.
   if(root.querySelector('.overlay:not(.overlay-closing):not([open])'))return;
   const next=Array.from(root.querySelectorAll<HTMLElement>('.overlay[open]:not(.overlay-closing) .overlay-heading button, .mobile-nav button.active, .desktop-nav button.active'))
    .find(el=>!el.matches(':disabled,[aria-disabled=true]')&&!el.closest('[inert]')&&el.getClientRects().length>0);
   if(!next)return;
   replacement?.disconnect();replacement=undefined;stopAnimations();target.classList.remove('touch-pressed');
   control=next;next.classList.add('touch-pressed');motionLog('transfer','Removed control -> visible navigation control');release(next);
   clearTimeout(timer);timer=setTimeout(()=>clear('release cleanup'),350);
  });replacement.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});}
  timer=setTimeout(()=>clear('release cleanup'),350);
 };
 // Programmatic scrolling after navigation must not erase a completed tap.
 const scroll=()=>{if(pointer!==-1)clear('scroll while pressed');};
 const doc=root.ownerDocument,view=doc?.defaultView,media=view?.matchMedia('(prefers-reduced-motion: reduce)');media?.addEventListener('change',clear);doc?.addEventListener('fuelscope-motion-change',clear);view?.addEventListener('blur',clear);doc?.addEventListener('visibilitychange',clear);
 const raw=(event:Event)=>{const e=event as PointerEvent;if(!(e.target as Element)?.closest?.(actionable))return;motionLog(`document ${event.type}`,describeControl(e.target as Element),e.pointerType);};
 for(const type of ['pointerdown','pointerup','pointercancel'])doc?.addEventListener(type,raw,true);
 root.addEventListener('pointerdown',down,true);root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',clear,true);root.addEventListener('scroll',scroll,true);
 return()=>{clear('listener teardown');motionInstalled(false);for(const type of ['pointerdown','pointerup','pointercancel'])doc?.removeEventListener(type,raw,true);media?.removeEventListener('change',clear);doc?.removeEventListener('fuelscope-motion-change',clear);view?.removeEventListener('blur',clear);doc?.removeEventListener('visibilitychange',clear);root.removeEventListener('pointerdown',down,true);root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',clear,true);root.removeEventListener('scroll',scroll,true);};
}
