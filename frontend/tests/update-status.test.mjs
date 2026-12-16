import test from 'node:test';
import assert from 'node:assert/strict';
import {available,createUpdateFeed} from '../src/updateStatus.ts';
import {saveLocalBackup} from '../src/saveLocalBackup.ts';
import {attachAndroid} from '../src/platform.ts';
import {parseBackup} from '../src/personalBackup.ts';

const installed={enabled:true,channel:'release',code:4,name:'1.2.1'};
const offer={code:5,version:'1.2.2'};
const update={...installed,offer};
const flush=()=>new Promise(resolve=>setImmediate(resolve));

test('installed production 1.2.2 can show 1.3.0 once, debug stays isolated',()=>{
  const candidate={...update,name:'1.2.2',code:5,offer:{version:'1.3.0',code:6}};
  assert.equal(available(candidate)?.version,'1.3.0');
  assert.equal(available({...candidate,channel:'debug'}),undefined);
  assert.equal(available({...candidate,code:6}),undefined);
});

test('only a higher, enabled release can create badges',()=>{
  assert.equal(available(update),offer);
  for(const state of [undefined,installed,{...update,enabled:false},{...update,channel:'debug'},
    {...update,code:5},{...update,code:6}])assert.equal(available(state),undefined);
});

test('one event subscription handles late snapshots, progress, deferral and cleanup',async()=>{
  const feed=createUpdateFeed(),commands=[];
  let emit,removed=false,finish;
  const close=feed.connect({
    async addListener(name,fn){assert.equal(name,'status');emit=fn;return {async remove(){removed=true;}};},
    status:()=>new Promise(resolve=>{finish=resolve;}),
    action:async({action})=>commands.push(action)
  });
  await flush();
  emit(update);finish(installed);await flush();
  assert.equal(feed.offer(),offer);
  assert.equal(feed.announce(),true);
  emit({...update,percent:20});assert.equal(feed.announce(),false);
  await feed.send('later');emit(installed);assert.equal(feed.offer(),undefined);
  emit({...update,reminder:86400000});assert.equal(feed.announce(),true);
  assert.equal(feed.announce(),false);
  assert.deepEqual(commands,['later']);
  close();await flush();assert.equal(removed,true);
  emit(installed);assert.equal(feed.offer(),offer);
  await assert.rejects(feed.send('download'));
});

test('an announced release stays quiet when reopened and debug cannot send update actions',async()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const values=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}});
  try{
    for(const initial of [true,false]){
      const feed=createUpdateFeed();
      let emit;
      const stop=feed.connect({async addListener(_,fn){emit=fn;return {async remove(){}};},status:async()=>update});
      await flush();assert.equal(feed.announce(),initial);
      emit({...update,channel:'debug'});await assert.rejects(feed.send('check'),/unavailable/);
      stop();
    }
  }finally{if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage;}
});

test('the update backup shortcut saves through the Android picker and handles cancellation',async()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>k==='fuelscope-favourites'?'["s1"]':null}});
  try{
    let exported;
    attachAndroid({save:async data=>{exported=data;return {saved:true};}});
    assert.match(await saveLocalBackup(),/Backup saved/);
    assert.equal(exported.kind,'json');
    assert.deepEqual(parseBackup(exported.content).data.favourites,['s1']);
    attachAndroid({save:async()=>({saved:false})});
    assert.match(await saveLocalBackup(),/cancelled/);
  }finally{attachAndroid(undefined);if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage;}
});
