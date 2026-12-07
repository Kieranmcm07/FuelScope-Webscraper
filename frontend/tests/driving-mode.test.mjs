import test from 'node:test';
import assert from 'node:assert/strict';
import {drivingStations} from '../src/drivingMode.ts';
const stations=Array.from({length:8},(_,i)=>({id:String(i),fuel:'E10',price:150-i,distance:i}));
const data={stations,status:{mode:'live',last_success:'2026-12-07T10:00:00Z'}};
test('parked driving view reuses eligible results, sorts without mutating and never calls national results nearby',()=>{
 assert.deepEqual(drivingStations(data,'E10',true).map(s=>s.id),['7','6','5','4']);assert.equal(data.stations[0].id,'0');
 assert.deepEqual(drivingStations(data,'E5',true),[]);assert.deepEqual(drivingStations(data,'E10',false),[]);
 assert.deepEqual(drivingStations({...data,status:{mode:'demo',last_success:'x'}},'E10',true),[]);
 assert.deepEqual(drivingStations({...data,status:{mode:'live',last_success:null}},'E10',true),[]);
 assert.equal(drivingStations({...data,stations:[...stations,{id:'bad',fuel:'E10',price:NaN}]},'E10',true).length,4);
});
