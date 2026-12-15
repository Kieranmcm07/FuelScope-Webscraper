import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {androidOrigin,attachAndroid,backAction,getCurrentPosition,externalUrl,installation,isPackagedAndroid,openExternal,websiteOrigin} from '../src/platform.ts';
import {createRefreshClock} from '../src/refresh.ts';
import {haptic} from '../src/haptics.ts';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const config=JSON.parse(read('capacitor.config.json'));

test('Android uses an exact local HTTPS origin and packaged files without server navigation or insecure fallback',()=>{
  const origin=config.server.androidScheme+'://'+config.server.hostname;
  assert.equal(origin,androidOrigin);
  assert.equal(isPackagedAndroid('android',origin),true);
  assert.equal(isPackagedAndroid('web',origin),false);
  assert.equal(isPackagedAndroid('android',origin+'.example.org'),false);
  assert.equal(config.webDir,'dist-android');
  assert.equal(config.server.url,undefined);
  assert.equal(config.server.allowNavigation,undefined);
  assert.equal(config.server.cleartext,false);
  assert.equal(config.android.allowMixedContent,false);
  const manifest=read('android/app/src/main/AndroidManifest.xml');
  assert.match(manifest,/allowBackup="false"/);
  assert.match(manifest,/usesCleartextTraffic="false"/);
  assert.doesNotMatch(manifest,/ACCESS_BACKGROUND_LOCATION|CAMERA|AD_ID|READ_EXTERNAL_STORAGE/);
  const rules=read('android/app/src/main/res/xml/data_extraction_rules.xml');
  for(const mode of ['cloud-backup','device-transfer'])assert.ok(rules.split('<'+mode+'>')[1].split('</'+mode+'>')[0].includes('domain="root" path="."'));
});

test('Back dismisses confirmations before traversing panels and minimizes at the root',()=>{
  assert.equal(backAction(true,false,2,true),'cancel');
  assert.equal(backAction(false,false,2,false),'back');
  assert.equal(backAction(false,true,0,false),'fullscreen');
  assert.equal(backAction(false,false,0,false),'minimize');
});

test('Native return, visibility and online events coalesce and dispose together',()=>{
  let now=0,calls=0,online=false;
  const doc=new EventTarget(),win=new EventTarget();
  doc.hidden=false;
  const subscribe=createRefreshClock({document:doc,window:win,online:()=>online,now:()=>now,setInterval:()=>1,clearInterval:()=>{}});
  const off=subscribe(()=>calls++);
  subscribe.tick();
  assert.equal(calls,0);
  online=true;doc.hidden=true;subscribe.tick();
  assert.equal(calls,0);
  doc.hidden=false;win.dispatchEvent(new Event('online'));subscribe.tick();doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(calls,1);
  now+=10000;subscribe.tick();assert.equal(calls,2);
  off();now+=60000;subscribe.tick();assert.equal(calls,2);
});

test('Install guidance is voluntary and standalone or packaged launches do not register another PWA',()=>{
  assert.match(installation('Android',false),/Chrome/);
  assert.match(installation('iPhone',false),/Safari/);
  assert.match(installation('Windows',false),/desktop/);
  assert.equal(installation('iPhone',true),'');
  assert.match(read('src/main.tsx'),/MODE!=='android' && import.meta.env.PROD && 'serviceWorker'/);
  const manifest=JSON.parse(read('public/assets/manifest.webmanifest'));
  assert.equal(manifest.start_url,'/');
  assert.equal(manifest.display,'standalone');
  assert.ok(manifest.icons.some(i=>i.purpose==='maskable'));
  for(const icon of manifest.icons)assert.ok(read('public'+icon.src).length>0);
});

test('Native location errors use existing manual fallback codes, share links use the public site and only HTTPS opens',async()=>{
  let code,opened;
  attachAndroid({position:async()=>{throw {code}},open:async({url})=>{opened=url}});
  try{
    for(const [native,expected] of [['0003',1],['0009',1],['0010',3],['0007',2]]){
      code='OS-PLUG-GLOC-'+native;
      assert.equal(await new Promise((ok,fail)=>getCurrentPosition(fail,e=>ok(e.code),{timeout:5000})),expected);
    }
    assert.equal(websiteOrigin(),'https://fuelscope-webscraper.pages.dev');
    for(const url of [androidOrigin,'http://example.org','file:///x','javascript:void(0)','https://user@example.org','bad'])assert.equal(externalUrl(url),undefined);
    openExternal('https://www.google.com/maps/dir/?api=1');
    assert.equal(opened,'https://www.google.com/maps/dir/?api=1');
  }finally{attachAndroid(undefined);}
});

test('Opt-in native haptic failure falls back once even on rapid taps',async()=>{
  const saved=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  const calls=[];
  globalThis.localStorage={getItem:()=>JSON.stringify({haptics:true})};
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{vibrate:ms=>calls.push(ms)}});
  attachAndroid({pulse:async()=>{throw Error('Unavailable')}});
  try{
    haptic();haptic();await Promise.resolve();
    assert.deepEqual(calls,[32]);
  }finally{
    attachAndroid(undefined);delete globalThis.localStorage;
    if(saved)Object.defineProperty(globalThis,'navigator',saved);else delete globalThis.navigator;
  }
});

test('File exports require a local picker and imports retain the existing GPX and backup validators',()=>{
  const actions=read('android/app/src/main/java/uk/fuelscope/app/FuelScopeActions.java');
  assert.match(actions,/ACTION_CREATE_DOCUMENT/);
  assert.match(actions,/EXTRA_LOCAL_ONLY, true/);
  for (const kind of ['csv','json','png'])assert.ok(actions.includes('case "'+kind+'"'));
  assert.match(read('src/components/PersonalDataPanel.tsx'),/parseBackup\(await file.text\(\)\)/);
  assert.match(read('src/components/JourneyPlanner.tsx'),/importGPX\(file/);
  assert.match(read('src/components/SavingsTracker.tsx'),/kind:'csv',content:refuelCsv\(stats.records\)/);
});
