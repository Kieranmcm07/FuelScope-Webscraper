import {personalKeys} from './personalData.ts';
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export const keys={garage:personalKeys.garage,refuels:personalKeys.refuels,quizzes:personalKeys.quizzes,budget:personalKeys.budget,settings:'fuelscope-settings',favourites:'fuelscope-favourites',alerts:'fuelscope-alerts',search:'fuelscope-filters'} as const;
export const journalKey='fuelscope-personal-recovery-v1';
export const managed=[...Object.values(keys),personalKeys.vehicle,personalKeys.legacyRefuels];
export const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export const only=(v:unknown,names:string[]):v is Record<string,unknown>=>object(v)&&Object.keys(v).every(k=>names.includes(k));
// A write-ahead recovery record protects multi-key storage updates. Recovery runs
// before React mounts so a crash cannot leave a partly imported preference set.
function journal(store:Store):{state:'pending'|'complete';before:Record<string,string|null>}|null{
 let raw:string|null;try{raw=store.getItem(journalKey);}catch{return null;}if(!raw)return null;const j=JSON.parse(raw);
 if(!only(j,['state','before'])||!['pending','complete'].includes(String(j.state))||!object(j.before)||Object.keys(j.before).length!==managed.length||managed.some(k=>!Object.hasOwn(j.before as object,k))||Object.entries(j.before).some(([k,v])=>!managed.includes(k)||v!==null&&typeof v!=='string'))throw Error('Personal data recovery needs review. Export your browser data before proceeding.');
 return j as {state:'pending'|'complete';before:Record<string,string|null>};
}
export function restore(store:Store,before:Record<string,string|null>){for(const [k,v] of Object.entries(before)){if(v===null)store.removeItem(k);else store.setItem(k,v);}}
export function recoverPersonalImport(store:Store=localStorage){const j=journal(store);if(j?.state==='pending'){restore(store,j.before);store.setItem(journalKey,JSON.stringify({...j,state:'complete'}));return true;}return false;}
export function restorePreviousPersonalData(store:Store=localStorage){const j=journal(store);if(!j)throw Error('No previous local snapshot is available.');store.setItem(journalKey,JSON.stringify({...j,state:'pending'}));restore(store,j.before);store.removeItem(journalKey);}
