import test from 'node:test';
import assert from 'node:assert/strict';
import {stationRequest,ukViewport} from '../src/searchState.ts';
const filters={fuel:'E5',radius:5,sort:'distance'};
test('first visit uses nationwide viewport without requesting or inventing location',()=>{
 const path=stationRequest(null,filters,null,ukViewport);assert.ok(path.startsWith('/browse?'));assert.ok(!path.includes('lat='));assert.ok(path.includes('fuel=E5'));
});
test('saved IDs work without an area and cannot silently become nationwide results',()=>{
 const path=stationRequest(null,filters,'one,two',ukViewport);assert.ok(path.startsWith('/stations?'));assert.ok(path.includes('ids=one%2Ctwo'));assert.ok(path.includes('sort=price'));assert.ok(!path.includes('lat='));
 assert.ok(stationRequest(null,filters,'',ukViewport).includes('ids='));
});
test('search retains radius and real coordinates',()=>{
 const path=stationRequest({name:'Cardiff',latitude:51.48,longitude:-3.18},filters,null,ukViewport);assert.ok(path.includes('lat=51.48'));assert.ok(path.includes('radius=5'));assert.ok(path.includes('sort=distance'));
});
