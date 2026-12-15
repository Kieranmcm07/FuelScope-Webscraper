import {App} from '@capacitor/app';
import {Capacitor,registerPlugin} from '@capacitor/core';
import {Geolocation} from '@capacitor/geolocation';
import {Haptics,ImpactStyle} from '@capacitor/haptics';
import {Share} from '@capacitor/share';
import {attachAndroid,backAction,externalUrl,openExternal,isPackagedAndroid,type AndroidBridge} from './platform';
import {resumeRefresh} from './refresh';

const files=registerPlugin<Pick<AndroidBridge,'save'|'open'>>('FuelScopeActions');

export function startAndroid(){
  if(!isPackagedAndroid(Capacitor.getPlatform(),location.origin))return;
  attachAndroid({
    position:options=>Geolocation.getCurrentPosition(options),
    pulse:()=>Haptics.impact({style:ImpactStyle.Light}),
    share:data=>Share.share(data),
    save:data=>files.save(data),
    open:data=>files.open(data),
  });
  const back=App.addListener('backButton',({canGoBack})=>{
    const nested=document.querySelector<HTMLDialogElement>('dialog[open]:not([data-panel])');
    switch(backAction(!!nested,!!document.fullscreenElement,history.state?.fuelscopePanels?.length??0,canGoBack)){
      case 'cancel':nested?.dispatchEvent(new Event('cancel',{cancelable:true}));break;
      case 'back':history.back();break;
      case 'fullscreen':void document.exitFullscreen();break;
      case 'minimize':void App.minimizeApp();
    }
  });
  const state=App.addListener('appStateChange',({isActive})=>{if(isActive)resumeRefresh();});
  function external(event:MouseEvent){
    const anchor=event.target instanceof Element?event.target.closest<HTMLAnchorElement>('a[href]'):null;
    if(!anchor||anchor.hasAttribute('download')||event.defaultPrevented)return;
    const url=externalUrl(anchor.href);
    if(!url)return;
    event.preventDefault();
    openExternal(url);
  }
  document.addEventListener('click',external);
  window.addEventListener('pagehide',event=>{
    if(event.persisted)return;
    document.removeEventListener('click',external);
    void back.then(handle=>handle.remove());
    void state.then(handle=>handle.remove());
  });
}
