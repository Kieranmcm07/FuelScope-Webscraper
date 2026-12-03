import test from 'node:test';
import assert from 'node:assert/strict';
import {declutterServerClusters,markerDimensions} from '../src/mapClusters.ts';
import {addressHasPostcode} from '../src/recommendations.ts';
const project=(lat,lng)=>({x:lng,y:lat}),unproject=(x,y)=>({lat:y,lng:x});
function group(id,x,y,count=1,price=150){return {id,latitude:y,longitude:x,count,price,station:count===1?{id,price}:null,members:[],bounds:[[y-1,x-1],[y+1,x+1]]};}
test('server cluster collisions preserve omitted members, counts, bounds and actual minimum prices',()=>{
 const input=[group('a',0,0,120,139.9),group('b',30,4,60,135.9),group('c',900,600,1,151.2)];
 const result=declutterServerClusters(input,project,unproject,true);
 assert.equal(result.length,2);assert.equal(result.reduce((n,g)=>n+g.count,0),181);
 const merged=result.find(g=>g.count===180);assert.equal(merged.price,135.9);assert.deepEqual(merged.bounds,[[-1,-1],[5,31]]);assert.equal(merged.members.length,0);
 assert.equal(result.find(g=>g.count===1).station.id,'c');assert.equal(input.length,3);
});
test('both marker sizes have collision padding; decluttered server boxes do not overlap at changing zooms',()=>{
 const input=Array.from({length:60},(_,i)=>group(String(i),(i%10)*43,Math.floor(i/10)*37,i%4+1,130+i/10));
 for(const mobile of [true,false])for(const scale of [1,2,4]){
  const {gapX,gapY}=markerDimensions(mobile);for(const single of [true,false]){const box=markerDimensions(mobile,single);assert.ok(gapX>=box.width+10&&gapY>=box.height+10);}
  const result=declutterServerClusters(input,(lat,lng)=>({x:lng*scale,y:lat*scale}),(x,y)=>({lat:y/scale,lng:x/scale}),mobile);
  assert.equal(result.reduce((n,g)=>n+g.count,0),input.reduce((n,g)=>n+g.count,0));assert.equal(Math.min(...result.map(g=>g.price)),130);
  for(let i=0;i<result.length;i++)for(let j=i+1;j<result.length;j++)assert.ok(Math.abs(result[i].longitude-result[j].longitude)*scale>=gapX-.00001||Math.abs(result[i].latitude-result[j].latitude)*scale>=gapY-.00001);
 }
});
test('duplicate postcodes are recognised without removing a different postcode',()=>{
 assert.equal(addressHasPostcode('Main Road, sw1a1aa','SW1A 1AA'),true);
 assert.equal(addressHasPostcode('Main Road, SW1A 1AA, London','SW1A1AA'),true);
 assert.equal(addressHasPostcode('Main Road, SW1A 1AB','SW1A 1AA'),false);
 assert.equal(addressHasPostcode('Main Road',''),false);
});
