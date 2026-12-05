export type Release={id:string;builtAt:string;revision:string};
declare const __FUELSCOPE_RELEASE__:Release;
export const release:Release=typeof __FUELSCOPE_RELEASE__==='undefined'?{id:'development',builtAt:'',revision:''}:__FUELSCOPE_RELEASE__;
export function validRelease(value:unknown):value is Release{
 if(!value||typeof value!=='object')return false;const r=value as Release;
 return typeof r.id==='string'&&r.id.length>0&&r.id.length<120&&typeof r.builtAt==='string'&&Number.isFinite(Date.parse(r.builtAt))&&typeof r.revision==='string';
}
