import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {appearanceOptions,readSettings,saveSettings,effectiveAppearance} from '../src/settings.ts';
import {installAmbientVisibility,toolbarVisualFits} from '../src/ambientMotion.ts';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
test('all eight palettes persist; bootstrap agrees with migration before first paint',()=>{
 assert.equal(Object.keys(appearanceOptions).length,9);
 const script=read('../public/theme-init.js');
 for(const saved of [...Object.keys(appearanceOptions),'purple','graphite','midnight','pearl','british-racing','ember','invalid']){
  let data=JSON.stringify({appearance:saved,volume:.22,animations:false,mapStyle:'street',sound:false});
  const store={getItem:()=>data,setItem:(k,v)=>data=v},settings=readSettings(store);
  saveSettings(settings,store);assert.deepEqual(readSettings(store),settings);
  const root={dataset:{},style:{}};
  vm.runInNewContext(script,{document:{documentElement:root,querySelector:()=>({setAttribute(){}})},localStorage:{getItem:()=>JSON.stringify({appearance:saved,animations:false})},matchMedia:()=>({matches:true})});
  assert.equal(root.dataset.mode,effectiveAppearance(settings.appearance,true));
  assert.equal(root.dataset.animations,'off');assert.equal(settings.volume,.22);assert.equal(settings.sound,false);assert.equal(settings.mapStyle,'street');
 }
});

test('ambient visibility uses one listener, resumes correctly and cleans up',()=>{
 const listeners=new Map(),doc={hidden:false,documentElement:{dataset:{}},addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:k=>listeners.delete(k)};
 const stop=installAmbientVisibility(doc);assert.equal(doc.documentElement.dataset.pageVisible,'true');assert.equal(listeners.size,1);
 doc.hidden=true;listeners.get('visibilitychange')();assert.equal(doc.documentElement.dataset.pageVisible,'false');
 doc.hidden=false;listeners.get('visibilitychange')();assert.equal(doc.documentElement.dataset.pageVisible,'true');
 stop();assert.equal(listeners.size,0);assert.equal(doc.documentElement.dataset.pageVisible,undefined);
});

test('decoration never competes with narrow controls; mobile widths and crowded desktop stay clear',()=>{
 for(const width of [320,360,390,412,768,1024,1200])assert.equal(toolbarVisualFits(width,500),false);
 assert.equal(toolbarVisualFits(1280,219),false);assert.equal(toolbarVisualFits(1920,400),true);
 const component=read('../src/components/ToolbarDrive.tsx'),css=read('../src/advanced.css');
 assert.match(component,/aria-hidden="true"/);assert.match(component,/focusable="false"/);
 assert.match(component,/observer.disconnect\(\)/);assert.match(component,/cancelAnimationFrame\(frame\)/);
 assert.match(css,/\.toolbar-drive\{[^}]*pointer-events:none;overflow:hidden/);
 assert.match(css,/@media\(max-width:1200px\)\{\.toolbar-drive.drive-visible\{display:none\}/);
 assert.doesNotMatch(component,/<image|https?:|\.gif/);
});

test('motion settings disable ambient effects and selection reveal is not hover-only',()=>{
 const css=read('../src/motion.css');
 assert.match(css,/label.chosen \.theme-preview:after\{animation:theme-choice-reveal/);
 assert.match(css,/data-page-visible=false[^\n]+animation-play-state:paused!important/);
 assert.match(css,/data-animations=off[^\n]+animation:none!important/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.energy-track/);
 assert.match(css,/label:has\(input:focus-visible\)/);
 assert.doesNotMatch(css,/@keyframes ambient-[^{]+\{[^\n]*(?:filter:|box-shadow:|width:)/);
 const creator=read('../src/components/CreatorLink.tsx');
 assert.match(creator,/github.com\/Kieranmcm07/);assert.doesNotMatch(creator,/creator-car|<svg/);
});

test('pure black AMOLED and all eight distinct materials are defined locally',()=>{
 const css=read('../src/themes.css');
 const modes=[...css.matchAll(/data-mode="([a-z]+)"\]\{([^}]+)/g)];assert.equal(modes.length,8);
 const surfaces=new Set();
 for(const [,mode,body] of modes){
  assert.match(body,/--ambient-a:#[a-f0-9]+/);assert.match(body,/--ambient-b:#[a-f0-9]+/);
  const surface=body.match(/--surface:([^;]+)/)[1];surfaces.add(surface);
  if(mode==='amoled'){assert.equal(surface,'#000000');assert.match(body,/--bg:#000000/);assert.match(body,/--surface-wash:none/);}
 }
 assert.equal(surfaces.size,8);
});

test('theme actions and elevated surfaces preserve readable text contrast',()=>{
 const luminance=hex=>{const h=hex.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((a,n,i)=>a+n*[.2126,.7152,.0722][i],0);};
 const contrast=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
 for(const [,name,body] of read('../src/themes.css').matchAll(/data-mode="([a-z]+)"\]\{([^}]+)/g)){
  const colors=Object.fromEntries([...body.matchAll(/--([a-z-]+):(#[a-f0-9]{6});/g)].map(m=>[m[1],m[2]]));
  for(const action of ['action','action-hover'])assert.ok(contrast('#ffffff',colors[action])>=4.5,`${name} ${action}`);
  for(const text of ['text','muted'])for(const surface of ['bg','elevated'])assert.ok(contrast(colors[text],colors[surface])>=4.5,`${name} ${text}/${surface}`);
 }
});
