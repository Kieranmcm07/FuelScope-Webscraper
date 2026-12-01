import test from 'node:test';
import assert from 'node:assert/strict';
import {configureSound,unlockSound,playSound} from '../src/sounds.ts';
test('semantic audio is opt-in and merges bubbled handlers into one highest-priority sound',async()=>{
 let created=0,voices=0;
 const param={setValueAtTime(){},exponentialRampToValueAtTime(){}};
 globalThis.AudioContext=class{currentTime=1;state='running';destination={};constructor(){created++;}createOscillator(){voices++;return {frequency:param,connect(){},disconnect(){},start(){},stop(){}};}createGain(){return {gain:param,connect(){},disconnect(){}};}createBiquadFilter(){return {frequency:{value:0},connect(){},disconnect(){}};}};
 configureSound(false,.2);playSound('click');await Promise.resolve();assert.equal(created,0);
 configureSound(true,.2);unlockSound();playSound('click');playSound('confirmation');playSound('click');await Promise.resolve();assert.equal(created,1);assert.equal(voices,3);
 configureSound(false,.2);playSound('notification');await Promise.resolve();assert.equal(voices,3);
});
