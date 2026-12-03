import test from 'node:test';
import assert from 'node:assert/strict';
import {IMPERIAL_GALLON_LITRES,smartSavings} from '../src/smartSavings.ts';
import {beginQuiz,putQuiz,quizSummary,ukDay,validVehicle,validRefuel,putRefuel,savingsSummary,refuelSaving,personalKeys,readVehicle,readRefuels,readQuizzes,writeLocal} from '../src/personalData.ts';
import {haptic} from '../src/haptics.ts';
import {readSettings,saveSettings} from '../src/settings.ts';

const input={mpg:40,litres:50,price:140,referencePrice:150,journey:'round-trip',distance:5,referenceDistance:1};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('UK imperial economy, gross saving, fuel cost and net use unrounded calculations',()=>{
  assert.equal(IMPERIAL_GALLON_LITRES,4.54609);
  const r=smartSavings(input);assert.equal(r.miles,8);assert.equal(r.actual,false);near(r.gross,5);near(r.travelLitres,.909218);near(r.travelCost,1.363827);near(r.net,3.636173);near(r.fillCost,70);
});
test('round-trip proxy differs from actual total mileage and detour needs an entered distance',()=>{
  assert.equal(smartSavings({...input,journey:'detour'}),null);
  const detour=smartSavings({...input,journey:'detour',extraMiles:3});assert.equal(detour.miles,3);assert.equal(detour.actual,true);
  near(detour.net,smartSavings({...input,extraMiles:3}).net);
  assert.equal(smartSavings({...input,extraMiles:0}).travelCost,0);
  assert.equal(smartSavings({...input,distance:0}).miles,0);
  assert.equal(smartSavings({...input,distance:null}),null);
  assert.ok(smartSavings({...input,distance:null,referenceDistance:null,extraMiles:2}));
});
test('break-even distance and refill quantity each produce zero net saving',()=>{
  const r=smartSavings(input);
  near(smartSavings({...input,extraMiles:r.breakEvenMiles}).net,0);
  near(smartSavings({...input,litres:r.breakEvenLitres}).net,0);
  for(const price of [150,160]){const r=smartSavings({...input,price});assert.equal(r.breakEvenMiles,null);assert.equal(r.breakEvenLitres,null);assert.ok(r.net<0);}
});
test('invalid and missing calculator inputs cannot produce plausible savings',()=>{
  for(const patch of [{mpg:0},{mpg:NaN},{mpg:Infinity},{mpg:201},{litres:0},{litres:201},{price:0},{referencePrice:-1},{journey:'unknown'},{extraMiles:-1},{extraMiles:Infinity},{extraMiles:1001},{distance:NaN},{referenceDistance:-1}])assert.equal(smartSavings({...input,...patch}),null,JSON.stringify(patch));
});
const refuel={id:'one',completed:'2026-12-03',fuel:'E10',stationId:'s1',station:'First station',alternativeId:'s2',alternative:'Alternative',litres:50,price:140,referencePrice:150,travelCost:1,collected:'2026-12-03T12:00:00Z',retailerUpdated:'2026-12-01T00:00:00Z',referenceUpdated:'2026-11-20T00:00:00Z'};
test('manual refuels are idempotent, same-day duplicate visits rejected, corrections and losses retained',()=>{
  assert.equal(validRefuel(refuel),true);const once=putRefuel([],refuel).records;
  assert.equal(putRefuel(once,refuel).records.length,1);
  assert.match(putRefuel(once,{...refuel,id:'two'}).error,/already recorded/);
  assert.equal(putRefuel(once,{...refuel,id:'two',completed:'2026-12-04'}).records.length,2);
  const corrected=putRefuel(once,{...refuel,travelCost:6}).records;near(refuelSaving(corrected[0]),-1);
  assert.equal(validRefuel({...refuel,alternativeId:'s1'}),false);
});
test('milestones and monthly totals count actual records and net estimated savings only',()=>{
  assert.deepEqual(savingsSummary([],'2026-12').achieved,[]);
  for(const amount of [0,9.99,10,25,50,100]){
    const r={...refuel,referencePrice:140+amount*2,travelCost:0};const summary=savingsSummary([r],'2026-12');near(summary.total,amount);near(summary.monthly,amount);assert.equal(summary.count,1);
    assert.ok(summary.achieved.includes('First Fill'));assert.equal(summary.achieved.includes('Smart Saver'),amount>=10);assert.equal(summary.achieved.includes('Fuel Hunter'),amount>=25);assert.equal(summary.achieved.includes('Tank Master'),amount>=50);assert.equal(summary.achieved.includes('Century Saver'),amount>=100);
    assert.equal(savingsSummary([r],'2026-11').monthly,0);
  }
});
const now=Date.parse('2026-12-03T12:03:00Z'),stats={mode:'live',last_success:'2026-12-03T12:00:00Z',fuels:{E10:{average:145.47,count:7000},E5:{average:155,count:6000}}};
test('daily quiz rejects unavailable, stale, future, demo and invalid data',()=>{
  assert.equal(beginQuiz(null,'E10',now),null);assert.equal(beginQuiz(stats,'B7_STANDARD',now),null);
  for(const patch of [{mode:'demo'},{last_success:null},{last_success:'invalid'},{last_success:'2026-12-03T12:10:00Z'},{last_success:'2026-12-03T10:00:00Z'},{fuels:{E10:{average:null,count:1}}},{fuels:{E10:{average:150,count:0}}}])assert.equal(beginQuiz({...stats,...patch},'E10',now),null);
});
test('quiz freezes answer, snapshot and first submitted guess across later snapshots and tabs',()=>{
  const q=beginQuiz(stats,'E10',now);assert.equal(q.answer,145.5);
  let records=putQuiz([],q);records=putQuiz(records,{...q,answer:180,snapshot:'2026-12-03T12:05:00Z'});
  assert.equal(records[0].answer,145.5);assert.equal(records[0].snapshot,stats.last_success);
  records=putQuiz(records,{...q,guess:145});records=putQuiz(records,{...q,guess:146});assert.equal(records[0].guess,145);assert.equal(quizSummary(records).average,.5);
  records=putQuiz(records,beginQuiz(stats,'E5',now));assert.equal(records.length,2);assert.equal(quizSummary(records).count,1);
  assert.equal(ukDay(Date.parse('2026-07-01T23:30:00Z')),'2026-07-02');
});
test('local profiles, refuels and frozen quizzes survive reload without persisting coordinates',()=>{
  const original=globalThis.localStorage,store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  try{
    const vehicle={nickname:'Daily driver',makeModel:'',fuel:'E10',tank:50,mpg:42,refill:40};assert.ok(validVehicle(vehicle));assert.equal(validVehicle({...vehicle,refill:51}),false);
    assert.ok(writeLocal(personalKeys.vehicle,vehicle));assert.deepEqual(readVehicle(),vehicle);
    writeLocal(personalKeys.refuels,[refuel]);assert.deepEqual(readRefuels(),[refuel]);
    const q=beginQuiz(stats,'E10',now);writeLocal(personalKeys.quizzes,[q]);assert.deepEqual(readQuizzes(),[q]);
    for(const value of store.values())assert.doesNotMatch(value,/latitude|longitude/);
    store.set(personalKeys.vehicle,'broken');assert.equal(readVehicle(),null);store.set(personalKeys.refuels,'[{}]');assert.deepEqual(readRefuels(),[]);
    globalThis.localStorage={getItem:()=>{throw Error('blocked');},setItem:()=>{throw Error('quota');}};assert.equal(readVehicle(),null);assert.equal(writeLocal(personalKeys.vehicle,vehicle),false);
  }finally{globalThis.localStorage=original;}
});

test('haptics are opt-in, persist without changing audio preferences and silently handle unsupported browsers',()=>{
  const storage=globalThis.localStorage,descriptor=Object.getOwnPropertyDescriptor(globalThis,'navigator');let value=null,calls=[];
  globalThis.localStorage={getItem:()=>value,setItem:(_,v)=>{value=v;}};
  Object.defineProperty(globalThis,'navigator',{value:{maxTouchPoints:1,vibrate:n=>calls.push(n),userActivation:{isActive:true}},configurable:true});
  try{
    assert.equal(readSettings().haptics,false);haptic();assert.deepEqual(calls,[]);
    saveSettings({...readSettings(),volume:.17,sound:false,haptics:true});haptic();haptic();assert.deepEqual(calls,[10]);assert.equal(readSettings().volume,.17);assert.equal(readSettings().sound,false);
    Object.defineProperty(globalThis,'navigator',{value:{},configurable:true});assert.doesNotThrow(haptic);
    saveSettings({...readSettings(),haptics:false});assert.equal(readSettings().haptics,false);
  }finally{globalThis.localStorage=storage;if(descriptor)Object.defineProperty(globalThis,'navigator',descriptor);else delete globalThis.navigator;}
});
