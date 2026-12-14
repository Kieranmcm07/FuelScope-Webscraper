import {test} from 'node:test';
import assert from 'node:assert/strict';
import {geometry,candidates,MAX_POINTS} from '../src/routeGeometry.ts';
import {importGPX,parseGPX,readGPXDocument,MAX_BYTES} from '../src/gpx.ts';
import {possibleStop,routeSavings,latestOnly} from '../src/routeOptions.ts';
import {configuredRoute,routedExtraMiles} from '../src/routingProvider.ts';
import {estimateTrip,mapsJourney} from '../src/journey.ts';

const point=(latitude,longitude=-4.25)=>({latitude,longitude});
const track=geometry([point(55.86),point(55.87),point(55.88)]);
const site={...point(55.865),id:'a',price:150};
const stop={...point(55.875),id:'b',price:140};
const [first,second]=candidates(track,[site,stop],1);

// Node has no browser XML parser. Use DOM-shaped fixtures for the validation
// step. The headless browser flow exercises actual XML parsing.
function node(localName,children=[],attrs={}){
  return {localName,children,hasAttribute:key=>key in attrs,getAttribute:key=>attrs[key]??null};
}
const doc=(...children)=>({documentElement:node('gpx',children),getElementsByTagName:()=>[]});
const line=(kind,points)=>points.map(({latitude,longitude})=>node(kind+'pt',[],{lat:String(latitude),lon:String(longitude)}));
const segment=node('trkseg',line('trk',track.points));

test('single GPX tracks and routes use consecutive geometry, including Northern Ireland',()=>{
  assert.deepEqual(readGPXDocument(doc(node('trk',[segment]))),track);
  const belfast=readGPXDocument(doc(node('rte',line('rte',[point(54.6,-5.93),point(54.61,-5.93)]))));
  assert.ok(Math.abs(belfast.miles-.691)<.002);
  const bent=geometry([point(55.86),point(55.87),point(55.86)]);
  assert.ok(Math.abs(bent.miles-1.382)<.002);
  assert.ok(geometry([point(55.86),point(55.90)]).sparse);
});

test('reject disconnected, invalid, non-UK, degenerate and excessive GPX input',async()=>{
  assert.throws(()=>readGPXDocument(doc(node('trk',[segment,segment]))),/segments/);
  assert.throws(()=>readGPXDocument(doc(node('rte'),node('trk'))),/one route/);
  assert.throws(()=>readGPXDocument(doc(node('rte',[node('rtept')]))),/coordinates/);
  assert.throws(()=>readGPXDocument(doc(node('rte',line('rte',[point(53.34,-6.26),point(53.35,-6.26)])))),/UK/);
  assert.throws(()=>parseGPX('<!DOCTYPE gpx><gpx/>'),/DTDs/);
  assert.throws(()=>geometry([point(NaN),site]),/outside/);
  assert.throws(()=>geometry([site,site]),/0.01/);
  assert.throws(()=>geometry(Array(MAX_POINTS+1).fill(site)),/10,000/);
  assert.throws(()=>geometry([point(50),point(54)]),/Gap/);
  await assert.rejects(importGPX({name:'a.gpx',size:MAX_BYTES+1}),/MiB/);
  await assert.rejects(importGPX(new File(['<gpx/>'],'a.xml')),/gpx/);
});

test('geographic corridor uses segments, excludes distant sites and de-duplicates return encounters',()=>{
  const midpoint={...site,longitude:-4.249};
  const rows=candidates(track,[stop,midpoint,{...site,latitude:55,id:'distant'}],.1);
  assert.deepEqual(rows.map(s=>s.id),['a','b']);
  assert.ok(rows[0].offset>.03&&rows[0].offset<.05);
  assert.ok(rows[0].progress>.34&&rows[0].progress<.35);
  const repeat=candidates(geometry([point(55.86),point(55.87),point(55.86)]),[site],.1);
  assert.equal(repeat.length,1);assert.equal(repeat[0].repeated,true);
  assert.ok(repeat[0].progress<.35);
  assert.throws(()=>candidates(track,[site],10),/limits/);
});

test('only confirmed extra miles count towards travel cost, with range and quality guardrails',()=>{
  const compare=(miles,range=50,other=second,valid=true,route=track)=>routeSavings(route,first,other,valid,40,40,miles,range);
  assert.equal(compare(null).gross,4);assert.equal(compare(null).estimate,null);
  assert.equal(compare(0).estimate.net,4);
  assert.ok(Math.abs(compare(2).estimate.net-(4-2*4.54609/40*1.5))<1e-8);
  assert.ok(compare(30).estimate.net<0);
  assert.equal(compare(2,null).estimate,null);
  assert.equal(compare(2,2).estimate,null);
  assert.equal(compare(2,50,{...second,price_warning:true}),null);
  assert.equal(compare(2,50,second,false),null);
  assert.equal(compare(2,50,{...second,repeated:true}).estimate,null);
  assert.equal(compare(2,50,second,true,{...track,sparse:true}).estimate,null);
  assert.equal(possibleStop(second,1,null),false);
  assert.equal(possibleStop(second,2,1),false);
  assert.equal(estimateTrip(25,true,50,150,null,null).needed,4.54609);
  assert.equal(new URL(mapsJourney(track.points[0],track.points[2],true,stop)).searchParams.get('waypoints'),'55.875,-4.25|55.88,-4.25');
});

test('clearing a route discards responses and obsolete failures after cancellation',async()=>{
  for(const fail of [true,false]){
    let finish,signal;const events=[];
    const clear=latestOnly(s=>{signal=s;return new Promise((resolve,reject)=>{finish=fail?reject:resolve;});},
      value=>events.push(value),()=>events.push('error'));
    clear();finish('obsolete');await new Promise(resolve=>setImmediate(resolve));
    assert.equal(signal.aborted,true);assert.deepEqual(events,[]);
  }
});

test('automatic provider stays disabled and handles invalid configuration, timeouts and quota with mocks',async()=>{
  const call=config=>configuredRoute(site,stop,config);
  const provider=(directions,timeoutMs=100)=>({enabled:true,provider:{directions},timeoutMs});
  await assert.rejects(call(),/disabled/);
  await assert.rejects(call(provider(()=>null,0)),/configuration/);
  await assert.rejects(call(provider(async()=>track)),/Invalid route/);
  await assert.rejects(call(provider(async()=>{throw {status:429};})),/quota/);
  let signal;
  await assert.rejects(call(provider((a,b,s)=>{signal=s;return new Promise(()=>{});},10)),/timed out/);
  assert.ok(signal.aborted);
  const mock={...track,source:'provider'};
  assert.equal(await call(provider(async()=>mock)),mock);
  assert.equal(routedExtraMiles(track,mock),null);
  assert.equal(routedExtraMiles(mock,{...mock,miles:mock.miles+2}),2);
});
