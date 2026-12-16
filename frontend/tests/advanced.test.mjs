import {loadPalette} from '../src/soundPalette.ts';
import {readFileSync as readAudio} from 'node:fs';
await loadPalette(async()=>Uint8Array.from(readAudio(new URL('../src/audio/controls.wav',import.meta.url))).buffer);
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {activeSettingsSection,navRevealLeft} from '../src/uiInteractions.ts';
import {clusterPoints,nearbyMarkerDimensions,immediateClusterChoices,markerDimensions} from '../src/mapClusters.ts';
import {interactionCue,interactionSound,configureSound,unlockSound,playSound} from '../src/sounds.ts';
import {beginRange,finishRange} from '../src/formFeedback.ts';

test('settings scroll tracking handles manual scroll, programmatic intermediate sections and short last section',()=>{
 const sections=[{id:'appearance',top:10},{id:'map',top:230},{id:'audio',top:440},{id:'fill',top:750}];
 assert.equal(activeSettingsSection(sections,70,0,400,1000),'appearance');
 assert.equal(activeSettingsSection(sections.map(s=>({...s,top:s.top-200})),70,200,400,1000),'map');
 assert.equal(activeSettingsSection(sections.map(s=>({...s,top:s.top-400})),70,400,400,1000),'audio');
 assert.equal(activeSettingsSection(sections,70,600,400,1000),'fill');
 assert.equal(activeSettingsSection([{id:'appearance',top:10}],70,0,800,300),'appearance');
 assert.equal(activeSettingsSection([],0,0,0,0),null);
 assert.equal(navRevealLeft(0,240,220,80),60);assert.equal(navRevealLeft(60,240,0,80),0);assert.equal(navRevealLeft(60,240,80,80),60);
});

test('nearby footprints preserve isolated stations and all overlapping choices with no display collisions',()=>{
 for(const priceOnly of [false,true]){
  const box=nearbyMarkerDimensions(priceOnly);assert.ok(box.width<markerDimensions(false).width);assert.ok(box.gapX>box.width&&box.gapY>box.height);
  const points=Array.from({length:120},(_,i)=>({id:String(i),x:(i%12)*40,y:Math.floor(i/12)*30}));
  const groups=clusterPoints(points,box.gapX,box.gapY,true);
  assert.equal(new Set(groups.flatMap(g=>g.points.map(p=>p.id))).size,120);
  for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++)assert.ok(Math.abs(groups[i].x-groups[j].x)>=box.gapX||Math.abs(groups[i].y-groups[j].y)>=box.gapY);
  const isolated=clusterPoints([{id:'a',x:0,y:0},{id:'b',x:250,y:0}],box.gapX,box.gapY,true);assert.equal(isolated.length,2);assert.equal(isolated[0].x,0);
 }
});

test('one click opens complete local groups while national sampled clusters retain their zoom behaviour',()=>{
 assert.equal(immediateClusterChoices(true,8,8),true);assert.equal(immediateClusterChoices(true,2,2),true);
 assert.equal(immediateClusterChoices(false,1000,80),false);assert.equal(immediateClusterChoices(true,8,3),false);assert.equal(immediateClusterChoices(true,1,1),false);
 const points=Array.from({length:1000},(_,i)=>({id:String(i),x:i%100,y:Math.floor(i/100)}));assert.equal(clusterPoints(points).flatMap(g=>g.points).length,1000);
});

