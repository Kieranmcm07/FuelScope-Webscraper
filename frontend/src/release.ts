export type Release={id:string;builtAt:string;revision:string};
declare const __FUELSCOPE_RELEASE__:Release;
export const release:Release=typeof __FUELSCOPE_RELEASE__==='undefined'?{id:'development',builtAt:'',revision:''}:__FUELSCOPE_RELEASE__;
export function validRelease(value:unknown):value is Release{
 if(!value||typeof value!=='object')return false;const r=value as Release;
 return typeof r.id==='string'&&r.id.length>0&&r.id.length<120&&typeof r.builtAt==='string'&&Number.isFinite(Date.parse(r.builtAt))&&typeof r.revision==='string';
}
/** Compare the generated manifest with the running bundle, not a stale static asset. */
export function claimReleaseUpdate(value:unknown,current:Release,storage:Pick<Storage,'getItem'|'setItem'>){
 if(!validRelease(value)||value.id===current.id||Date.parse(value.builtAt)<=Date.parse(current.builtAt))return false;
 try{if(storage.getItem('fuelscope-release')===value.id)return false;storage.setItem('fuelscope-release',value.id);return true;}catch{return false;}
}
