/** Touch feedback survives a short tap; scrolling/cancelled gestures clear it immediately. */
export function installTouchFeedback(root:HTMLElement,reduced:()=>boolean=()=>matchMedia('(prefers-reduced-motion: reduce)').matches){
 let control:HTMLElement|null=null,pointer=-1,x=0,y=0,timer:ReturnType<typeof setTimeout>|undefined;
 const clear=()=>{clearTimeout(timer);control?.classList.remove('touch-pressed');control=null;pointer=-1;};
 const down=(event:PointerEvent)=>{
  clear();if(!['touch','pen'].includes(event.pointerType)||reduced()||event.button!==0)return;
  const target=(event.target as Element)?.closest<HTMLElement>('button,a[href],summary,[role=button],label');
  if(!target||target.matches(':disabled,[aria-disabled=true]')||target.closest('[inert],.sheet-handle'))return;
  if(target.tagName==='LABEL'&&!target.querySelector('input:not(:disabled)'))return;
  control=target;pointer=event.pointerId;x=event.clientX;y=event.clientY;control.classList.add('touch-pressed');
 };
 const move=(event:PointerEvent)=>{if(event.pointerId===pointer&&Math.hypot(event.clientX-x,event.clientY-y)>8)clear();};
 const up=(event:PointerEvent)=>{if(event.pointerId===pointer){pointer=-1;timer=setTimeout(clear,140);}};
 const doc=root.ownerDocument,view=doc?.defaultView;view?.addEventListener('blur',clear);doc?.addEventListener('visibilitychange',clear);
 root.addEventListener('pointerdown',down,true);root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',clear,true);root.addEventListener('scroll',clear,true);
 return()=>{clear();view?.removeEventListener('blur',clear);doc?.removeEventListener('visibilitychange',clear);root.removeEventListener('pointerdown',down,true);root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',clear,true);root.removeEventListener('scroll',clear,true);};
}
