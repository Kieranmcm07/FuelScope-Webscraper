import test from 'node:test';
import assert from 'node:assert/strict';
import {readSettings,saveSettings} from '../src/settings.ts';
test('curated themes migrate legacy purple while preserving mute, volume and fill preferences',()=>{
 let raw=JSON.stringify({appearance:'purple',sound:false,volume:.37,litres:45,mapStyle:'street'});
 const store={getItem:()=>raw,setItem:(_,v)=>{raw=v;}};const settings=readSettings(store);
 assert.equal(settings.appearance,'aurora');assert.equal(settings.sound,false);assert.equal(settings.volume,.37);assert.equal(settings.litres,45);assert.equal(settings.mapStyle,'street');assert.equal(settings.startupSound,false);
 saveSettings({...settings,startupSound:true},store);assert.equal(readSettings(store).startupSound,true);
});
