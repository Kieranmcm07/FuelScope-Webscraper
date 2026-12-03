import test from 'node:test';
import assert from 'node:assert/strict';
import {mobileMapLayout,sheetGeometry,nearestSheet,stepSheet,readSheetPosition,keyboardVisible,mapInsets} from '../src/mobileLayout.ts';
import {installMissingImages} from '../src/mapPerformance.ts';
import {clusterPoints} from '../src/mapClusters.ts';

test('sheet preference restores only valid positions and tolerates blocked storage',()=>{
 for(const position of ['collapsed','half','expanded'])assert.equal(readSheetPosition({getItem:()=>position}),position);
 for(const value of [null,'full','2','corrupt'])assert.equal(readSheetPosition({getItem:()=>value}),'collapsed');
 assert.equal(readSheetPosition({getItem(){throw Error('blocked');}}),'collapsed');
});
test('three snap positions remain ordered and within available height across phone and tablet orientations',()=>{
 // Geometry checks, not browser screenshots or assertions of rendered CSS layout.
 for(const [width,height] of [[320,568],[360,640],[375,667],[390,844],[412,915],[430,932],[768,1024],[1024,1366]]){
  for(const [w,h] of [[width,height],[height,width]]){
   const workspace=h-106,controls=h<=500&&w<=1023?58:114,g=sheetGeometry(workspace,controls);
   assert.ok(g.collapsed<=g.half&&g.half<=g.expanded&&g.expanded<=workspace,`${w}x${h}`);
   assert.equal(g.collapsed,64);assert.ok(workspace-g.expanded>=controls);
   assert.equal(nearestSheet(-100,g),'collapsed');assert.equal(nearestSheet(workspace+100,g),'expanded');
   if(g.half<g.expanded)assert.equal(nearestSheet(g.half,g),'half');
   const padding=mapInsets(workspace,controls,workspace-g.half);
   assert.ok(workspace-padding.top-padding.bottom>=64);
  }
 }
 for(const height of [0,20,100]){const g=sheetGeometry(height,114);assert.ok(g.collapsed>=0&&g.expanded<=height);}
});
test('tap and keyboard stepping reaches every position without wrapping at an edge',()=>{
 assert.equal(stepSheet('collapsed',-1),'collapsed');assert.equal(stepSheet('collapsed',1),'half');
 assert.equal(stepSheet('half',1),'expanded');assert.equal(stepSheet('expanded',1),'expanded');
 assert.equal(stepSheet('expanded',-1),'half');assert.equal(stepSheet('half',-1),'collapsed');
});
test('keyboard detection does not hide browsing controls for browser chrome or pinch zoom',()=>{
 assert.equal(keyboardVisible(844,470,true,1),true);
 assert.equal(keyboardVisible(844,470,false,1),false);
 assert.equal(keyboardVisible(844,800,true,1),false);
 assert.equal(keyboardVisible(844,470,true,2),false);
});
test('camera insets account for expanded sheet only when an explicit map action uses them',()=>{
 const small=mapInsets(700,114,618),large=mapInsets(700,114,350);
 assert.equal(small.top,126);assert.equal(large.top,126);assert.equal(small.bottom,94);assert.equal(large.bottom,362);
 assert.ok(mapInsets(214,58,90).bottom+mapInsets(214,58,90).top<=150);
});
test('compact marker clustering retains every eligible point',()=>{
 const points=Array.from({length:100},(_,i)=>({id:String(i),x:(i%10)*60,y:Math.floor(i/10)*45}));
 for(const [width,height] of [[116,50],[152,70]]){
  const groups=clusterPoints(points,width,height),ids=groups.flatMap(g=>g.points.map(p=>p.id));
  assert.equal(ids.length,points.length);assert.equal(new Set(ids).size,points.length);
 }
});
test('v6 missing-image resolver registers real local images once and leaves unknown IDs observable',()=>{
 let resolver;const images=new Map();let additions=0;
 installMissingImages({setMissingStyleImageResolver(fn){resolver=fn;},hasImage:id=>images.has(id),addImage(id,image){additions++;images.set(id,image);}});
 for(const id of ['wood-pattern','circle-11']){resolver(id);resolver(id);const image=images.get(id);assert.equal(image.data.length,image.width*image.height*4);assert.ok(image.data.some(Boolean));}
 resolver('unknown-provider-symbol');assert.equal(additions,2);assert.equal(images.has('unknown-provider-symbol'),false);
 // Style reloads can request the same image again after MapLibre clears its image registry.
 images.clear();resolver('wood-pattern');assert.equal(additions,3);
});

test('floating preview reserves its measured height without exceeding the expanded sheet',()=>{
 for(const workspace of [450,462,534,632,738,826]){
  const g=sheetGeometry(workspace-10,106,148);
  assert.equal(g.collapsed,212);assert.ok(g.half>g.collapsed);assert.ok(g.expanded>=g.half);
  assert.ok(workspace-g.collapsed-10>106+24+44,'Map tools fit above the preview');
 }
 assert.ok(sheetGeometry(180,58,300).collapsed<=sheetGeometry(180,58,300).expanded);
});

test('map controls remain within the free space throughout sheet dragging and landscape changes',()=>{
 for(const workspace of [214,269,450,462,534,738])for(const controlsBottom of [58,106]){
  const g=sheetGeometry(workspace-10,controlsBottom,workspace>=450?158:0);
  for(let sheet=g.collapsed;sheet<=g.expanded;sheet+=3){
   const layout=mobileMapLayout(workspace,controlsBottom,sheet);
   assert.ok(layout.room>=0);assert.ok(layout.attributionTop<layout.controlsTop);
   if(layout.room>=44)assert.ok(layout.controlsTop+layout.room<=layout.sheetTop-8);
   const visibleRows={full:4,normal:2,compact:1,none:0}[layout.mode];
   assert.ok(visibleRows*44+Math.max(0,visibleRows-1)*4<=layout.room||visibleRows===0);
  }
 }
});
