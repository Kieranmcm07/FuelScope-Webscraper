export const PANEL_EXIT_MS=200;

/** In-panel navigation must never change location.hash or browser history. */
export function scrollSettingsSection(root:HTMLElement,id:string,reducedMotion:boolean) {
  const section=root.querySelector<HTMLElement>(`#settings-${id}`);
  if(!section)return false;
  section.scrollIntoView({behavior:reducedMotion?'instant':'smooth',block:'start'});
  const heading=section.querySelector('legend');
  if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
  return true;
}

export function resultRows<T extends {id:string}>(stations:T[],featuredId:string|null) {
  return featuredId?stations.filter(s=>s.id!==featuredId):stations;
}

export function exitOnce(done:()=>void,delay:number,schedule:(fn:()=>void,ms:number)=>ReturnType<typeof setTimeout>=setTimeout,cancel:typeof clearTimeout=clearTimeout) {
  let started=false,disposed=false,timer:ReturnType<typeof setTimeout>|undefined;
  return {start(){if(started||disposed)return;started=true;if(delay===0)done();else timer=schedule(()=>{if(!disposed)done();},delay);},dispose(){disposed=true;if(timer!==undefined)cancel(timer);}};
}
