import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reportedOpen,reported24Hours,cleanStationFilters,filterCount,emptyStationFilters,filteredResults,saveStationFilters,readStationFilters} from '../src/stationFilters.ts';
import {collectionLabel} from '../src/collectionLabel.ts';
const hours={opening_times:{usual_days:{monday:{open:'22:00',close:'02:00',is_24_hours:false},tuesday:{open:'08:00',close:'18:00',is_24_hours:false}}}};
test('reported opening handles overnight periods, boundaries, unknown schedules and UK summer time',()=>{
 assert.equal(reportedOpen(hours,new Date('2026-12-07T23:00:00Z')),true);
 assert.equal(reportedOpen(hours,new Date('2026-12-08T01:59:00Z')),true);
 assert.equal(reportedOpen(hours,new Date('2026-12-08T02:00:00Z')),false);
 assert.equal(reportedOpen(hours,new Date('2026-12-08T08:00:00Z')),true);
 assert.equal(reportedOpen(hours,new Date('2026-12-08T18:00:00Z')),false);
 assert.equal(reportedOpen(hours,new Date('2026-07-07T07:00:00Z')),true,'08:00 BST');
 assert.equal(reportedOpen({opening_times:{}},new Date('2026-12-07')),null);
 assert.equal(reported24Hours(hours),false);
 const all={opening_times:{usual_days:Object.fromEntries(['monday','tuesday','wednesday','thursday','friday','saturday','sunday'].map(d=>[d,{is_24_hours:true}]))}};
 assert.equal(reported24Hours(all),true);
});
test('combined filters preserve source data, exact prices and consistent derived counts and averages',()=>{
 const a={...hours,id:'a',brand:'MFG Morrisons',price:145.9,distance:2,amenities:['car_wash']},b={...a,id:'b',brand:'BP',price:140.123,distance:null};
 const data={stations:[a,b],count:2,average:143.0115,cheapest:b,clusters:[{}],status:{mode:'live'}};
 const f={...emptyStationFilters,retailers:['Morrisons'],maxPrice:'146',minDistance:'1',maxDistance:'3',amenities:['car_wash'],savedOnly:true,openNow:true};
 const result=filteredResults(data,f,['a'],new Date('2026-12-07T23:00:00Z'));
 assert.equal(result.count,1);assert.equal(result.cheapest,a);assert.equal(result.average,145.9);assert.equal(result.clusters,undefined);assert.equal(data.count,2);assert.equal(data.stations[1].price,140.123);
 assert.equal(filteredResults(data,{...f,maxPrice:'140'},['a']).count,0);
 assert.equal(filteredResults(data,emptyStationFilters,[]),data);
});
test('filter preferences validate and persist without location coordinates',()=>{
 const previous=globalThis.localStorage;const store=new Map();globalThis.localStorage={setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)};
 try{const f=cleanStationFilters({maxPrice:'150',minDistance:'-1',retailers:['BP',4,'BP'],savedOnly:true,latitude:55});saveStationFilters(f);assert.deepEqual(readStationFilters(),f);assert.equal(filterCount(f),3);assert.doesNotMatch([...store.values()][0],/latitude/);assert.equal(f.minDistance,'');}finally{globalThis.localStorage=previous;}
});
test('presentation filters do not change requests or notification comparison scope',()=>{
 const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
 assert.match(app,/stationRequest\(location,\{fuel,radius,sort\},savedFilter,viewport\)/);
 assert.match(app,/const scope=comparisonScope\(location,radius,fuel\)/);
 assert.match(app,/transitionComparison\(deviceComparisons.current\[scope\],scope,r,quiet\)/);
 assert.match(app,/filteredResults\(rawData,stationFilters,saved\)/);
 assert.match(app,/const filtersAvailable=\(!!location\|\|isSaved\)&&!rawData\?\.listing_limited/);
});
test('sync label distinguishes local connection, retained data and successful collection',()=>{
 const status={mode:'live',last_success:'2026-12-07',error:null,refreshing:false,stale:false};
 assert.equal(collectionLabel(status),'Collected');assert.match(collectionLabel({...status,refreshing:true}),/Collecting/);assert.match(collectionLabel({...status,error:'failed'}),/failed/);assert.match(collectionLabel({...status,stale:true}),/delayed/);assert.match(collectionLabel(status,true),/Offline/);assert.match(collectionLabel(status,false,true),/Connection lost/);
});
