import {useCallback,useEffect,useRef,useState} from 'react';
import {playSound} from './sounds';
export function usePanelNavigation<T extends string>() {
  const [stack,setStack]=useState<T[]>([]),[direction,setDirection]=useState<'forward'|'back'>('forward');
  const current=useRef(stack);current.current=stack;
  useEffect(()=>{
    history.replaceState({...history.state,fuelscopePanels:[]},'');
    const pop=(event:PopStateEvent)=>{const next=Array.isArray(event.state?.fuelscopePanels)?event.state.fuelscopePanels:[];setDirection(next.length<current.current.length?'back':'forward');setStack(next);};
    addEventListener('popstate',pop);return()=>removeEventListener('popstate',pop);
  },[]);
  const open=useCallback((panel:T|null)=>{
    if(panel===null){if(current.current.length){playSound('close');history.go(-current.current.length);}return;}
    if(current.current.at(-1)===panel)return;
    const next=[...current.current,panel];history.pushState({...history.state,fuelscopePanels:next},'');setDirection('forward');setStack(next);playSound('open');
  },[]);
  const back=useCallback(()=>{playSound('close');history.back();},[]);
  return {panel:stack.at(-1)??null,open,back,canBack:stack.length>1,direction};
}
