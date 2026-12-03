import test from 'node:test';
import assert from 'node:assert/strict';
import {readSettings,saveSettings} from '../src/settings.ts';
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
