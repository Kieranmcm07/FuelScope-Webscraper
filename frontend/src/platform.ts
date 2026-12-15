// Set once before React mounts in the packaged build. Browser modules never import native plugins.
export type Fix = {timestamp:number;coords: Pick<GeolocationCoordinates,'latitude'|'longitude'|'accuracy'>};
export type ExportKind = 'csv'|'json'|'png';
export interface AndroidBridge {
  open(data:{url:string}):Promise<void>;
  locationPermissions():Promise<{location:string;coarseLocation:string}>;
  openLocationSettings():Promise<void>;
  position(options:PositionOptions):Promise<Fix>;
  pulse(duration:number):Promise<'requested'|'capacitor'|'unavailable'|'disabled'|'inactive'>;
  mediaStatus():Promise<{muted?:boolean;level?:number;max?:number}>;
  share(data:{title:string;text:string;url:string}):Promise<unknown>;
  save(data:{kind:ExportKind;content:string}):Promise<{saved:boolean}>;
}
export let android:AndroidBridge|undefined;
export function attachAndroid(bridge:AndroidBridge){android=bridge;}
export const androidOrigin='https://android.fuelscope.localhost';
export function isPackagedAndroid(platform:string,origin:string){
  return platform==='android' && origin===androidOrigin;
}
export function websiteOrigin(){return android?'https://fuelscope-webscraper.pages.dev':location.origin;}
export function externalUrl(href:string){
  try{
    const url=new URL(href);
    if(url.protocol==='https:'&&!url.username&&!url.password&&url.origin!==androidOrigin)return url.href;
  }catch{ /* Unsupported link. */ }
}
export function openExternal(href:string){
  const url=externalUrl(href);
  if(!url)return;
  if(android)void android.open({url}).catch(()=>window.alert('No application could open this link.'));
  else window.open(url,'_blank','noopener,noreferrer');
}
export function backAction(nested:boolean,fullscreen:boolean,panels:number,canGoBack:boolean){
  if(nested)return 'cancel';
  if(panels>0)return 'back';
  if(fullscreen)return 'fullscreen';
  return canGoBack?'back':'minimize';
}
export function servicesDisabled(code:unknown){
  return code==='OS-PLUG-GLOC-0007'||code==='OS-PLUG-GLOC-0009'||code==='OS-PLUG-GLOC-0017';
}
export function getCurrentPosition(success:(p:Fix)=>void,failure:(e:{code:number;servicesOff?:boolean})=>void,options:PositionOptions){
  if(!android)return navigator.geolocation.getCurrentPosition(success,failure,options);
  void android.position(options).then(success,e=>{
    const code=e?.code;
    failure({servicesOff:servicesDisabled(code),code:code==='OS-PLUG-GLOC-0003'||code==='OS-PLUG-GLOC-0009'?1:code==='OS-PLUG-GLOC-0010'?3:2});
  });
}
export function installation(platform:string,standalone:boolean){
  if(standalone)return '';
  if(/iPhone|iPad|iPod/i.test(platform))return 'Open FuelScope in Safari. Choose Share, then Add to Home Screen. Turn on Open as Web App if offered, tap Add, then launch FuelScope from your Home Screen.';
  if(/Android/i.test(platform))return 'Open FuelScope in Chrome or a supported browser. In the menu, choose Install and create shortcut → Install, or Add to Home screen if offered. Launch FuelScope from your home screen.';
  return 'In a supported desktop browser, use the install icon in the address bar or Install page as app in the browser menu. Launch FuelScope from your apps.';
}
