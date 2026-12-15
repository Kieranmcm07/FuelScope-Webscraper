import {updateFeed,type UpdatePlugin} from './updateStatus';
import {App} from '@capacitor/app';
import {Capacitor,registerPlugin} from '@capacitor/core';
import {Geolocation} from '@capacitor/geolocation';
import {Haptics} from '@capacitor/haptics';
import {Share} from '@capacitor/share';
import {attachAndroid,backAction,externalUrl,openExternal,isPackagedAndroid,type AndroidBridge} from './platform';
import {setAudioForeground} from './sounds';
import {haptic,setHapticForeground} from './haptics';
import {setRefreshForeground} from './refresh';

const actions=registerPlugin<Pick<AndroidBridge,'save'|'open'|'mediaStatus'|'openLocationSettings'>&{
  touchPulse(data:{duration:number}):Promise<{result:Awaited<ReturnType<AndroidBridge['pulse']>>}>;
}>('FuelScopeActions');

export function startAndroid(){
  if(!isPackagedAndroid(Capacitor.getPlatform(),location.origin))return;
  const stopUpdates=updateFeed.connect(registerPlugin<UpdatePlugin>('FuelScopeUpdates'));
  attachAndroid({
    locationPermissions:()=>Geolocation.checkPermissions(),
    openLocationSettings:()=>actions.openLocationSettings(),
    position:options=>Geolocation.getCurrentPosition(options),
    mediaStatus:()=>actions.mediaStatus(),
    pulse:async duration=>{
      const started=Date.now();
      const {result}=await actions.touchPulse({duration});
      if(result==='capacitor'){
        if(document.hidden||Date.now()-started>180)return 'inactive';
        await Haptics.vibrate({duration});
      }
      return result;
    },
    share:data=>Share.share(data),
    save:data=>actions.save(data),
    open:data=>actions.open(data),
  });
  const back=App.addListener('backButton',({canGoBack})=>{
    const nested=document.querySelector<HTMLDialogElement>('dialog[open]:not([data-panel])');
    if(nested||history.state?.fuelscopePanels?.length||document.fullscreenElement)haptic('interaction');
    switch(backAction(!!nested,!!document.fullscreenElement,history.state?.fuelscopePanels?.length??0,canGoBack)){
      case 'cancel':nested?.dispatchEvent(new Event('cancel',{cancelable:true}));break;
      case 'back':history.back();break;
      case 'fullscreen':void document.exitFullscreen();break;
      case 'minimize':void App.minimizeApp();
    }
  });
  const state=App.addListener('appStateChange',({isActive})=>{
    setAudioForeground(isActive);
    setHapticForeground(isActive);
    setRefreshForeground(isActive);
  });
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
    stopUpdates();
    document.removeEventListener('click',external);
    void back.then(handle=>handle.remove());
    void state.then(handle=>handle.remove());
  });
}
