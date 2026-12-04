import {useCallback,useEffect,useRef,useState} from 'react';
import {playSound} from './sounds';
import {panelNavigation} from './panelNavigation';
export function usePanelNavigation<T extends string>() {
  const [stack,setStack]=useState<T[]>([]),[direction,setDirection]=useState<'forward'|'back'>('forward');
  const navigation=useRef<ReturnType<typeof panelNavigation<T>>|null>(null);
  if(!navigation.current)navigation.current=panelNavigation<T>({
    change:(next,direction)=>{setDirection(direction);setStack(next);},
    push:next=>history.pushState({...history.state,fuelscopePanels:next},''),
    go:delta=>history.go(delta),opened:()=>playSound('open'),
  });
  useEffect(()=>{
    history.replaceState({...history.state,fuelscopePanels:[]},'');
    const pop=(event:PopStateEvent)=>navigation.current?.pop(Array.isArray(event.state?.fuelscopePanels)?event.state.fuelscopePanels:[]);
    addEventListener('popstate',pop);return()=>removeEventListener('popstate',pop);
  },[]);
  const open=useCallback((panel:T|null)=>{
    navigation.current?.open(panel);
  },[]);
  const back=useCallback(()=>{playSound('close');navigation.current?.back();},[]);
  return {panel:stack.at(-1)??null,open,back,canBack:stack.length>1,direction};
}
