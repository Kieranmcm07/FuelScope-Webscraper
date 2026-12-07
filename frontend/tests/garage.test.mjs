import test from 'node:test';
import assert from 'node:assert/strict';
import {readGarage,saveGarage,readVehicle,personalKeys,validGarage} from '../src/personalData.ts';
import {vehicleEstimates} from '../src/vehicleEstimates.ts';
const old={nickname:'Daily car',makeModel:'My existing model',fuel:'E10',tank:50,mpg:40,refill:35};
test('garage migration is deterministic and preserves the legacy profile; selection and deletion survive reload',()=>{
 const previous=globalThis.localStorage,store=new Map([[personalKeys.vehicle,JSON.stringify(old)]]);
 globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 try{const g=readGarage();assert.equal(g.vehicles[0].makeModel,old.makeModel);assert.equal(g.selectedId,'legacy-vehicle');assert.deepEqual(readGarage(),g);
 const second={...old,id:'second',nickname:'Weekend car',fuel:'E5'};assert.ok(saveGarage({...g,vehicles:[...g.vehicles,second],selectedId:'second'}));assert.equal(readVehicle().nickname,'Weekend car');assert.equal(readGarage().vehicles[0].makeModel,old.makeModel);assert.equal(store.has(personalKeys.vehicle),false);
 assert.ok(saveGarage({version:2,vehicles:[],selectedId:null}));assert.equal(readVehicle(),null);assert.deepEqual(readGarage().vehicles,[]);
 }finally{globalThis.localStorage=previous;}
});
test('garage rejects duplicate identities, invalid selections and unreasonable vehicle values',()=>{
 const v={...old,id:'one'};for(const g of [{version:2,vehicles:[v,v],selectedId:'one'},{version:2,vehicles:[v],selectedId:'missing'},{version:2,vehicles:[{...v,odometer:-1}],selectedId:'one'},{version:2,vehicles:[{...v,year:1900.5}],selectedId:'one'}])assert.equal(validGarage(g),false);
});
test('range uses imperial gallons and supports zero remaining fuel and missing prices',()=>{
 const r=vehicleEstimates(50,4.54609,40,80,150);assert.equal(r.range,40);assert.equal(r.needed,9.09218);assert.ok(Math.abs(r.journeyCost-13.63827)<1e-9);
 assert.equal(vehicleEstimates(50,0,40,0,null).range,0);assert.equal(vehicleEstimates(50,0,40,0,null).fillCost,null);
 for(const args of [[0,0,40,0,150],[50,51,40,1,150],[50,10,0,1,150],[50,NaN,40,1,150],[50,10,40,-1,150]])assert.equal(vehicleEstimates(...args),null);
});
