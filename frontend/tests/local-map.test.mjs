import test from 'node:test';
import assert from 'node:assert/strict';
import {clusterNearbyPoints,localMarkerDimensions,localFocusStations} from '../src/mapClusters.ts';
test('local grouping preserves IDs and keeps actual rendered footprints apart at mobile zoom levels',()=>{
 for(const compact of [false,true])for(const zoom of [10,12,15]){
  const points=Array.from({length:80},(_,i)=>({id:String(i),x:(i*127)%640,y:(i*53)%430}));
  const groups=clusterNearbyPoints(points,compact,zoom);
  assert.deepEqual(groups.flatMap(g=>g.points.map(p=>p.id)).sort(),points.map(p=>p.id).sort());
  for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){
   const a=groups[i],b=groups[j],one=localMarkerDimensions(a.points.length===1,compact,zoom),two=localMarkerDimensions(b.points.length===1,compact,zoom);
   assert.ok(Math.abs(a.x-b.x)>=(one.width+two.width)/2+10||Math.abs(a.y-b.y)>=(one.height+two.height)/2+10);
  }
 }
});
test('separated local stations remain individuals; co-located stations retain every choice',()=>{
 const points=[{id:'a',x:10,y:10},{id:'b',x:118,y:10},{id:'c',x:226,y:10}];
 assert.equal(clusterNearbyPoints(points,true,13).length,3);
 const grouped=clusterNearbyPoints(points.map(p=>({...p,x:0})),true,13);assert.equal(grouped.length,1);assert.equal(grouped[0].points.length,3);
});
test('initial focus includes nearby choices and the cheapest; all results remain unchanged',()=>{
 const stations=Array.from({length:20},(_,i)=>({id:String(i),distance:i,price:160-i}));
 const focus=localFocusStations(stations);assert.equal(focus.length,6);assert.equal(focus.at(-1).id,'19');assert.equal(stations.length,20);
 assert.deepEqual(localFocusStations([]),[]);
});
