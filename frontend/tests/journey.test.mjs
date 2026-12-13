import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaultsFor,estimateTrip,inputNumber,choices,compareStops,fresh,stationKey,mapsJourney,stopScope} from '../src/journey.ts';
import {panelNavigation} from '../src/panelNavigation.ts';

const start={latitude:55.86,longitude:-4.25},end={latitude:55.95,longitude:-3.19};
const near={id:'A',price:145,distance:1.2,fuel:'E10',latitude:55.87,longitude:-4.23};
const far={...near,id:'B',price:140,distance:2.7};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);

test('UK MPG, one-way and return budgets use road miles and exclude planned purchases',()=>{
  const one=estimateTrip(45,false,45,150,50,20);
  close(one.needed,4.54609);
  close(one.journeyCost,4.54609*1.5);
  close(one.remaining,20-4.54609);
  const both=estimateTrip(45,true,45,150,50,20);
  assert.equal(both.miles,90);
  close(both.journeyCost,2*one.journeyCost);
  close(both.remainingRange,one.range-90);
});

test('range distinguishes the outward leg from the return and unknown fuel',()=>{
  const short=estimateTrip(100,true,40,140,50,2);
  assert.equal(short.reachesDestination,false);
  assert.equal(short.remaining,null);
  assert.equal(estimateTrip(40,false,40,140,50,4.54609).reachesDestination,false);
  const mid=estimateTrip(40,true,40,140,50,6);
  assert.equal(mid.reachesDestination,true);
  assert.equal(mid.remainingRange,null);
  const unknown=estimateTrip(40,false,40,null,null,null);
  assert.equal(unknown.journeyCost,null);
  assert.equal(unknown.reachesDestination,null);
  assert.equal(estimateTrip(40,false,40,140,40,41).range,null);
});

test('vehicle defaults are copied without assuming a full tank or changing the garage',()=>{
  const car=Object.freeze({id:'v',mpg:55,tank:42,refill:27,fuel:'B7_STANDARD'});
  assert.deepEqual(defaultsFor(car,'E10',50),{vehicle:'v',mpg:'55',tank:'42',refill:'27',fuel:'B7_STANDARD',remaining:''});
  assert.equal(defaultsFor(undefined,'E5',30).mpg,'');
  assert.equal(defaultsFor(undefined,'E5',30).refill,'30');
});

test('invalid, zero and extreme inputs do not generate estimates',()=>{
  for(const text of ['',' ','Infinity','NaN','-1','201'])assert.equal(inputNumber(text,0,200),null);
  assert.equal(inputNumber('0',0,200),0);
  for(const miles of [0,-2,5001,Infinity,NaN])assert.equal(estimateTrip(miles,true,50,150,50,20),null);
  for(const mpg of [0,-1,201,NaN])assert.equal(estimateTrip(10,false,mpg,null,null,null),null);
});

test('only endpoint searches, never the national list, with unflagged reports first',()=>{
  assert.equal(stationKey(null,'E10',3),'');
  assert.equal(stationKey(start,'E10',3),'/stations?fuel=E10&lat=55.86&lon=-4.25&radius=3&sort=price');
  const odd={...near,id:'C',price:46.9,price_warning:true};
  const rows=[odd,near,far,{...near,price:0},{...near,fuel:'E5'},{...near,distance:null}];
  assert.deepEqual(choices(rows,'E10',3).map(s=>s.id),['B','A','C']);
  assert.deepEqual(choices(rows,'E10',1),[]);
  assert.equal(compareStops(near,odd,40,45,2),null);
  assert.equal(compareStops(near,undefined,40,45,2),null);
  assert.equal(compareStops(near,near,40,45,2),null);
});

test('retained, demo, stale or missing snapshots cannot fund live estimates',()=>{
  const now=Date.parse('2026-12-13T12:00:00Z');
  const status={mode:'live',last_success:'2026-12-13T11:59:00Z',stale:false};
  assert.equal(fresh(status,now),true);
  for(const bad of [undefined,{...status,stale:true},{...status,error:'failed'},{...status,mode:'demo'},{...status,last_success:null}])assert.equal(fresh(bad,now),false);
  assert.equal(fresh(status,now+660000),false);
});

test('gross and net comparisons require explicit extra miles and work in either direction',()=>{
  const gross=compareStops(near,far,40,45,null);
  assert.equal(gross.cheaper,'end');
  close(gross.gross,2);
  assert.equal(gross.savings,null);
  const detour=compareStops(far,near,40,45,45);
  assert.equal(detour.cheaper,'start');
  close(detour.savings.net,2-4.54609*1.45);
  assert.equal(compareStops(near,far,40,45,0).savings.net,2);
  assert.equal(compareStops(near,far,40,45,-1).savings,null);
  assert.equal(compareStops(near,far,201,45,0),null);
});

test('Maps URL orders the selected outward stop before the return turnaround',()=>{
  const one=new URL(mapsJourney(start,end,false));
  assert.equal(one.origin,'https://www.google.com');
  assert.equal(one.searchParams.get('destination'),'55.95,-3.19');
  assert.equal(one.searchParams.has('waypoints'),false);
  const both=new URL(mapsJourney(start,end,true,near)).searchParams;
  assert.equal(both.get('destination'),both.get('origin'));
  assert.equal(both.get('waypoints'),'55.87,-4.23|55.95,-3.19');
  assert.equal(both.get('travelmode'),'driving');
});

test('More opens a lazy planner and Back returns to More without journey inputs in history',()=>{
  const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
  assert.match(app,/JourneyPlanner=lazy/);
  assert.match(app,/setModal\('journey'\)/);
  let stack,step;
  const panels=panelNavigation({change:s=>stack=s,go:n=>step=n,push(){},opened(){}});
  panels.open('more');panels.open('journey');panels.open('journey');
  assert.deepEqual(stack,['more','journey']);
  panels.back();assert.equal(step,-1);panels.pop(['more']);assert.deepEqual(stack,['more']);
});

test('a stop and detour only belong to the same ordered journey and cheaper station',()=>{
  const x=stationKey(start,'E10',3),y=stationKey(end,'E10',3);
  const scope=stopScope(x,y,false,near,far);
  assert.equal(stopScope(x,y,false,{...near},far),scope);
  for(const other of [
    stopScope(y,x,false,far,near),stopScope(x,y,true,near,far),
    stopScope(x,y,false,near,null),stopScope(x,y,false,near,{...far,id:'new'}),
    stopScope(x,y,false,{...near,price:far.price+Math.sign(far.price-near.price)},far),
    stopScope(stationKey(start,'E5',3),y,false,near,far),
    stopScope(stationKey(start,'E10',5),y,false,near,far)
  ])assert.notEqual(other,scope);
});

test('Maps round trip without fuel still includes the turnaround and one-way keeps just the stop',()=>{
  const round=new URL(mapsJourney(start,end,true)).searchParams;
  assert.equal(round.get('waypoints'),'55.95,-3.19');
  assert.equal(round.get('origin'),round.get('destination'));
  const one=new URL(mapsJourney(start,end,false,near)).searchParams;
  assert.equal(one.get('waypoints'),'55.87,-4.23');
  assert.equal(one.get('destination'),'55.95,-3.19');
});