function control({tag='button',type='',attrs={},nav=false,more=false,fuel=false,muted=false,disabled=false,active=false,open=false}={}){
 return {getAttribute:k=>attrs[k]??null,hasAttribute:k=>k in attrs,classList:{contains:k=>k==='active'&&active},parentElement:{hasAttribute:k=>k==='open'&&open},
 closest:s=>s==='[data-sound="none"],[inert]'?muted:s==='.fuel-switch'?fuel:s==='nav'?nav:s==='nav,.more-menu'?nav||more:false,
 matches:s=>s===':disabled,[aria-disabled="true"]'?disabled:s.split(',').some(part=>part===tag||part===`input[type="${type}"]`&&tag==='input')};
}
test('semantic sound coverage includes ordinary buttons, navigation, forms and disclosures but excludes passive input',()=>{
 for(const option of [{},{more:true},{nav:true},{attrs:{'data-sound':'station'}},{tag:'summary'},{attrs:{'aria-expanded':'false'}}])assert.ok(interactionCue(control(option)));
 assert.equal(interactionCue(control({nav:true})),'navigation');assert.equal(interactionCue(control({tag:'summary',open:true})),'close');
 for(const type of ['checkbox','radio']){assert.equal(interactionCue(control({tag:'input',type})),null);assert.equal(interactionCue(control({tag:'input',type}),'change'),'pop');}
 const fuelSelect=control({tag:'select',attrs:{'data-sound':'fuel'}});
 assert.equal(interactionCue(fuelSelect),null);assert.equal(interactionCue(fuelSelect,'change'),'fuel');
 assert.equal(interactionCue(control({tag:'select'}),'change'),'pop');
 for(const type of ['range','number','text'])assert.equal(interactionCue(control({tag:'input',type}),'change'),null);
 for(const option of [{muted:true},{disabled:true},{nav:true,active:true},{nav:true,attrs:{'aria-current':'location'}},{fuel:true,attrs:{'aria-pressed':'true'}},{tag:'a'}])assert.equal(interactionCue(control(option)),null);
 assert.equal(interactionCue(control({attrs:{'aria-pressed':'true'}})),'click','Meaningful toggles can turn off');
});

test('delegated duplicates coalesce with explicit sounds; range changes sound only once on release',async()=>{
 const previous={Element:globalThis.Element,HTMLInputElement:globalThis.HTMLInputElement,AudioContext:globalThis.AudioContext};let sources=0,time=1;
 const node=extra=>({connect(){},disconnect(){},...extra}),param=()=>({value:0,cancelScheduledValues(){},setTargetAtTime(){}});
 globalThis.AudioContext=class{state='running';sampleRate=22050;destination={};get currentTime(){return time;}
  createGain(){return node({gain:param()});}createBiquadFilter(){return node({frequency:param(),Q:param()});}createDynamicsCompressor(){return node({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()});}
  createBuffer(_,length,rate){return {duration:length/rate,getChannelData:()=>new Float32Array(length)};}createBufferSource(){return node({start(){sources++;},stop(){}});}
 };
 globalThis.Element=class{constructor(options={}){Object.assign(this,control(options));const closest=this.closest;this.closest=s=>s==='button,a,summary,input,select'?this:closest(s);}};
 globalThis.HTMLInputElement=class extends globalThis.Element{type='range';value='15';disabled=false;};
 try{
  configureSound(true,.15);unlockSound();const button=new globalThis.Element(),event=new Event('click');playSound('save');interactionSound(button,event);interactionSound(button,event);await Promise.resolve();assert.equal(sources,1);
  time+=1;const range=new globalThis.HTMLInputElement({tag:'input',type:'range'});beginRange(range);range.value='20';interactionSound(range,new Event('change'),'change');range.value='30';await Promise.resolve();assert.equal(sources,1);
  finishRange(range);finishRange(range);await Promise.resolve();assert.equal(sources,2);time+=1;beginRange(range);finishRange(range);await Promise.resolve();assert.equal(sources,2);
  configureSound(false,.15);time+=1;interactionSound(button,new Event('click'));await Promise.resolve();assert.equal(sources,2);
 }finally{configureSound(false,.15);Object.assign(globalThis,previous);}
});

test('favicon source is transparent while PWA maskable icon remains separately configured',()=>{
 const svg=readFileSync(new URL('../public/favicon.svg',import.meta.url),'utf8');assert.doesNotMatch(svg,/<rect\b/);assert.match(svg,/fill="url\(#pin\)"/);
 const manifest=JSON.parse(readFileSync(new URL('../public/assets/manifest.webmanifest',import.meta.url),'utf8'));assert.ok(manifest.icons.some(i=>i.purpose==='maskable'));
});

test('new form and icon styling preserves reduced motion, native focus and hover capability boundaries',()=>{
 const css=readFileSync(new URL('../src/advanced.css',import.meta.url),'utf8');
 assert.match(css,/prefers-reduced-motion:reduce/);assert.match(css,/hover:hover.*pointer:fine/);assert.match(css,/forced-colors:active/);assert.match(css,/input\[type=checkbox\]:focus-visible/);
 assert.match(css,/lucide-ellipsis circle:nth-child\(2\)/);assert.match(css,/lucide-gauge path:first-child/);
 const checkbox=css.slice(css.indexOf('input[type=checkbox]'),css.indexOf('input[type=radio]'));assert.doesNotMatch(checkbox,/pointer-events:none|display:none/);
});
