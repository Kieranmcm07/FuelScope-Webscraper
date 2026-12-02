import test from 'node:test';
import assert from 'node:assert/strict';
import {activateComparison,acceptsResult,claimPriceEvent,commitComparison,comparisonScope,comparisonsKey,ledgerKey,newerSnapshot} from '../src/comparisons.ts';
import {consolidateNotices} from '../src/notifications.ts';
import {recordArea} from '../src/areaRecords.ts';
const area={latitude:55,longitude:-3,source:'search',name:'Test'};
function store(){const values=new Map();return {getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};}
function results(fuel,price,stamp){return {stations:[{id:'one',fuel,price}],cheapest:{id:'one',fuel,price},count:1,status:{mode:'live',stale:false,last_success:new Date(stamp).toISOString()}};}
const start=Date.parse('2026-12-02T10:00:00Z');
test('rapid fuel switching rejects delayed responses and never compares results under a different fuel',async()=>{
 const storage=store();let active='E10';const pending=[];
 function request(fuel,price,stamp,quiet){return new Promise(resolve=>pending.push(()=>{const r=results(fuel,price,stamp);resolve(acceptsResult(fuel,active,active,r)?commitComparison(storage,comparisonScope(area,5,fuel),r,quiet):null);}));}
 const old=request('E10',130,start,false);active='E5';const middle=request('E5',150,start,true);active='B7_STANDARD';const latest=request('B7_STANDARD',145,start,true);
 pending[2]();pending[0]();pending[1]();assert.deepEqual(await Promise.all([old,middle,latest]),[null,null,null]);
 assert.equal(Object.keys(JSON.parse(storage.getItem(comparisonsKey))).length,1);
 assert.equal(acceptsResult('E5','E5','E5',results('E10',130,start)),false);
});
test('fuel histories remain independent and activation never emits, even if that fuel fell while away',()=>{
 const s=store();for(const [f,p] of [['E10',140],['E5',160],['B7_STANDARD',150]])assert.equal(commitComparison(s,comparisonScope(area,5,f),results(f,p,start),true),null);
 const e10=comparisonScope(area,5,'E10'),e5=comparisonScope(area,5,'E5');
 assert.equal(commitComparison(s,e10,results('E10',130,start+300000),true),null);
 assert.equal(commitComparison(s,e5,results('E5',155,start+300000),true),null);
 assert.ok(commitComparison(s,e10,results('E10',129,start+600000),false));
 assert.equal(Object.keys(JSON.parse(s.getItem(comparisonsKey))).length,3);
});
test('newer snapshots, persistent ledger and high-water mark suppress polls, reloads and concurrent-tab replays after clearing history',async()=>{
 const s=store(),key=comparisonScope(area,5,'E10');commitComparison(s,key,results('E10',140,start),true);
 const event=commitComparison(s,key,results('E10',139,start+300000),false);assert.ok(event);
 s.setItem('fuelscope-notifications','[]');
 assert.equal(commitComparison(s,key,results('E10',139,start+300000),false),null);
 assert.equal(commitComparison(s,key,results('E10',130,start),false),null);
 assert.equal(commitComparison(s,key,results('E10',130,start+300000),false),null);
 assert.ok(JSON.parse(s.getItem(ledgerKey)).includes(event.id));
 // Web Lock callbacks are synchronous critical sections: both tabs share this store.
 const outcomes=await Promise.all([Promise.resolve().then(()=>commitComparison(s,key,results('E10',138,start+600000),false)),Promise.resolve().then(()=>commitComparison(s,key,results('E10',138,start+600000),false))]);assert.equal(outcomes.filter(Boolean).length,1);
});
test('different areas/radii, stale data and missing coverage never create false price alerts',()=>{
 const s=store(),key=comparisonScope(area,5,'E10');commitComparison(s,key,results('E10',140,start),true);
 for(const [a,r] of [[area,10],[{...area,latitude:56},5]])assert.equal(commitComparison(s,comparisonScope(a,r,'E10'),results('E10',120,start+300000),true),null);
 const stale=results('E10',120,start+300000);stale.status.stale=true;assert.equal(commitComparison(s,key,stale,false),null);
 const empty=results('E10',0,start+300000);empty.cheapest=null;empty.stations=[];empty.count=0;assert.equal(commitComparison(s,key,empty,false),null);
 assert.equal(commitComparison(s,key,results('E10',120,start+600000),false),null);
 assert.equal(newerSnapshot({stamp:start},new Date(start).toISOString()),false);
 const old={key,points:[[start,140,1],[start+300000,139,1]]};assert.equal(recordArea(old,key,130,1,new Date(start).toISOString()).record,old);
});
test('legacy duplicates consolidate conservatively without discarding different fuels, minutes or legitimate events',()=>{
 const n={id:'a',title:'New cheapest price in your search area',message:'139p',category:'prices',stationId:'one',fuel:'E10',created:'2026-12-02T10:00:01Z',read:true};
 const output=consolidateNotices([n,{...n,id:'b',created:'2026-12-02T10:00:45Z',read:false},{...n,id:'c',fuel:'E5'},{...n,id:'d',created:'2026-12-02T10:05:01Z'},{...n,id:'e',eventId:'unique-event'}]);
 assert.equal(output.length,4);assert.equal(output[0].occurrences,2);assert.equal(output[0].read,false);
});

test('aborted first requests and development effect replays remain silent until a valid activation completes',()=>{
 let activation=activateComparison(undefined,'E10');assert.equal(activation.accepted,false);
 activation=activateComparison(activation,'E10');assert.equal(activation.accepted,false);
 activation.accepted=true;assert.equal(activateComparison(activation,'E10').accepted,true);
 activation=activateComparison(activation,'E5');assert.equal(activation.accepted,false);
 activation=activateComparison(activation,'E10');assert.equal(activation.accepted,false);
 assert.equal(activateComparison(undefined,'E10').accepted,false); // Page reload.
});
test('unavailable persistent storage suppresses price events safely',()=>{
 const broken={getItem:()=>null,setItem(){throw Error('quota');}};
 assert.equal(claimPriceEvent(broken,'event'),false);
 assert.equal(commitComparison(broken,comparisonScope(area,5,'E10'),results('E10',130,start),false),null);
});
