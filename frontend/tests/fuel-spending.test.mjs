import test from 'node:test';
import assert from 'node:assert/strict';
import {purchaseValues,paidPence,periodRange,recordedEconomy,spendingSummary,budgetStatus,validDay} from '../src/fuelSpending.ts';
import {validRefuel,putRefuel,savingsSummary,personalKeys,readRefuels,writeLocal} from '../src/personalData.ts';
const r={id:'r1',manual:true,completed:'2026-12-01',fuel:'E10',stationId:'',station:'Local station',alternativeId:'',alternative:'',litres:40,price:150,totalPence:6000,referencePrice:0,travelCost:0,collected:'',retailerUpdated:'',referenceUpdated:'',vehicleId:'v1',vehicleName:'Car',fullTank:true,odometer:1000};
test('receipt calculations fill exactly one missing value and reject contradictory/invalid amounts',()=>{
 assert.deepEqual(purchaseValues('40','150',''),{litres:40,price:150,totalPence:6000});
 assert.deepEqual(purchaseValues('','150','60'),{litres:40,price:150,totalPence:6000});
 assert.deepEqual(purchaseValues('40','','60'),{litres:40,price:150,totalPence:6000});
 for(const args of [['','','60'],['-1','150',''],['40','NaN',''],['40','150','70'],['0','150',''],['201','150','']])assert.equal(purchaseValues(...args),null);
 assert.equal(purchaseValues('30.01','149.9','44.98').totalPence,4498);assert.equal(paidPence({...r,totalPence:undefined,litres:30.01,price:149.9}),4498);
});
test('manual purchases remain savings-free, editable and duplicate protected per vehicle',()=>{
 assert.ok(validRefuel(r));assert.equal(validRefuel({...r,odometer:-1}),false);assert.equal(validRefuel({...r,totalPence:60.5}),false);
 assert.equal(putRefuel([r],{...r,id:'dup'}).records.length,1);assert.match(putRefuel([r],{...r,id:'dup'}).error,/already/);
 assert.equal(putRefuel([r],{...r,id:'other',vehicleId:'v2'}).records.length,2);
 assert.equal(savingsSummary([r],'2026-12').total,0);assert.deepEqual(savingsSummary([r],'2026-12').achieved,['First Fill']);
});
test('spending uses penny totals and volume weighting, preserves losses, and filters vehicle and calendar range',()=>{
 const rows=[r,{...r,id:'2',completed:'2026-12-02',litres:10,price:160,totalPence:1600},{...r,id:'3',vehicleId:'v2',completed:'2026-11-30'}];
 const s=spendingSummary(rows,'2026-12-01','2026-12-31','v1');assert.equal(s.pence,7600);assert.equal(s.litres,50);assert.equal(s.weightedPrice,152);assert.equal(s.averageCost,38);assert.equal(s.compared,0);
 assert.deepEqual(periodRange('previous','2027-01-05'),['2026-12-01','2026-12-31']);assert.deepEqual(periodRange('week','2026-12-07'),['2026-12-07','2026-12-07']);assert.equal(validDay('2026-02-30'),false);
});
test('full-to-full MPG includes partial fills and excludes starting fill',()=>{
 const rows=[r,{...r,id:'2',completed:'2026-12-05',litres:10,fullTank:false,odometer:undefined},{...r,id:'3',completed:'2026-12-10',litres:20,odometer:1300}];
 const points=recordedEconomy(rows);assert.equal(points.length,1);assert.equal(points[0].litres,30);assert.equal(points[0].miles,300);assert.ok(Math.abs(points[0].mpg-45.4609)<1e-8);
 assert.deepEqual(recordedEconomy([r]),[]);assert.deepEqual(recordedEconomy(rows.map(x=>({...x,vehicleId:undefined}))),[]);
 for(const patch of [{odometer:900},{odometer:undefined},{completed:'2026-12-01'},{fuel:'E5'},{odometer:100000}])assert.deepEqual(recordedEconomy([r,{...rows[2],...patch}]),[]);
 assert.deepEqual(recordedEconomy([r,{...rows[1],odometer:900},rows[2]]),[]);
});
test('budget signals overspending and refuses projections from sparse records',()=>{
 assert.equal(budgetStatus([r],'2026-12-01',5000).remaining,-1000);assert.equal(budgetStatus([r],'2026-12-01',5000).projection,null);
 const rows=[r,{...r,id:'2',completed:'2026-12-07'},{...r,id:'3',completed:'2026-12-14'}];assert.equal(budgetStatus(rows,'2026-12-14',20000).projection,Math.round(18000/14*31));
});

test('versioned refuel migration preserves old records without letting old clients overwrite new purchases',()=>{
 const previous=globalThis.localStorage,store=new Map([[personalKeys.legacyRefuels,JSON.stringify([r])]]);
 globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 try{assert.deepEqual(readRefuels(),[r]);const next=[r,{...r,id:'second',completed:'2026-12-02'}];writeLocal(personalKeys.refuels,next);store.set(personalKeys.legacyRefuels,'[]');assert.deepEqual(readRefuels(),next);writeLocal(personalKeys.refuels,[]);assert.deepEqual(readRefuels(),[]);}
 finally{globalThis.localStorage=previous;}
});
