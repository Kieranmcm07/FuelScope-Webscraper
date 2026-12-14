import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {retailerFor,retailers} from '../src/brands.ts';
import {cheapestEligible,fillEstimate,directionsUrl} from '../src/recommendations.ts';
import {readSettings,saveSettings,effectiveAppearance} from '../src/settings.ts';
import {mapStyleConfig} from '../src/mapStyles.ts';
import {resolveApiBase} from '../src/apiConfig.ts';
import {alertTransition} from '../src/notifications.ts';
import {api} from '../src/types.ts';

test('all 31 retailers have unique mappings, with safe handling of official brand variants',()=>{
  assert.equal(retailers.length,31);assert.equal(new Set(retailers.map(r=>r.id)).size,31);
  for(const r of retailers)assert.equal(retailerFor(r.name).id,r.id);
  assert.equal(retailerFor('MFG MORRISONS WISHAW').id,'morrisons');
  assert.equal(retailerFor('ASDA NEWMAINS SUPERSTORE').id,'asda');
  assert.equal(retailerFor('BP / Shell').id,'generic');
  assert.equal(retailerFor('MFG').id,'generic');
});
test('cheapest recommendation uses price, then distance and stable ID; never retailer or input order',()=>{
  const stations=[{id:'z',brand:'Asda',price:139.9,distance:1},{id:'b',brand:'BP',price:139.9,distance:.4},{id:'a',brand:'Shell',price:139.9,distance:.4},{id:'c',price:149.9,distance:.1}];
  for(const items of [stations,[...stations].reverse()]){const result=cheapestEligible(items);assert.equal(result.station.id,'a');assert.equal(result.tied.length,3);assert.ok(Math.abs(result.average-142.4)<.00001);}
  assert.equal(cheapestEligible([]),null);assert.equal(cheapestEligible([{price:0}]),null);
});
test('fill estimates use litres and pence, exclude travel and reject invalid amounts',()=>{
  const estimate=fillEstimate(140,145,50);assert.equal(estimate.cost,70);assert.equal(estimate.saving,2.5);
  for(const n of [0,-1,201,NaN,Infinity])assert.equal(fillEstimate(140,145,n),null);
});
test('directions use the universal driving URL with encoded coordinates and no key',()=>{
  const value=directionsUrl(55.77,-3.92),url=new URL(value);
  assert.equal(url.origin,'https://www.google.com');assert.equal(url.searchParams.get('api'),'1');assert.equal(url.searchParams.get('travelmode'),'driving');assert.equal(url.searchParams.get('destination'),'55.77,-3.92');assert.ok(value.includes('%2C'));assert.equal(url.searchParams.has('key'),false);
});
test('settings validate storage, preserve explicit legacy mode and keep sounds off by default',()=>{
  let raw=null;const store={getItem:k=>k==='fuelscope-settings'?raw:null,setItem:(_,v)=>{raw=v;}};
  assert.equal(readSettings(store).sound,false);assert.equal(readSettings(store).appearance,'system');
  saveSettings({...readSettings(store),appearance:'forest',volume:.4,sound:true,litres:35},store);assert.equal(readSettings(store).appearance,'forest');assert.equal(readSettings(store).litres,35);
  raw='{"appearance":"__proto__","volume":8,"litres":-2,"sound":"yes"}';const parsed=readSettings(store);assert.equal(parsed.appearance,'system');assert.equal(parsed.volume,1);assert.equal(parsed.litres,50);assert.equal(parsed.sound,false);
  assert.equal(effectiveAppearance('system',true),'dark');assert.equal(effectiveAppearance('amoled',false),'amoled');
  assert.equal(readSettings({getItem:k=>k==='fuelscope-color-mode'?'dark':null}).appearance,'dark');
});
test('OpenFreeMap styles need no key and standard raster remains an explicit fallback',()=>{
  assert.equal(mapStyleConfig('street').name,'OpenStreetMap streets');
  const dark=mapStyleConfig('dark');assert.equal(dark.url,'https://tiles.openfreemap.org/styles/dark');assert.equal(dark.vector,true);assert.ok(dark.attribution.includes('OpenMapTiles'));assert.ok(!dark.url.includes('key='));
  assert.equal(mapStyleConfig('amoled').url,dark.url);
  const css=readFileSync(new URL('../src/styles.css',import.meta.url),'utf8');assert.ok(!css.includes('filter:invert('));
});
test('marker CSS defeats Leaflet intrinsic SVG sizing without distorting proportions',()=>{
  const css=readFileSync(new URL('../src/styles.css',import.meta.url),'utf8');
  const rule=css.match(/\.leaflet-container \.leaflet-marker-pane \.pin-content img\s*\{([^}]+)\}/)?.[1];assert.ok(rule);
  for(const property of ['width:32px!important','height:32px!important','max-width:32px!important','max-height:32px!important','object-fit:contain'])assert.ok(rule.includes(property),property);
});
test('price alerts notify below threshold once and survive unchanged prices and restarts',()=>{
  let rule={id:'a:E10',stationId:'a',stationName:'A',fuel:'E10',threshold:140};
  assert.equal(alertTransition(rule,140).notify,false);
  let update=alertTransition(rule,139.9);assert.equal(update.notify,true);rule=JSON.parse(JSON.stringify(update.rule));
  assert.equal(alertTransition(rule,139.9).notify,false);assert.equal(alertTransition(rule,139.8).notify,true);
  assert.equal(alertTransition({...rule,paused:true},120).notify,false);
  assert.equal(alertTransition(rule,NaN).notify,false);assert.equal(alertTransition(rule,0).notify,false);
});
test('public API configuration preserves local proxy and rejects insecure or credentialed URLs',()=>{
  assert.equal(resolveApiBase(),'/api');assert.equal(resolveApiBase('https://api.example.com/'),'https://api.example.com/api');assert.equal(resolveApiBase('https://api.example.com/api'),'https://api.example.com/api');assert.equal(resolveApiBase('http://127.0.0.1:8000'),'http://127.0.0.1:8000/api');
  for(const value of ['http://example.com','https://user:secret@example.com','https://example.com?key=secret','//example.com'])assert.throws(()=>resolveApiBase(value));
});
test('API reads are uncached and credential-free and reject an HTML deployment fallback',async()=>{
  const original=globalThis.fetch;
  try {
    globalThis.fetch=async(url,options)=>{assert.equal(url,'/api/status');assert.equal(options.cache,'no-store');assert.equal(options.credentials,'omit');return new Response('<html>not API</html>',{headers:{'Content-Type':'text/html'}});};
    await assert.rejects(()=>api('/status'),/unexpected response/);
    globalThis.fetch=async()=>new Response('{"mode":"live"}',{headers:{'Content-Type':'application/json'}});
    assert.deepEqual(await api('/status'),{mode:'live'});
  }finally{globalThis.fetch=original;}
});
test('PWA worker never intercepts price APIs or map tiles; offline navigation shows explanation only',async()=>{
  const handlers={};const context={self:{location:{origin:'https://fuel.example'},addEventListener:(type,fn)=>{handlers[type]=fn;}},URL,fetch:async()=>{throw Error('offline');},caches:{match:async path=>path}};
  vm.runInNewContext(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),context);
  for(const [url,mode] of [['https://fuel.example/api/stations','cors'],['https://fuel.example/api/status','navigate'],['https://tile.openstreetmap.org/1/0/0.png','no-cors']])handlers.fetch({request:{url,mode},respondWith(){assert.fail('Must remain network-only');}});
  let response;handlers.fetch({request:{url:'https://fuel.example/',mode:'navigate'},respondWith(p){response=p;}});assert.equal(await response,'/assets/offline.html');
  for(const status of [200,404,503]){
    context.fetch=async()=>({status});
    handlers.fetch({request:{url:'https://fuel.example/',mode:'navigate',method:'GET'},respondWith(p){response=p;}});
    if(status===503)assert.equal(await response,'/assets/offline.html');
    else assert.equal((await response).status,status);
  }
});
