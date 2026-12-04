import {playSound} from './sounds.ts';

const rangeValues=new WeakMap<HTMLInputElement,string>();
export function beginRange(target:EventTarget|null){if(target instanceof HTMLInputElement&&target.type==='range'&&!target.disabled)rangeValues.set(target,target.value);}
export function finishRange(target:EventTarget|null){
 if(!(target instanceof HTMLInputElement)||target.type!=='range'||target.disabled)return;
 const before=rangeValues.get(target);rangeValues.delete(target);
 if(before!==undefined&&before!==target.value&&!target.closest('[data-sound="none"]'))playSound('pop');
}
export function numberStepFeedback(target:EventTarget|null,key:string){
 if(!(target instanceof HTMLInputElement)||target.type!=='number'||target.disabled||!['ArrowUp','ArrowDown'].includes(key)||document.documentElement.dataset.animations==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 target.animate?.([{outlineOffset:'0px'},{outlineOffset:'3px'},{outlineOffset:'0px'}],{duration:160,easing:'ease-out'});
}
