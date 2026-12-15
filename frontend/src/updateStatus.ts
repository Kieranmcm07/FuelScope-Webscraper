export interface UpdateState {
  name:string; code:number; channel:'release'|'debug'; enabled:boolean; automatic:boolean;
  last:number; phase:'idle'|'checking'|'downloading'|'ready'|'installing'; percent:number;
  permitted:boolean; message:string; reminder?:number;
  offer?:{version:string;code:number;date:string;notes:string;size:number};
}
export type UpdateAction='auto'|'check'|'permission'|'download'|'cancel'|'install'|'later';
export interface UpdatePlugin {
  status():Promise<UpdateState>;
  addListener(name:'status',listener:(state:UpdateState)=>void):Promise<{remove():Promise<void>}>;
  action(data:{action:UpdateAction;value?:boolean}):Promise<void>;
}

export function available(state?:UpdateState){
  return state?.enabled && state.channel==='release' && state.offer && state.offer.code>state.code
    ? state.offer : undefined;
}

// Share a single native listener. Reading status never starts a network check.
export function createUpdateFeed(){
  let current:UpdateState|undefined, plugin:UpdatePlugin|undefined, failed=false;
  let announced='';
  const listeners=new Set<()=>void>();
  const emit=()=>listeners.forEach(fn=>fn());
  return {
    snapshot:()=>current,
    offer:()=>available(current),
    failed:()=>failed,
    subscribe(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn);};},
    connect(source:UpdatePlugin){
      plugin=source;
      let closed=false,received=false;
      const receive=(value:UpdateState)=>{
        if(closed)return;
        received=true;failed=false;current=value;emit();
      };
      const listener=source.addListener('status',receive);
      void listener.then(()=>source.status()).then(value=>{
        if(!received)receive(value);
      }).catch(()=>{if(!closed&&!received){failed=true;emit();}});
      return ()=>{
        closed=true;plugin=undefined;
        void listener.then(handle=>handle.remove()).catch(()=>{});
      };
    },
    async send(action:UpdateAction,value?:boolean){
      if(!plugin||!current?.enabled||current.channel!=='release')throw Error('Updates unavailable');
      await plugin.action({action,value});
    },
    // One polite announcement in More per release and explicit reminder period.
    announce(){
      const offer=available(current);
      if(!offer)return false;
      const id=offer.code+'-'+(current?.reminder??0);
      if(announced===id)return false;
      announced=id;
      try{
        const key='fuelscope-update-announced';
        if(localStorage.getItem(key)===id)return false;
        localStorage.setItem(key,id);
      }catch{/* Session-only when device storage is unavailable. */}
      return true;
    }
  };
}
export const updateFeed=createUpdateFeed();
