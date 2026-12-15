import test from 'node:test';
import assert from 'node:assert/strict';
import {drivingQuery,sameDrivingArea} from '../src/drivingMode.ts';
import {usableDeviceFix,changedDeviceFix} from '../src/deviceFix.ts';
import {readFileSync} from 'node:fs';
test('complete station scope reuses its query across local sorting, incomplete scope fetches required ordering',()=>{
 const a='/stations?fuel=E10&radius=3&sort=price',b='/stations?fuel=E10&radius=3&sort=distance';
 assert.equal(drivingQuery(b,{key:a,result:{listing_limited:false}}),a);
 assert.equal(drivingQuery(b,{key:a,result:{listing_limited:true}}),b);
 assert.equal(sameDrivingArea(a,b),true);assert.equal(sameDrivingArea(a,b.replace('radius=3','radius=5')),false);
});
test('device cache is short lived, accurate, memory only and ignores immaterial movement',()=>{
 const area={source:'device',latitude:55.86,longitude:-4.25,accuracy:100},fix={area,time:100000};
 assert.equal(usableDeviceFix(fix,120000),true);assert.equal(usableDeviceFix(fix,131000),false);assert.equal(usableDeviceFix(fix,90000),false);assert.equal(usableDeviceFix({...fix,area:{...area,accuracy:800}},120000),false);
 assert.equal(changedDeviceFix(area,{...area,latitude:55.8601}),false);assert.equal(changedDeviceFix(area,{...area,latitude:55.87}),true);
});
test('driving interactions use shared sound and disclosure, direct navigation and bounded GPS',()=>{
 const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8'),panel=readFileSync(new URL('../src/components/DrivingMode.tsx',import.meta.url),'utf8');
 assert.doesNotMatch(panel,/data-sound="none"/);assert.match(app,/manualLocation={<Disclosure/);assert.match(app,/className="driving-location-form"/);assert.match(readFileSync(new URL('../src/locationReading.ts',import.meta.url),'utf8'),/timeout:high\?10000:5000/);assert.match(app,/geoBusy.current===geoRequest.current/);assert.match(app,/active=false;geoRequest.current\+\+/);
 for(const name of ['mobile-nav','desktop-nav'])assert.match(app.slice(app.indexOf(`className="${name}"`),app.indexOf('</nav>',app.indexOf(`className="${name}"`))),/CarFront.*Driving/);
});
