import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {drivingStations,readDrivingPreferences,saveDrivingPreferences} from '../src/drivingMode.ts';
const s=(id,price,distance)=>({id,price,distance,fuel:'E10'});
const data={status:{mode:'live',last_success:'2026-12-09'},stations:[s('near',150,1),s('far',149,9),s('value',140,2),s('unknown',130,null),s('four',155,4),s('five',160,5)]};
test('driving sort precedes limit and keeps unknown distances behind known distances',()=>{
 assert.equal(drivingStations(data,'E10',true,'price')[0].id,'unknown');
 assert.equal(drivingStations(data,'E10',true,'distance')[0].id,'near');
 assert.equal(drivingStations(data,'E10',true,'best',40,40)[0].id,'value');
 assert.equal(drivingStations({...data,stations:[s('near',150,1),s('far',149,9)]},'E10',true,'best',40,40)[0].id,'near');
 assert.equal(drivingStations({...data,listing_limited:true},'E10',true,'best',40,40)[0].id,'unknown');
 assert.equal(drivingStations(data,'E10',true,'best',40)[0].id,'near');
 assert.equal(drivingStations(data,'E5',true).length,0);
});
test('Driving Mode preferences persist separately and validate radius',()=>{
 const old=globalThis.localStorage,store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 try{assert.deepEqual(readDrivingPreferences(),{sort:'best',radius:3});saveDrivingPreferences({sort:'distance',radius:10});assert.equal(readDrivingPreferences().radius,10);assert.equal(store.has('fuelscope-filters'),false);}finally{globalThis.localStorage=old;}
});
test('native select targets bypass touch animation and Settings no longer renders diagnostics',()=>{
 const touch=readFileSync(new URL('../src/touchFeedback.ts',import.meta.url),'utf8');assert.ok(touch.indexOf("['SELECT','OPTION']")<touch.indexOf('control=target;'));assert.doesNotMatch(touch,/addEventListener\(type,raw/);
 const settings=readFileSync(new URL('../src/components/SettingsPanel.tsx',import.meta.url),'utf8');assert.doesNotMatch(settings,/AudioDiagnostics|MotionDiagnostics/);assert.match(settings,/Preview sound/);
});

test('unusual reports remain in pump price order but never displace ordinary Best nearby options',()=>{
 const sample={...data,stations:[{...s('odd',46.9,.1),price_warning:true},s('regular',138,1)]};
 assert.equal(drivingStations(sample,'E10',true,'price')[0].id,'odd');
 assert.deepEqual(drivingStations(sample,'E10',true,'best',40,40).map(r=>r.id),['regular','odd']);
});
