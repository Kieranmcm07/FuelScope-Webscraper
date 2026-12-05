import test from 'node:test';
import assert from 'node:assert/strict';
import {enableMotionDiagnostics,clearMotionDiagnostics,motionLog,motionSnapshot,subscribeMotion,observeAnimation,runMotionTest,describeControl} from '../src/motionDiagnostics.ts';
import {validRelease} from '../src/release.ts';
import {mileageComparisonKey,comparisonMileage,savingsOutcome} from '../src/smartSavings.ts';

test('diagnostics are opt-in, bounded, local and remove subscribers',()=>{
 enableMotionDiagnostics(false);clearMotionDiagnostics();motionLog('pointer','button','touch');assert.equal(motionSnapshot().entries.length,0);
 let updates=0;const unsubscribe=subscribeMotion(()=>updates++);
 enableMotionDiagnostics(true);for(let i=0;i<100;i++)motionLog('pointer','button','touch');
 assert.equal(motionSnapshot().entries.length,80);assert.equal(motionSnapshot().pointer,'touch');
 assert.equal(describeControl({tagName:'BUTTON',textContent:'Private input'}),'button');
 unsubscribe();const before=updates;clearMotionDiagnostics();assert.equal(updates,before);enableMotionDiagnostics(false);
});

test('diagnostics sample animation state and geometry, report finish/cancel and clean up frames',()=>{
 const old={requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame,getComputedStyle:globalThis.getComputedStyle};
 const frames=new Map(),events=new Map();let id=0;
 globalThis.requestAnimationFrame=fn=>{frames.set(++id,fn);return id;};globalThis.cancelAnimationFrame=id=>frames.delete(id);
 globalThis.getComputedStyle=()=>({transform:'matrix(1, 0, 0, 1, 20, 0)',scale:'1'});
 const animation={playState:'running',currentTime:100,addEventListener:(name,fn)=>events.set(name,fn),removeEventListener:name=>events.delete(name)};
 const element={isConnected:true,getBoundingClientRect:()=>({width:44,height:44})};
 try{
  enableMotionDiagnostics(true);clearMotionDiagnostics();const stop=observeAnimation(animation,element,'test');
  const frame=()=>{const [key,fn]=frames.entries().next().value;frames.delete(key);fn(animation.currentTime);};
  frame();animation.currentTime=200;frame();
  assert.equal(motionSnapshot().entries.filter(e=>e.kind==='frame').length,2);
  assert.match(motionSnapshot().entries.find(e=>e.kind==='frame').detail,/transform=matrix.*box=44.0x44.0/);
  events.get('finish')();events.get('cancel')();assert.equal(motionSnapshot().entries.at(-1).kind,'released');stop();assert.equal(frames.size,0);assert.equal(events.size,0);
  const cancelStop=observeAnimation(animation,element,'cancelled');events.get('cancel')();assert.equal(motionSnapshot().entries.at(-1).kind,'cancel');cancelStop();
 }finally{enableMotionDiagnostics(false);Object.assign(globalThis,old);}
});

test('standalone motion test honours reduced motion and unsupported browsers',()=>{
 let calls=0,cancels=0;const element={animate(frames,options){calls++;assert.equal(options.duration,800);assert.match(frames[1].transform,/20px/);return {cancel(){cancels++;}};}};
 enableMotionDiagnostics(false);runMotionTest(element,true)();assert.equal(calls,0);
 runMotionTest({},false)();const stop=runMotionTest(element,false);assert.equal(calls,1);stop();assert.equal(cancels,1);
});

test('release checks reject malformed metadata and missing build dates',()=>{
 assert.equal(validRelease({id:'local-20261205',builtAt:'2026-12-05T12:00:00Z',revision:'local'}),true);
 for(const value of [null,{},'<html>',{id:'x',builtAt:'invalid',revision:'local'},{id:2,builtAt:'2026-12-05',revision:'local'}])assert.equal(validRelease(value),false);
});

test('entered road mileage stays with its station pair, fuel, journey and origin distances',()=>{
 const args=['E10','round-trip','candidate','reference',3,1],key=mileageComparisonKey(...args),entry={key,value:'7'};
 assert.equal(comparisonMileage(entry,mileageComparisonKey(...args)),'7','unchanged comparison retains mileage during price polling');
 for(const [index,value] of [[0,'B7'],[1,'detour'],[2,'new-candidate'],[3,'new-reference'],[4,4],[5,2]]){
  const changed=[...args];changed[index]=value;assert.equal(comparisonMileage(entry,mileageComparisonKey(...changed)),'');
 }
 assert.match(savingsOutcome(.25),/Little financial benefit/);assert.match(savingsOutcome(-3),/cost more/);assert.match(savingsOutcome(3),/after travel costs/);assert.match(savingsOutcome(NaN),/Insufficient/);
});
