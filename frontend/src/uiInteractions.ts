export const PANEL_EXIT_MS=200;
export function activeSettingsSection(sections:{id:string;top:number}[],threshold:number,scrollTop:number,height:number,scrollHeight:number){
 if(!sections.length)return null;
 if(scrollHeight>height+2&&scrollTop+height>=scrollHeight-3)return sections.at(-1)!.id;
 return [...sections].reverse().find(s=>s.top<=threshold)?.id??sections[0].id;
}
export function navRevealLeft(scrollLeft:number,width:number,left:number,itemWidth:number){
 if(left<scrollLeft)return left;
 if(left+itemWidth>scrollLeft+width)return left+itemWidth-width;
 return scrollLeft;
}

/** In-panel navigation must never change location.hash or browser history. */
export function scrollSettingsSection(root:HTMLElement,id:string,reducedMotion:boolean) {
  const section=root.querySelector<HTMLElement>(`#settings-${id}`);
  if(!section)return false;
  const scroller=root.closest<HTMLElement>('.overlay-content');
  if(scroller){
    const nav=root.querySelector<HTMLElement>('.settings-jumps');
    const stickyTop=nav?Number.parseFloat(getComputedStyle(nav).top)||0:0;
    const offset=Math.max(0,(nav?.offsetHeight??0)+stickyTop)+12;
    const top=settingsScrollTop(scroller.scrollTop,section.getBoundingClientRect().top,scroller.getBoundingClientRect().top,offset,scroller.scrollHeight-scroller.clientHeight);
    scroller.scrollTo({top,behavior:reducedMotion?'instant':'smooth'});
  }else section.scrollIntoView({behavior:reducedMotion?'instant':'smooth',block:'start'});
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

export function settingsScrollTop(scrollTop:number,sectionTop:number,viewportTop:number,stickyHeight:number,maxScroll:number){return Math.max(0,Math.min(maxScroll,scrollTop+sectionTop-viewportTop-stickyHeight));}

/** Keep a clicked short section selected at a clamped scroll endpoint until the user scrolls. */
export function settingsSectionIntent(){let target:string|null=null;return {select(id:string){target=id;},release(){target=null;},resolve(observed:string|null){return target??observed;}};}
