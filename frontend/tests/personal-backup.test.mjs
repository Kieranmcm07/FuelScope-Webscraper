import test from 'node:test';
import assert from 'node:assert/strict';
import {createBackup,parseBackup,mergeBackup,importBackup,recoverPersonalImport,restorePreviousPersonalData,deletePersonalData,MAX_BACKUP_BYTES} from '../src/personalBackup.ts';
const store=()=>{const data=new Map();return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};};
const car={id:'v1',nickname:'Car',makeModel:'Test',fuel:'E10',tank:50,mpg:40,refill:40};
const purchase={id:'r1',manual:true,completed:'2026-12-01',fuel:'E10',stationId:'',station:'Local',alternativeId:'',alternative:'',litres:40,price:150,totalPence:6000,referencePrice:0,travelCost:0,collected:'',retailerUpdated:'',referenceUpdated:'',vehicleId:'v1',vehicleName:'Car'};
function populated(){const s=store();s.setItem('fuelscope-garage-v2',JSON.stringify({version:2,vehicles:[car],selectedId:'v1'}));s.setItem('fuelscope-refuels-v1',JSON.stringify([purchase]));return s;}
test('versioned export round-trips allowlisted data and excludes locations, tokens and unknown record properties',()=>{
 const s=populated();s.setItem('email-token','secret');s.setItem('fuelscope-area','{"latitude":55}');s.setItem('fuelscope-settings','{"appearance":"graphite","volume":0.17}');s.setItem('fuelscope-refuels-v1',JSON.stringify([{...purchase,privateToken:'secret'}]));
 const backup=createBackup(s),text=JSON.stringify(backup);assert.doesNotMatch(text,/secret|latitude|privateToken|email-token/);assert.equal(backup.data.settings.appearance,'dark');assert.equal(backup.data.settings.volume,.17);assert.deepEqual(parseBackup(text),backup);
 const target=store();importBackup(backup,'replace',target);assert.equal(createBackup(target).data.refuels.length,1);assert.equal(createBackup(target).data.garage.selectedId,'v1');
});
test('corrupted and unsupported imports reject before modifying existing data',()=>{
 const s=populated(),b=createBackup(s),before=[...s.data];
 for(const bad of ['not json',JSON.stringify({...b,version:2}),JSON.stringify({...b,data:{...b.data,secret:'x'}}),JSON.stringify({...b,data:{...b.data,refuels:[{...purchase,litres:-1}]}}),' '.repeat(MAX_BACKUP_BYTES+1)])assert.throws(()=>parseBackup(bad));
 assert.throws(()=>importBackup({...b,version:9},'replace',s));assert.deepEqual([...s.data],before);
});
test('merge keeps existing values and deduplicates record identities and completed visits',()=>{
 const a=createBackup(populated()),b=structuredClone(a);b.data.garage.vehicles[0].nickname='Changed';b.data.refuels[0].price=160;b.data.refuels.push({...purchase,id:'duplicate'});b.data.favourites=['s1'];
 const merged=mergeBackup(a,b);assert.equal(merged.data.refuels.length,1);assert.equal(merged.data.refuels[0].price,150);assert.equal(merged.data.garage.vehicles[0].nickname,'Car');assert.deepEqual(merged.data.favourites,['s1']);
});
test('failed storage write rolls back and an interrupted import recovers before app mounting',()=>{
 const s=populated(),incoming=createBackup(store()),before=new Map(s.data),write=s.setItem;let attempts=0;
 s.setItem=(k,v)=>{if(++attempts===3)throw Error('quota');write(k,v);};assert.throws(()=>importBackup(incoming,'replace',s),/restored/);
 for(const [k,v] of before)assert.equal(s.getItem(k),v);
 const j=JSON.parse(s.getItem('fuelscope-personal-recovery-v1'));s.setItem=write;s.setItem('fuelscope-personal-recovery-v1',JSON.stringify({...j,state:'pending'}));s.setItem('fuelscope-garage-v2','{}');
 assert.equal(recoverPersonalImport(s),true);assert.equal(s.getItem('fuelscope-garage-v2'),before.get('fuelscope-garage-v2'));assert.equal(recoverPersonalImport(s),false);
});
test('replace is recoverable and supported data deletion leaves unrelated email state alone',()=>{
 const s=populated();s.setItem('email-token','untouched');const incoming=createBackup(store());importBackup(incoming,'replace',s);assert.equal(createBackup(s).data.garage.vehicles.length,0);
 restorePreviousPersonalData(s);assert.equal(createBackup(s).data.garage.vehicles.length,1);deletePersonalData(s);assert.equal(createBackup(s).data.refuels.length,0);assert.equal(s.getItem('email-token'),'untouched');assert.equal(s.getItem('fuelscope-personal-recovery-v1'),null);
});
test('new imported local alerts start without fabricating a threshold-crossing notification',()=>{
 const s=store(),b=createBackup(s);b.data.alerts=[{id:'a',stationId:'s',stationName:'Station',fuel:'E10',threshold:150,below:false,lastNotifiedPrice:160}];importBackup(b,'merge',s);const rule=createBackup(s).data.alerts[0];assert.equal(rule.below,true);assert.equal(rule.lastNotifiedPrice,undefined);
});

test('debug to release import preserves v1 records and leaves the original installation intact',()=>{
 const original=populated(),release=store(),backup=createBackup(original);
 backup.data.budget=12345;
 backup.data.favourites=['station'];
 backup.data.alerts=[{id:'alert',stationId:'station',stationName:'Local',fuel:'E10',threshold:150,paused:true}];
 backup.data.settings.hapticPreset='stronger';
 importBackup(backup,'replace',original);
 const originalState=Array.from(original.data);
 const localFile=JSON.stringify(createBackup(original));
 importBackup(parseBackup(localFile),'replace',release);
 assert.deepEqual(createBackup(release).data,createBackup(original).data);
 assert.deepEqual(Array.from(original.data),originalState);
});
