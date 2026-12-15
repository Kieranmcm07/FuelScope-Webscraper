import test from 'node:test';
import assert from 'node:assert/strict';
import {attachAndroid} from '../src/platform.ts';
import {readPosition,locationReport,suitableFix} from '../src/locationReading.ts';
import {usableDeviceFix,changedDeviceFix} from '../src/deviceFix.ts';
import {createRefreshClock,sessionSnapshots,reuseRecords} from '../src/refresh.ts';
import {saveLocalBackup,lastBackup} from '../src/saveLocalBackup.ts';

const fix=(accuracy,age=0)=>({timestamp:Date.now()-age,coords:{accuracy,latitude:55.86,longitude:-4.25}});
const coarse={location:'denied',coarseLocation:'granted'};
const fine={...coarse,location:'granted'};
const active=()=>true;
function bridge(t,permission,position){
  const original=globalThis.document;
  globalThis.document={hidden:false};
  attachAndroid({locationPermissions:async()=>permission,position});
  t.after(()=>{attachAndroid(undefined);globalThis.document=original;});
}

test('approximate access stays balanced, never loops and exposes only diagnostic fields',async t=>{
  let calls=0;
  bridge(t,coarse,async options=>{
    calls++;
    assert.equal(options.enableHighAccuracy,false);
    assert.equal(options.maximumAge,0);
    return fix(800);
  });
  assert.equal((await readPosition(active)).coords.accuracy,800);
  assert.equal(calls,1);
  assert.equal(locationReport().access,'Approximate');
  assert.deepEqual(Object.keys(locationReport()).sort(),['access','elapsedMs','metres','result']);
});

test('permission prompt followed by coarse-only grant does not trigger an upgrade prompt',async t=>{
  let calls=0;
  const access={location:'prompt',coarseLocation:'prompt'};
  bridge(t,access,async()=>{
    calls++;Object.assign(access,coarse);return fix(2400);
  });
  await assert.rejects(readPosition(active),/imprecise/);
  assert.equal(locationReport().access,'Approximate');
  assert.equal(calls,1);
});

test('fine grant requests high accuracy, refines weak results once and keeps the better usable fix',async t=>{
  const values=[fix(630),fix(18),fix(580),fix(850),fix(12,45000),fix(30)];
  bridge(t,fine,async o=>{assert.ok(o.enableHighAccuracy);return values.shift();});
  for(const metres of [18,580,30])assert.equal((await readPosition(active)).coords.accuracy,metres);
  assert.equal(values.length,0);
  assert.equal(locationReport().access,'Precise');
});
test('age, uncertainty and changed precision affect cache eligibility',()=>{
  for(const invalid of [fix(-2),fix(0),fix(Infinity),fix(3,31000),fix(3,-5000),{...fix(5),timestamp:undefined}])
    assert.equal(suitableFix(invalid),false);
  assert.equal(usableDeviceFix({area:{accuracy:-5},time:Date.now()}),false);
  assert.equal(changedDeviceFix({...fix(400).coords,source:'device'},fix(10).coords),true);
});
test('denial, disabled services, timeout and superseded reads are distinct',async t=>{
  let calls=0,current=true;
  const access={location:'denied',coarseLocation:'denied'};
  bridge(t,access,async ()=>{
    calls++;
    if(calls===1)throw {code:'OS-PLUG-GLOC-0009'};
    if(calls===2)throw {code:'OS-PLUG-GLOC-0010'};
    current=false;return fix(400);
  });
  await assert.rejects(readPosition(active),/permission declined/);
  assert.equal(calls,0);
  Object.assign(access,fine);
  await assert.rejects(readPosition(active),/services are off/);
  await assert.rejects(readPosition(active),/timed out/);
  assert.equal(await readPosition(()=>current),undefined);
  assert.equal(calls,3);
});
test('browser retains a useful first reading after a failed refinement',async t=>{
  const original=globalThis.document;
  globalThis.document={hidden:false};
  const calls=[];
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
    getCurrentPosition(ok,fail,opts){calls.push(opts.enableHighAccuracy);if(opts.enableHighAccuracy)fail({code:3});else ok(fix(420));}
  }});
  t.after(()=>{globalThis.document=original;delete navigator.geolocation;});
  assert.equal((await readPosition(active)).coords.accuracy,420);
  assert.deepEqual(calls,[false,true]);
});
test('pause, lock and offline unschedule work and reconnect resumes exactly once',()=>{
  const doc=new EventTarget(),win=new EventTarget();
  let now=0,online=true,running=0,requests=0;
  const clock=createRefreshClock({window:win,document:doc,online:()=>online,now:()=>now,
    setInterval(){running++;return 1;},clearInterval(){running--;}});
  const off=clock(()=>requests++);
  assert.equal(running,1);
  clock.setForeground(false);assert.equal(running,0);
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
  clock.setForeground(true);assert.equal(running,0);
  online=false;doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(requests,0);
  now=60000;online=true;win.dispatchEvent(new Event('online'));clock.setForeground(true);
  assert.equal(requests,1);assert.equal(running,1);
  online=false;win.dispatchEvent(new Event('offline'));assert.equal(running,0);
  off();online=true;win.dispatchEvent(new Event('online'));assert.equal(running,0);
});
test('offline fuel switches keep only the last successful exact search per fuel',()=>{
  const cache=sessionSnapshots();
  const rows=Array.from({length:500},(_,id)=>({id:String(id),price:145.9}));
  assert.equal(reuseRecords(rows,structuredClone(rows)),rows);
  cache.remember('E10','one',rows);
  cache.remember('E5','two',[]);
  assert.equal(cache.lookup('E10','one').result,rows);
  assert.equal(cache.lookup('E5','one'),null);
  cache.remember('E10','other',[]);
  assert.equal(cache.lookup('E10','one'),null);
});
test('only a confirmed Android file save records a local backup time',async t=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),data=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
  t.after(()=>{attachAndroid(undefined);if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage;});
  let saved=false;
  attachAndroid({save:async()=>({saved})});
  await saveLocalBackup();assert.match(lastBackup(),/No confirmed/);
  saved=true;await saveLocalBackup();assert.match(lastBackup(),/Last Android backup/);
  assert.equal(data.size,1);
});
