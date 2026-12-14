import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {band,thresholds,costDifference,gridPath,gridRequest,retained} from '../src/heatmap.ts';

const grid={mode:'live',fuel:'E10',last_success:new Date().toISOString(),cells:[],average:140.23,count:100};
const sample={difference:-2.5,average:137.73,count:5};

test('fixed price thresholds use national mean and ignore density',()=>{
 const cuts=thresholds(grid.average);
 assert.deepEqual(cuts,[136.2,139.2,141.2,144.2]);
 assert.deepEqual([136,136.2,139.2,141.2,144.2].map(average=>band({average},cuts)),[0,1,2,3,4]);
 assert.equal(band({...sample,count:500},cuts),band(sample,cuts));
 assert.equal(band({...sample,sparse:true},cuts),5);
 assert.equal(band(sample,[]),5);
});

test('50 litre estimates require a fresh adequate sample without local anomalies',()=>{
 assert.equal(costDifference(grid,sample,false),-1.25);
 assert.equal(costDifference(grid,{...sample,difference:1},false),.5);
 for(const flags of [{stale:true},{retained:true},{mode:'demo'},{last_success:null}]){
   assert.equal(costDifference({...grid,...flags},sample,false),null);
 }
 assert.ok(retained(grid,Date.parse(grid.last_success)+660001));
 assert.equal(costDifference(grid,sample,true),null);
 for(const flags of [{unusual:1},{sparse:true}])assert.equal(costDifference(grid,{...sample,...flags},false),null);
});

test('mode exit and viewport changes abort the old request and suppress late completions',async()=>{
 const view={south:54,west:-7,north:56,east:-5,zoom:8};
 const key=gridPath('E10',view);
 assert.notEqual(key,gridPath('E5',view));
 assert.notEqual(key,gridPath('E10',{...view,zoom:9}));
 let calls=0,resolve,signal;
 const results=[];
 const req=gridRequest('E10',s=>{signal=s;calls++;return new Promise(r=>{resolve=r;});},r=>results.push(r),()=>results.push('error'));
 const first=req.refresh();await req.refresh();
 assert.equal(calls,1);req.dispose();assert.equal(signal.aborted,true);
 resolve(grid);await first;await req.refresh();assert.deepEqual(results,[]);assert.equal(calls,1);
});

test('older backend, wrong fuel and stale responses cannot overwrite the last good map',async()=>{
 const queue=[grid,{...grid,last_success:'2000-01-01T00:00:00Z'},{...grid,fuel:'E5'},new Error('404'),{}, {...grid,cells:Array(401)},grid];
 const results=[];let failures=0;
 const req=gridRequest('E10',async()=>{const next=queue.shift();if(next instanceof Error)throw next;return next;},r=>results.push(r),()=>failures++);
 while(queue.length)await req.refresh();
 assert.deepEqual(results,[grid,grid]);assert.equal(failures,5);
 req.dispose();
});

test('Stations remains default and switching does not reposition the map',()=>{
 const source=readFileSync(new URL('../src/components/StationMap.tsx',import.meta.url),'utf8');
 assert.match(source,/\[heat,setHeat\]=useState\(false\)/);
 assert.match(source,/Heatmap=lazy\(/);
 assert.match(source,/heat&&ready&&map.current/);
 assert.match(source,/if \(!instance \|\| !layer \|\| heat\) return/);
 const toggle=source.slice(source.indexOf('if(heat){'),source.indexOf('},[heat])'));
 assert.match(toggle,/layer.remove\(\)/);assert.match(toggle,/layer.addTo\(instance\)/);
 assert.doesNotMatch(toggle,/fitBounds|panTo|setView|setZoom/);
});
