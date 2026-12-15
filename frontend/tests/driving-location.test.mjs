import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
test('location request is guarded before permissions resolve, and Driving Mode cleanup invalidates pending callbacks',()=>{
 const locate=app.slice(app.indexOf('  async function locate()'),app.indexOf('  function toggleSaved'));
 const reader=readFileSync(new URL('../src/locationReading.ts',import.meta.url),'utf8');
 assert.ok(locate.indexOf('++geoRequest.current')<locate.indexOf('await readPosition(current'));
 assert.ok(reader.indexOf('await checkLocationAccess()')<reader.indexOf('if(!current())return'));
 assert.ok(reader.indexOf('if(!current())return')<reader.indexOf('getCurrentPosition(ok'));
 assert.match(reader,/access==='Denied'/);assert.match(reader,/timeout:high\?10000:5000/);
 assert.match(locate,/active=false;geoRequest.current\+\+;setLocating\(false\);searchController.current\?\.abort/);
 assert.match(locate,/queueMicrotask/);assert.doesNotMatch(locate+reader,/watchPosition/);
});
test('Driving Mode exposes manual search and refresh without leaving its panel',()=>{
 const panel=readFileSync(new URL('../src/components/DrivingMode.tsx',import.meta.url),'utf8');
 assert.match(app,/manualLocation={<Disclosure/);assert.match(panel,/Refresh location/);assert.match(panel,/previous location fallback/);assert.match(panel,/role="status"/);
});
