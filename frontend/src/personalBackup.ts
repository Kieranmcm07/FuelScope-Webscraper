import {personalKeys,validGarage,validVehicle,validRefuel,validQuiz,putRefuel,type Garage,type Refuel,type Quiz} from './personalData.ts';
import {readSettings,pulseLengths,appearanceOptions,type UserSettings} from './settings.ts';
import type {PriceAlert} from './notifications';
import type {Filters} from './searchState';

type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export type PersonalBackup={format:'FuelScope personal backup';version:1;exportedAt:string;data:{garage:Garage;refuels:Refuel[];quizzes:Quiz[];budget:number;settings:UserSettings;favourites:string[];alerts:PriceAlert[];search:Filters}};
export const MAX_BACKUP_BYTES=4*1024*1024;
const keys={garage:personalKeys.garage,refuels:personalKeys.refuels,quizzes:personalKeys.quizzes,budget:personalKeys.budget,settings:'fuelscope-settings',favourites:'fuelscope-favourites',alerts:'fuelscope-alerts',search:'fuelscope-filters'} as const;
const journalKey='fuelscope-personal-recovery-v1';
const managed=[...Object.values(keys),personalKeys.vehicle,personalKeys.legacyRefuels];
const fuel=(v:unknown)=>['E10','E5','B7_STANDARD'].includes(String(v));
const text=(v:unknown,max=200):v is string=>typeof v==='string'&&v.length>0&&v.length<=max;
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const only=(v:unknown,names:string[]):v is Record<string,unknown>=>object(v)&&Object.keys(v).every(k=>names.includes(k));
const vehicleFields=['id','nickname','makeModel','fuel','tank','mpg','refill','manufacturer','model','year','odometer','colour'];
const refuelFields=['id','completed','fuel','stationId','station','alternativeId','alternative','litres','price','referencePrice','travelCost','collected','retailerUpdated','referenceUpdated','manual','vehicleId','vehicleName','totalPence','odometer','fullTank','notes'];
const quizFields=['day','fuel','answer','snapshot','started','guess'];
const alertFields=['id','stationId','stationName','fuel','threshold','paused','below','lastNotifiedPrice'];
const settingFields=['appearance','mapStyle','sound','interactionSounds','notificationSounds','startupSound','haptics','hapticPreset','hapticInteractions','hapticConfirmations','animations','volume','litres'];
const pick=(v:object,names:string[])=>Object.fromEntries(Object.entries(v).filter(([k])=>names.includes(k)));
const unique=(rows:{id:string}[])=>new Set(rows.map(r=>r.id)).size===rows.length;
function validSettings(v:unknown):v is UserSettings{
 if(!only(v,settingFields))return false;const s=v as UserSettings;
 // Older v1 backups omit the three optional feedback settings.
 if('hapticPreset' in v&&(typeof v.hapticPreset!=='string'||!Object.hasOwn(pulseLengths,v.hapticPreset)))return false;
 if(['hapticInteractions','hapticConfirmations'].some(k=>k in v&&typeof v[k]!=='boolean'))return false;
 return Object.hasOwn(appearanceOptions,s.appearance)&&['auto','light','dark','amoled','street'].includes(s.mapStyle)&&['sound','interactionSounds','notificationSounds','startupSound','haptics','animations'].every(k=>typeof (s as unknown as Record<string,unknown>)[k]==='boolean')&&Number.isFinite(s.volume)&&s.volume>=0&&s.volume<=1&&Number.isFinite(s.litres)&&s.litres>=1&&s.litres<=200;
}
function validAlerts(v:unknown):v is PriceAlert[]{return Array.isArray(v)&&v.length<=30&&v.every(a=>only(a,alertFields)&&text(a.id)&&text(a.stationId)&&text(a.stationName)&&fuel(a.fuel)&&typeof a.threshold==='number'&&Number.isFinite(a.threshold)&&a.threshold>0&&a.threshold<1000&&['paused','below'].every(k=>a[k]===undefined||typeof a[k]==='boolean')&&(a.lastNotifiedPrice===undefined||typeof a.lastNotifiedPrice==='number'&&Number.isFinite(a.lastNotifiedPrice)&&a.lastNotifiedPrice>0))&&unique(v);}
function validSearch(v:unknown):v is Filters{return only(v,['fuel','radius','sort'])&&fuel(v.fuel)&&[1,3,5,10,25,50].includes(v.radius as number)&&['price','distance'].includes(String(v.sort));}
function validData(d:unknown):d is PersonalBackup['data']{
 if(!only(d,Object.keys(keys))||Object.keys(d).length!==Object.keys(keys).length)return false;
 return validGarage(d.garage)&&only(d.garage,['version','vehicles','selectedId'])&&d.garage.vehicles.every(v=>only(v,vehicleFields))&&
 Array.isArray(d.refuels)&&d.refuels.length<=2000&&d.refuels.every(v=>validRefuel(v)&&only(v,refuelFields))&&unique(d.refuels)&&
 Array.isArray(d.quizzes)&&d.quizzes.length<=10000&&d.quizzes.every(v=>validQuiz(v)&&only(v,quizFields))&&new Set(d.quizzes.map(q=>q.day+q.fuel)).size===d.quizzes.length&&
 Number.isInteger(d.budget)&&Number(d.budget)>=0&&Number(d.budget)<=10000000&&validSettings(d.settings)&&
 Array.isArray(d.favourites)&&d.favourites.length<=100&&d.favourites.every(v=>text(v))&&new Set(d.favourites).size===d.favourites.length&&validAlerts(d.alerts)&&validSearch(d.search);
}
export function parseBackup(input:string):PersonalBackup{
 if(new TextEncoder().encode(input).byteLength>MAX_BACKUP_BYTES)throw Error('Backup is too large (maximum 4 MB).');
 let b:unknown;try{b=JSON.parse(input);}catch{throw Error('This is not valid JSON. Your current data has not changed.');}
 if(!only(b,['format','version','exportedAt','data'])||b.format!=='FuelScope personal backup'||b.version!==1||typeof b.exportedAt!=='string'||!Number.isFinite(Date.parse(b.exportedAt))||!validData(b.data))throw Error('Unsupported or invalid FuelScope backup. No data was imported.');
 return b as PersonalBackup;
}
function read(store:Store,key:string,fallback:unknown){const raw=store.getItem(key);return raw===null?fallback:JSON.parse(raw);}
export function createBackup(store:Store=localStorage):PersonalBackup{
 let garage=read(store,keys.garage,null);
 if(garage===null){const legacy=read(store,personalKeys.vehicle,null);if(legacy!==null&&!validVehicle(legacy))throw Error('The existing vehicle profile is invalid. Keep a copy before changing it.');garage={version:2,vehicles:legacy?[{...pick(legacy,vehicleFields),id:'legacy-vehicle'}]:[],selectedId:legacy?'legacy-vehicle':null};}
 if(!validGarage(garage))throw Error('The existing garage is invalid. It has not been changed.');
 const raw=store.getItem('fuelscope-settings');if(raw!==null&&!object(JSON.parse(raw)))throw Error('The existing settings are invalid.');
 const cleanRows=(key:string,fields:string[])=>{const rows=read(store,key,[]);if(!Array.isArray(rows)||rows.some(v=>!object(v)))throw Error('Existing personal records are invalid. They have not been changed.');return rows.map(r=>pick(r,fields));};
 const backup={format:'FuelScope personal backup',version:1,exportedAt:new Date().toISOString(),data:{garage:{version:2,vehicles:garage.vehicles.map(v=>pick(v,vehicleFields)),selectedId:garage.selectedId},refuels:cleanRows(store.getItem(keys.refuels)===null?personalKeys.legacyRefuels:keys.refuels,refuelFields),quizzes:cleanRows(keys.quizzes,quizFields),budget:read(store,keys.budget,0),settings:readSettings(store),favourites:read(store,keys.favourites,[]),alerts:cleanRows(keys.alerts,alertFields),search:read(store,keys.search,{fuel:'E10',radius:5,sort:'price'})}};
 return parseBackup(JSON.stringify(backup));
}
export function mergeBackup(current:PersonalBackup,incoming:PersonalBackup):PersonalBackup{
 const a=current.data,b=incoming.data,vehicles=[...a.garage.vehicles,...b.garage.vehicles.filter(v=>!a.garage.vehicles.some(x=>x.id===v.id))];
 let refuels=[...a.refuels];for(const r of b.refuels){if(refuels.some(x=>x.id===r.id))continue;const result=putRefuel(refuels,r);if(result.error&&!result.error.includes('already recorded'))throw Error(result.error);refuels=result.records;}
 const data={...a,garage:{version:2 as const,vehicles,selectedId:a.garage.selectedId??b.garage.selectedId},refuels,
 quizzes:[...a.quizzes,...b.quizzes.filter(q=>!a.quizzes.some(x=>x.day===q.day&&x.fuel===q.fuel))],favourites:[...new Set([...a.favourites,...b.favourites])],
 alerts:[...a.alerts,...b.alerts.filter(r=>!a.alerts.some(x=>x.id===r.id||x.stationId===r.stationId&&x.fuel===r.fuel&&x.threshold===r.threshold)).map(r=>({...r,below:true,lastNotifiedPrice:undefined}))]};
 return parseBackup(JSON.stringify({...current,exportedAt:new Date().toISOString(),data}));
}
// A write-ahead recovery record protects multi-key storage updates. Recovery runs
// before React mounts so a crash cannot leave a partly imported preference set.
function journal(store:Store):{state:'pending'|'complete';before:Record<string,string|null>}|null{
 let raw:string|null;try{raw=store.getItem(journalKey);}catch{return null;}if(!raw)return null;const j=JSON.parse(raw);
 if(!only(j,['state','before'])||!['pending','complete'].includes(String(j.state))||!object(j.before)||Object.keys(j.before).length!==managed.length||managed.some(k=>!Object.hasOwn(j.before as object,k))||Object.entries(j.before).some(([k,v])=>!managed.includes(k)||v!==null&&typeof v!=='string'))throw Error('Personal data recovery needs review. Export your browser data before proceeding.');
 return j as {state:'pending'|'complete';before:Record<string,string|null>};
}
function restore(store:Store,before:Record<string,string|null>){for(const [k,v] of Object.entries(before)){if(v===null)store.removeItem(k);else store.setItem(k,v);}}
export function recoverPersonalImport(store:Store=localStorage){const j=journal(store);if(j?.state==='pending'){restore(store,j.before);store.setItem(journalKey,JSON.stringify({...j,state:'complete'}));return true;}return false;}
export function restorePreviousPersonalData(store:Store=localStorage){const j=journal(store);if(!j)throw Error('No previous local snapshot is available.');store.setItem(journalKey,JSON.stringify({...j,state:'pending'}));restore(store,j.before);store.removeItem(journalKey);}
function transaction(store:Store,write:()=>void){recoverPersonalImport(store);const before=Object.fromEntries(managed.map(k=>[k,store.getItem(k)]));store.setItem(journalKey,JSON.stringify({state:'pending',before}));
 try{write();store.setItem(journalKey,JSON.stringify({state:'complete',before}));}catch{try{restore(store,before);store.setItem(journalKey,JSON.stringify({state:'complete',before}));}catch{throw Error('Storage failed. Reload FuelScope to recover the saved pre-import snapshot.');}throw Error('Could not save the changes. Previous personal data was restored. Free browser storage and retry.');}}
export function importBackup(input:PersonalBackup,mode:'merge'|'replace',store:Store=localStorage){
 recoverPersonalImport(store);
 const incoming=parseBackup(JSON.stringify(input)),current=createBackup(store);
 const next=mode==='merge'?mergeBackup(current,incoming):{...incoming,data:{...incoming.data,alerts:incoming.data.alerts.map(r=>({...r,below:true,lastNotifiedPrice:undefined}))}};
 transaction(store,()=>{for(const [name,key] of Object.entries(keys))store.setItem(key,JSON.stringify(next.data[name as keyof typeof keys]));store.removeItem(personalKeys.vehicle);store.removeItem(personalKeys.legacyRefuels);});
 return next;
}
export function deletePersonalData(store:Store=localStorage){transaction(store,()=>{for(const key of managed)store.removeItem(key);});store.removeItem(journalKey);}
