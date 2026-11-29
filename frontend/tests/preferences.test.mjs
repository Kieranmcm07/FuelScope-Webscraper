import assert from 'node:assert/strict';
import test from 'node:test';
import { readTheme, readArea, rememberArea, deviceArea, themes } from '../src/preferences.ts';

function storage() { const data = new Map(); return { getItem:k=>data.get(k)??null, setItem:(k,v)=>data.set(k,v), removeItem:k=>data.delete(k) }; }
test('new visitors are never assigned Manchester or a guessed location',()=>{assert.equal(readArea(storage()), null);});
test('manual searches survive reload and can be cleared',()=>{
  const store=storage(); const area={name:'Cardiff',latitude:51.48,longitude:-3.18,source:'search'};
  assert.equal(rememberArea(area,store),true);assert.deepEqual(readArea(store),area);
  rememberArea(null,store);assert.equal(readArea(store),null);
});
test('precise device locations are session-only',()=>{
  const store=storage();const area=deviceArea(51.48,-3.18,500);
  assert.equal(area.source,'device');assert.equal(area.accuracy,500);
  rememberArea(area,store);assert.equal(readArea(store),null);
  assert.equal(deviceArea(40,-75,1),null);
  assert.equal(deviceArea(NaN,-2,1),null);
});
test('malformed or out-of-range saved locations are ignored',()=>{
  const store=storage();store.setItem('fuelscope-area','{invalid');assert.equal(readArea(store),null);
  store.setItem('fuelscope-area',JSON.stringify({source:'search',name:'Wrong',latitude:99,longitude:-2}));assert.equal(readArea(store),null);
});
test('all six themes are recognised and corrupt preferences fall back safely',()=>{
  const store=storage();assert.equal(Object.keys(themes).length,6);
  for(const name of Object.keys(themes)){store.setItem('fuelscope-theme',name);assert.equal(readTheme(store),name);}
  store.setItem('fuelscope-theme','__proto__');assert.equal(readTheme(store),'emerald');
});
test('blocked browser storage does not break the app',()=>{
  const blocked={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');},removeItem(){throw Error('blocked');}};
  assert.equal(readArea(blocked),null);assert.equal(readTheme(blocked),'emerald');assert.equal(rememberArea(null,blocked),false);
});
