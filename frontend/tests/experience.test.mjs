import test from 'node:test';
import assert from 'node:assert/strict';
import {offerWelcome} from '../src/welcome.ts';
import {readSettings,saveSettings} from '../src/settings.ts';
import {cueLevel} from '../src/sounds.ts';

function storage(initial={}){const map=new Map(Object.entries(initial));return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};}
test('welcome is offered once, skips returning visitors and never interrupts email links',()=>{
 const store=storage();assert.equal(offerWelcome(store),true);assert.equal(offerWelcome(store),false);
 for(const key of ['fuelscope-settings','fuelscope-favourites','fuelscope-filters'])assert.equal(offerWelcome(storage({[key]:'{}'})),false);
 const email=storage();assert.equal(offerWelcome(email,'?verify=example'),false);assert.equal(email.getItem('fuelscope-welcome-seen'),null);
 assert.equal(offerWelcome({getItem(){throw Error('blocked');},setItem(){}}),false);
});
test('animation preference migrates without changing existing sound or theme choices',()=>{
 const store=storage({'fuelscope-settings':JSON.stringify({appearance:'amoled',volume:.17,sound:true})});
 const original=readSettings(store);assert.equal(original.animations,true);
 saveSettings({...original,animations:false},store);const saved=readSettings(store);
 assert.equal(saved.animations,false);assert.equal(saved.appearance,'amoled');assert.equal(saved.volume,.17);assert.equal(saved.sound,true);
});
test('desktop interaction gain is restrained while touch, alerts and preview calibration remain separate',()=>{
 assert.equal(cueLevel('click',false),.36);assert.equal(cueLevel('click',true),.45);
 for(const cue of ['notification','drop','error','save'])assert.equal(cueLevel(cue,false),cueLevel(cue,true));
});
