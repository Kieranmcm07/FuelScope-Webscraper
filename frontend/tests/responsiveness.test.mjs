import test from 'node:test';
import assert from 'node:assert/strict';
import {createRefreshClock,reuseRecords,olderSnapshot} from '../src/refresh.ts';
import {createDismissTimer,messageDuration} from '../src/dismissTimer.ts';
import {cameraChanged,markerKey,missingMapImage,zoomStep} from '../src/mapPerformance.ts';
function timers(){let now=0,id=0;const jobs=new Map();return {now:()=>now,set:(fn,ms)=>{jobs.set(++id,{fn,at:now+ms});return id;},clear:i=>jobs.delete(i),advance(ms){now+=ms;for(const [id,job] of [...jobs])if(job.at<=now){jobs.delete(id);job.fn();}},jobs};}
test('one refresh clock serves all readers, skips hidden/offline time and recovers immediately without event bursts',()=>{
 let now=0,online=true,interval,starts=0,stops=0;const win=new EventTarget(),doc=new EventTarget();doc.hidden=false;
 const subscribe=createRefreshClock({window:win,document:doc,online:()=>online,now:()=>now,setInterval(fn,ms){assert.equal(ms,60000);starts++;interval=fn;return 1;},clearInterval(){stops++;}});
 let search=0,board=0;const offSearch=subscribe(()=>search++),offBoard=subscribe(()=>board++);assert.equal(starts,1);
 now=60000;interval();assert.equal(search,1);assert.equal(board,1);
 doc.hidden=true;now+=60000;interval();assert.equal(search,1);
 doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(search,2);
 win.dispatchEvent(new Event('online'));assert.equal(search,2,'Back-to-back recovery events coalesce');
 online=false;now+=60000;interval();assert.equal(search,2);online=true;win.dispatchEvent(new Event('online'));assert.equal(search,3);
 offSearch();assert.equal(stops,0);offBoard();assert.equal(stops,1);now+=60000;win.dispatchEvent(new Event('online'));assert.equal(board,3,'Listeners removed');
});
test('same snapshot retains station references, a price change replaces only that record, and older snapshots are rejected',()=>{
 const old=[{id:'a',price:140,prices:[{fuel:'E10',price:140}]},{id:'b',price:150,prices:[]}];
 assert.equal(reuseRecords(old,structuredClone(old)),old);
 const next=structuredClone(old);next[1].price=149;const result=reuseRecords(old,next);assert.equal(result[0],old[0]);assert.notEqual(result[1],old[1]);assert.equal(result[1].price,149);
 assert.equal(olderSnapshot('2026-12-03T12:00:00Z','2026-12-03T11:55:00Z'),true);assert.equal(olderSnapshot('2026-12-03T12:00:00Z',null),true);assert.equal(olderSnapshot(null,'2026-12-03T12:00:00Z'),false);
});
test('toast duration, hover/focus pause, one exit, manual dismissal and cleanup',()=>{
 const t=timers();let exits=0,finished=0;const clock=createDismissTimer(messageDuration.warning,()=>exits++,()=>finished++,t);
 t.advance(2000);clock.pause('hover');clock.pause('focus');t.advance(9000);assert.equal(exits,0);clock.resume('hover');t.advance(9000);assert.equal(exits,0);clock.resume('focus');t.advance(3500);assert.equal(exits,1);assert.equal(finished,0);
 clock.dismiss();t.advance(180);assert.equal(finished,1);clock.dispose();assert.equal(t.jobs.size,0);
 const second=createDismissTimer(4000,()=>exits++,()=>finished++,t,0);second.dismiss();t.advance(0);assert.equal(finished,2);second.dispose();
 const third=createDismissTimer(3000,()=>exits++,()=>finished++,t);third.dispose();t.advance(5000);assert.equal(finished,2);
});
test('map camera no-op, stable marker keys, converging fractional zoom and v6 missing-image handling',()=>{
 const view={lat:55,lng:-3,zoom:6};assert.equal(cameraChanged(view,{...view}),false);assert.equal(cameraChanged(view,{...view,zoom:6.1}),true);
 const group={id:'mutable',station:null,members:[{id:'a'},{id:'b'}]};assert.equal(markerKey(group),markerKey({...group,id:'other',members:[...group.members].reverse()}));
 let zoom=6;for(let i=0;i<60;i++){const next=zoomStep(zoom,7,16);assert.ok(next>=zoom&&next<=7);zoom=next;}assert.equal(zoom,7);
 assert.equal(missingMapImage('wood-pattern').data.some(Boolean),true);assert.equal(missingMapImage('circle-11').data.some(Boolean),true);assert.equal(missingMapImage('unrecognised-important-icon'),null);
});
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {compatibleViewport} from '../src/refresh.ts';
test('viewport-only movement retains results but fuel or area changes cannot reuse incompatible data',()=>{
 assert.equal(compatibleViewport('/browse?fuel=E10&west=-3','/browse?fuel=E10&west=-4'),true);
 assert.equal(compatibleViewport('/browse?fuel=E10','/browse?fuel=E5'),false);
 assert.equal(compatibleViewport('/stations?fuel=E10&radius=5','/stations?fuel=E10&radius=10'),false);
});
test('pre-paint theme bootstrap migrates saved themes under a self-only script policy',()=>{
 const script=readFileSync(new URL('../public/theme-init.js',import.meta.url),'utf8');
 for(const [stored,wanted] of [['dark','dark'],['midnight','dark'],['graphite','dark'],['forest','forest'],['ember','sunset'],['purple','aurora'],['amoled','amoled'],['invalid','dark']]){
  const root={dataset:{},style:{}},meta={setAttribute(){}};
  vm.runInNewContext(script,{document:{documentElement:root,querySelector:()=>meta},localStorage:{getItem:()=>JSON.stringify({appearance:stored})},matchMedia:()=>({matches:true})});assert.equal(root.dataset.mode,wanted);assert.ok(root.style.backgroundColor);
 }
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');assert.ok(html.indexOf('/theme-init.js')<html.indexOf('</head>'));
 const csp=readFileSync(new URL('../public/_headers',import.meta.url),'utf8');assert.ok(csp.includes("script-src 'self';"));
});
test('all curated palettes meet 4.5:1 text and muted text contrast on main surfaces',()=>{
 const css=readFileSync(new URL('../src/themes.css',import.meta.url),'utf8');
 const luminance=h=>{const v=h.length===3?h.split('').map(c=>c+c).join(''):h;return [0,2,4].map(i=>parseInt(v.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);};
 for(const [,theme,body] of css.matchAll(/data-mode="([a-z]+)"\]\s*\{([^}]+)/g)){
  const colors=Object.fromEntries([...body.matchAll(/--([a-z-]+):#([a-f0-9]{3,6})[;}]/g)].map(m=>[m[1],m[2]]));
  for(const fg of ['text','muted','blue'])for(const bg of ['surface','subtle']){const a=luminance(colors[fg]),b=luminance(colors[bg]),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);assert.ok(ratio>=4.5,`${theme} ${fg} on ${bg}: ${ratio}`);}
 }
});

test('polls reuse equivalent nested records while detecting opening times, warnings and stale dates',()=>{
 const old=[{id:'one',hours:{days:['Sat','Sun']},price_warning:null,latitude:51}];
 assert.equal(reuseRecords(old,[{price_warning:null,latitude:51,hours:{days:['Sat','Sun']},id:'one'}]),old);
 for(const change of [{hours:{days:['Sat']}},{hours:{days:['Sun','Sat']}},{price_warning:true},{latitude:52},{hours:null}]){
   const fresh={...old[0],...change};
   assert.equal(reuseRecords(old,[fresh])[0],fresh);
 }
 assert.equal(olderSnapshot('2026-12-12T14:00:00Z','malformed'),true);
});
