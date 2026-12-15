import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {attachAndroid} from '../src/platform.ts';
import {controlHaptic,haptic,hapticSnapshot,setHapticForeground,supportsHaptics} from '../src/haptics.ts';
import {defaults,readSettings} from '../src/settings.ts';
import {createBackup,parseBackup} from '../src/personalBackup.ts';

const storage=value=>({getItem:key=>key==='fuelscope-settings'?JSON.stringify(value):null});
const tick=()=>new Promise(r=>setTimeout(r,0));
const control=(action,disabled=false,select=false)=>({
 matches:s=>s==='select'?select:s.startsWith(':disabled')?disabled:false,
 closest:()=>null,getAttribute:key=>key==='data-haptic'?action:null
});

test('existing preferences and v1 personal backups retain mute and default new fields safely',()=>{
 const legacy={...defaults,volume:.18,haptics:true};
 for(const k of ['hapticPreset','hapticInteractions','hapticConfirmations'])delete legacy[k];
 const next=readSettings(storage(legacy));
 assert.deepEqual([next.sound,next.haptics,next.hapticPreset,next.hapticInteractions,next.volume],[false,true,'medium',true,.18]);
 const backup=createBackup(storage({...next,hapticPreset:'stronger',hapticInteractions:false}));
 assert.equal(parseBackup(JSON.stringify(backup)).data.settings.hapticInteractions,false);
 backup.data.settings=legacy;
 assert.equal(parseBackup(JSON.stringify(backup)).data.settings.volume,.18);
 backup.data.settings.hapticPreset='unknown';
 assert.throws(()=>parseBackup(JSON.stringify(backup)));
});

test('native feedback does not require browser activation, respects categories, deduplicates and never retries OS blocks',async t=>{
 const nav=Object.getOwnPropertyDescriptor(globalThis,'navigator');
 let time=10000;const real=Date.now;Date.now=()=>time;
 t.after(()=>{Date.now=real;delete globalThis.localStorage;attachAndroid(undefined);setHapticForeground(true);
   if(nav)Object.defineProperty(globalThis,'navigator',nav);else delete globalThis.navigator;});
 const native=[],web=[];
 const device={maxTouchPoints:1,userActivation:{isActive:false,hasBeenActive:false},vibrate:ms=>{web.push(ms);return true;}};
 Object.defineProperty(globalThis,'navigator',{value:device,configurable:true});
 const prefs={...defaults,haptics:true,hapticPreset:'stronger'};
 globalThis.localStorage=storage(prefs);
 attachAndroid({pulse:async ms=>{native.push(ms);return 'requested';}});
 const click={isTrusted:true};
 controlHaptic(control('station'),click,'click');haptic();await tick();
 assert.deepEqual(native,[48]);assert.deepEqual(web,[]);
 time+=500;controlHaptic(control('station'),click,'click');
 controlHaptic(control('fuel',true),{isTrusted:true},'click');
 controlHaptic(control('fuel'),{isTrusted:false},'click');
 controlHaptic(control('fuel',false,true),{isTrusted:true},'click');
 assert.equal(native.length,1);
 controlHaptic(control('fuel',false,true),{isTrusted:true},'change');
 assert.equal(native.length,2);
 time+=500;prefs.hapticInteractions=false;haptic('interaction');assert.equal(native.length,2);
 prefs.hapticConfirmations=false;haptic('warning');haptic();assert.equal(native.length,2);
 prefs.haptics=false;haptic('test','subtle');await tick();assert.deepEqual(native,[48,48,18]);
 time+=500;setHapticForeground(false);haptic('test');assert.equal(native.length,3);
 setHapticForeground(true);device.userActivation.hasBeenActive=true;
 attachAndroid({pulse:async()=>'disabled'});haptic('test');await tick();
 assert.match(hapticSnapshot().status,/disabled/);assert.deepEqual(web,[]);
 time+=500;attachAndroid({pulse:async()=>{throw Error('private data');}});
 haptic('test');await tick();assert.deepEqual(web,[48]);
 assert.equal(hapticSnapshot().nativeErrors,1);assert.doesNotMatch(JSON.stringify(hapticSnapshot()),/private data/);
 time+=500;attachAndroid(undefined);device.userActivation.hasBeenActive=false;haptic('test');assert.equal(web.length,1);
 time+=500;device.userActivation.hasBeenActive=true;device.vibrate=()=>false;
 haptic('test');assert.match(hapticSnapshot().status,/rejected/);
 time+=500;delete device.vibrate;assert.equal(supportsHaptics(),false);
 haptic('test');assert.match(hapticSnapshot().status,/unavailable/);
});

test('Windows launcher finds a real JDK 21 despite an incompatible JAVA_HOME, without changing the parent', {skip:process.platform!=='win32'}, t=>{
 const cwd=fileURLToPath(new URL('../../',import.meta.url));
 const old=process.env.JAVA_HOME;
 const wrong=process.env.ProgramFiles+'\\Android\\Android Studio\\jbr';
 const run=home=>execFileSync('cmd.exe',['/d','/c','build-android.bat --check'],{cwd,env:{...process.env,JAVA_HOME:home},encoding:'utf8'});
 let out;
 try{out=run(wrong);}catch(error){
   if(error.stdout?.includes('Missing Android SDK')||error.stdout?.includes('No compatible Java compiler')&&!existsSync(process.env.ProgramFiles+'\\Eclipse Adoptium'))return t.skip('Android development toolchain unavailable');
   throw error;
 }
 const chosen=out.match(/Selected JDK 21: "(.+)"/)?.[1];
 assert.ok(chosen);
 assert.match(execFileSync(chosen+'\\bin\\javac.exe',['-version'],{encoding:'utf8'}),/^javac 21[.\s]/);
 assert.ok(run(chosen).includes(chosen));assert.equal(process.env.JAVA_HOME,old);
});
