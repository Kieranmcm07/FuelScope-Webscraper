import test from 'node:test';
import assert from 'node:assert/strict';
import {readSettings,saveSettings,initialSoundVolume} from '../src/settings.ts';
test('curated themes migrate legacy purple while preserving mute, volume and fill preferences',()=>{
 let raw=JSON.stringify({appearance:'purple',sound:false,volume:.37,litres:45,mapStyle:'street'});
 const store={getItem:()=>raw,setItem:(_,v)=>{raw=v;}};const settings=readSettings(store);
 assert.equal(settings.appearance,'aurora');assert.equal(settings.sound,false);assert.equal(settings.volume,.37);assert.equal(settings.litres,45);assert.equal(settings.mapStyle,'street');assert.equal(settings.startupSound,false);
 saveSettings({...settings,startupSound:true},store);assert.equal(readSettings(store).startupSound,true);
});

test('sound-category migration keeps old master mute and volume; new switches persist independently',()=>{
 let raw=JSON.stringify({sound:false,volume:.17});const store={getItem:()=>raw,setItem:(_,value)=>{raw=value;}};
 const old=readSettings(store);assert.equal(old.sound,false);assert.equal(old.volume,.17);assert.equal(old.interactionSounds,true);assert.equal(old.notificationSounds,true);
 saveSettings({...old,sound:true,interactionSounds:false,notificationSounds:true},store);
 const next=readSettings(store);assert.equal(next.sound,true);assert.equal(next.interactionSounds,false);assert.equal(next.notificationSounds,true);assert.equal(next.volume,.17);
});

test('new-user volume is 15 percent desktop or 30 percent coarse-pointer mobile; explicit volume wins',()=>{
 const original=globalThis.matchMedia;
 try{for(const mobile of [false,true]){globalThis.matchMedia=()=>({matches:mobile});const store={getItem:()=>null};assert.equal(initialSoundVolume(),mobile?.3:.15);assert.equal(readSettings(store).volume,mobile?.3:.15);assert.equal(readSettings(store).sound,false);assert.equal(readSettings(store).startupSound,false);for(const volume of [0,.17,.25,.8])assert.equal(readSettings({getItem:()=>JSON.stringify({volume})}).volume,volume);}}
 finally{globalThis.matchMedia=original;}
});
