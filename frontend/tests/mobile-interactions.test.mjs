import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {settingsSectionIntent,settingsScrollTop,scrollSettingsSection} from '../src/uiInteractions.ts';
import {installTouchFeedback} from '../src/touchFeedback.ts';
import {panelNavigation} from '../src/panelNavigation.ts';
import {retailerFor,logoPath} from '../src/brands.ts';

test('clicked settings section survives intermediate scroll events and clamped short-page endpoints',()=>{
 const intent=settingsSectionIntent();
 for(const id of ['appearance','map','audio','haptics','fill']){
  intent.select(id);for(const observed of ['appearance','map','audio','fill'])assert.equal(intent.resolve(observed),id);
 }
 intent.release();assert.equal(intent.resolve('map'),'map');
 assert.equal(settingsScrollTop(0,500,100,60,180),180);
 assert.equal(settingsScrollTop(180,30,100,60,180),50);
 assert.equal(settingsScrollTop(0,10,100,60,180),0);
});

test('settings scroll is scoped to the overlay and accounts for sticky header height',()=>{
 const previous=globalThis.getComputedStyle;globalThis.getComputedStyle=()=>({top:'-22px'});
 try{
  let scroll,focused=false;
  const section={getBoundingClientRect:()=>({top:450}),querySelector:()=>({focus(){focused=true;}})};
  const scroller={scrollTop:80,clientHeight:400,scrollHeight:800,getBoundingClientRect:()=>({top:100}),scrollTo:options=>{scroll=options;}};
  const root={closest:()=>scroller,querySelector:s=>s==='.settings-jumps'?{offsetHeight:60}:section};
  assert.equal(scrollSettingsSection(root,'map',false),true);assert.deepEqual(scroll,{top:380,behavior:'smooth'});assert.equal(focused,true);
  scrollSettingsSection(root,'fill',true);assert.equal(scroll.behavior,'instant');
 }finally{globalThis.getComputedStyle=previous;}
});

test('touch feedback handles tap release, cancel, drag, reduced motion and cleanup',async()=>{
 const events=new Map(),classes=new Set(),played=[];let disabled=false;
 const animate=(frames,options)=>{const animation={frames,options,cancelled:false,cancel(){this.cancelled=true;}};played.push(animation);return animation;};
 const icon={animate};
 const button={tagName:'BUTTON',animate,querySelector:()=>icon,matches:()=>disabled,closest:()=>null,classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)}};
 const root={addEventListener:(type,fn)=>events.set(type,fn),removeEventListener:type=>events.delete(type)};
 let reduced=false;const dispose=installTouchFeedback(root,()=>reduced);
 const event={pointerType:'touch',button:0,pointerId:1,clientX:20,clientY:20,target:{closest:()=>button}};
 const press=()=>events.get('pointerdown')(event);
 press();assert.ok(classes.has('touch-pressed'));events.get('pointerup')(event);assert.ok(classes.has('touch-pressed'));
 assert.equal(played.length,3);assert.equal(played[2].options.duration,320);
 classes.clear();events.get('scroll')();assert.equal(played[2].cancelled,false,'React class changes and programmatic scrolling must not cancel release feedback');
 await new Promise(resolve=>setTimeout(resolve,390));assert.equal(classes.size,0);
 press();events.get('pointercancel')();assert.equal(classes.size,0);
 press();events.get('pointermove')({...event,clientY:40});assert.equal(classes.size,0);
 press();events.get('scroll')();assert.equal(classes.size,0);
 reduced=true;press();assert.equal(classes.size,0);reduced=false;disabled=true;press();assert.equal(classes.size,0);disabled=false;
 events.get('pointerdown')({...event,pointerType:'mouse'});assert.equal(classes.size,0);
 press();events.get('pointerup')(event);dispose();assert.equal(classes.size,0);assert.equal(events.size,0);
});

test('markers retain local logos and separate popup creation from Leaflet marker toggle handlers',()=>{
 const source=readFileSync(new URL('../src/components/StationMap.tsx',import.meta.url),'utf8');
 assert.match(source,/const priceOnly=false/);assert.doesNotMatch(source,/marker\.bindPopup/);
 assert.match(source,/L\.popup\(/);assert.match(source,/\.setContent\(choices\)\.openOn\(instance\)/);
 assert.match(source,/setChoices\(\{ids:group\.members/);assert.match(source,/onClose=\{\(\)=>setChoices\(null\)\}/);
 const bp=retailerFor('BP');assert.equal(bp.id,'bp');assert.equal(bp.logo,undefined);
 assert.equal(retailerFor('BP SHELL').id,'generic');assert.equal(retailerFor('Independent').id,'independent');
 for(const brand of ['Shell','Esso','Asda','Tesco','Co-op']){
  const retailer=retailerFor(brand);assert.ok(retailer.logo,brand);
  assert.ok(readFileSync(new URL(`../public${logoPath(retailer)}`,import.meta.url)).length>0);
 }
});

test('only explicit successful searches reveal results; collapse retains clipped content during its transition',()=>{
 const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8'),sheet=readFileSync(new URL('../src/components/BottomSheet.tsx',import.meta.url),'utf8'),css=readFileSync(new URL('../src/mobile.css',import.meta.url),'utf8');
 assert.equal((app.match(/setSearchRequest\(n=>n\+1\)/g)??[]).length,1);
 assert.match(app,/if\(area\)\{setView\('search'\);setSearchRequest/);
 assert.match(sheet,/previousSearch\.current!==searchRequest/);assert.doesNotMatch(sheet,/previewHeight|mapFocus/);
 assert.match(sheet,/stepSheet\(positionRef\.current,-1\)/);
 assert.doesNotMatch(css,/\.station-pane\.collapsed \.sheet-body\{display:none/);
 assert.match(css,/clip-path 220ms/);
});


test('same station details reopen across asynchronous history close, including rapid different selection',()=>{
 let visible=[],pushes=0,opens=0;const traversals=[];
 const panels=panelNavigation({change:stack=>{visible=stack;},push:()=>pushes++,go:delta=>traversals.push(delta),opened:()=>opens++});
 panels.open('details');assert.deepEqual(visible,['details']);panels.open('details');assert.equal(opens,1);
 panels.open(null);assert.deepEqual(visible,[]);assert.deepEqual(traversals,[-1]);
 panels.open('details');assert.equal(pushes,1,'Wait for history close before pushing another entry');
 panels.pop([]);assert.deepEqual(visible,['details']);assert.equal(opens,2);
 panels.open(null);panels.pop([]);panels.open('details');assert.deepEqual(visible,['details']);
 panels.open('email');panels.back();panels.pop(['details']);assert.deepEqual(visible,['details']);
 panels.open(null);panels.open('settings');panels.open('details');panels.pop([]);assert.deepEqual(visible,['details']);
 panels.open(null);panels.open('details');panels.open(null);panels.pop([]);assert.deepEqual(visible,[],'Latest close cancels a queued reopen');
});
