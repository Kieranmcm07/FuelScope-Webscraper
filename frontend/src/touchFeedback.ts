import {describeControl,initialiseMotionDiagnostics,motionInstalled,motionLog,observeAnimation} from './motionDiagnostics.ts';
/** Imperative animations survive React className updates and finish after release. */
export function installTouchFeedback(root:HTMLElement,reduced:()=>boolean=()=>document.documentElement.dataset.animations==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches){
 let control:HTMLElement|null=null,pointer=-1,x=0,y=0,timer:ReturnType<typeof setTimeout>|undefined;
 initialiseMotionDiagnostics();motionInstalled(true);
 let animations:Animation[]=[],observers:(()=>void)[]=[];
 const stopAnimations=()=>{for(const animation of animations){motionLog('cancel-request',`cleanup; previous state=${animation.playState}`);animation.cancel();}animations=[];for(const stop of observers)stop();observers=[];};
 const clear=(reason:string|Event='cleanup')=>{if(control)motionLog('clear',typeof reason==='string'?reason:reason.type);clearTimeout(timer);stopAnimations();control?.classList.remove('touch-pressed');control=null;pointer=-1;};
 const animate=(element:Element|null,frames:Keyframe[],duration:number,fill:FillMode='none')=>{if(!element?.animate){motionLog('unsupported',`No animation target/API: ${describeControl(element)}`);return;}try{const animation=element.animate(frames,{duration,fill,easing:'cubic-bezier(.2,.8,.2,1)'});animations.push(animation);observers.push(observeAnimation(animation,element,`${describeControl(element)} ${duration}ms`));}catch{motionLog('error','Animation call failed');}};
 const down=(event:PointerEvent)=>{
  clear('new pointer');motionLog('handler-down',`button=${event.button}`,event.pointerType);if(!['touch','pen'].includes(event.pointerType)||reduced()||event.button!==0){motionLog('suppressed',`pointer=${event.pointerType}; reduced=${reduced()}; button=${event.button}`);return;}
  const target=(event.target as Element)?.closest<HTMLElement>('button,a[href],summary,[role=button],label');
  if(!target){motionLog('suppressed','No actionable ancestor');return;}
  if(target.matches(':disabled,[aria-disabled=true]')||target.closest('[inert],.sheet-handle,[data-motion-test]')){motionLog('suppressed','Disabled, inert, drag handle or standalone test');return;}
  if(target.tagName==='LABEL'&&!target.querySelector('input:not(:disabled)')){motionLog('suppressed','Label has no enabled input');return;}
  control=target;pointer=event.pointerId;x=event.clientX;y=event.clientY;control.classList.add('touch-pressed');
  // Leaflet owns marker transforms. Animate only its inner content.
  animate(target.matches('.price-pin')?target.querySelector('.pin-content'):target,[{scale:'1'},{scale:'.96'}],100,'forwards');
 };
 const move=(event:PointerEvent)=>{if(event.pointerId===pointer&&Math.hypot(event.clientX-x,event.clientY-y)>8)clear('drag threshold');};
 const up=(event:PointerEvent)=>{
  motionLog('handler-up',`matching pointer=${event.pointerId===pointer}`,event.pointerType);if(event.pointerId!==pointer)return;
  pointer=-1;if(reduced()){clear();return;}stopAnimations();
  const target=control,icon=target?.querySelector('svg.lucide');
  animate(target?.matches('.price-pin')?target.querySelector('.pin-content'):target,[{scale:'.96'},{scale:'1'}],220);
  animate(icon??target?.querySelector('.theme-preview')??null,[{transform:'scale(.88) rotate(-7deg)'},{transform:'scale(1.12) rotate(3deg)',offset:.5},{transform:'scale(1) rotate(0deg)'}],320);
  timer=setTimeout(()=>clear('release cleanup'),360);
 };
 // Programmatic scrolling after navigation must not erase a completed tap.
 const scroll=()=>{if(pointer!==-1)clear('scroll while pressed');};
 const doc=root.ownerDocument,view=doc?.defaultView,media=view?.matchMedia('(prefers-reduced-motion: reduce)');media?.addEventListener('change',clear);doc?.addEventListener('fuelscope-motion-change',clear);view?.addEventListener('blur',clear);doc?.addEventListener('visibilitychange',clear);
 const raw=(event:Event)=>{const e=event as PointerEvent;motionLog(`document ${event.type}`,describeControl(e.target as Element),e.pointerType);};
 for(const type of ['pointerdown','pointerup','pointercancel'])doc?.addEventListener(type,raw,true);
 root.addEventListener('pointerdown',down,true);root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',clear,true);root.addEventListener('scroll',scroll,true);
 return()=>{clear('listener teardown');motionInstalled(false);for(const type of ['pointerdown','pointerup','pointercancel'])doc?.removeEventListener(type,raw,true);media?.removeEventListener('change',clear);doc?.removeEventListener('fuelscope-motion-change',clear);view?.removeEventListener('blur',clear);doc?.removeEventListener('visibilitychange',clear);root.removeEventListener('pointerdown',down,true);root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',clear,true);root.removeEventListener('scroll',scroll,true);};
}
