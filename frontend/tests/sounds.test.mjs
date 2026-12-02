import test from 'node:test';
import assert from 'node:assert/strict';
import {configureSound,unlockSound,playSound} from '../src/sounds.ts';

test('original audio is interaction-gated, layered, coalesced and bounded across rapid actions',async()=>{
 let created=0,clock=1;const oscillators=[],sources=[],ramps=[];
 const param=()=>({value:0,setValueAtTime(v,t){this.initial??=v;},exponentialRampToValueAtTime(){},setTargetAtTime(v,t,c){ramps.push([v,t,c]);},cancelScheduledValues(){}});
 const node=(extra={})=>({connect(){},disconnect(){},...extra});
 const source=(extra={})=>{const result=node({stops:[],start(){},stop(t){this.stops.push(t);},...extra});sources.push(result);return result;};
 globalThis.AudioContext=class{
  state='running';destination={};sampleRate=48000;
  constructor(){created++;}get currentTime(){return clock;}
  createOscillator(){const result=source({frequency:param()});oscillators.push(result);return result;}
  createGain(){return node({gain:param()});}createDelay(){return node({delayTime:param()});}
  createStereoPanner(){return node({pan:param()});}createBiquadFilter(){return node({frequency:param(),Q:param()});}
  createBuffer(_,length){return {getChannelData:()=>new Float32Array(length)};}
  createBufferSource(){return source();}
 };
 configureSound(false,.2);playSound('click');await Promise.resolve();assert.equal(created,0);
 configureSound(true,.2);playSound('search');await Promise.resolve();assert.equal(created,0,'Enabling cannot bypass a user gesture');
 unlockSound();playSound('click');playSound('confirmation');playSound('click');await Promise.resolve();
 assert.equal(created,1);assert.equal(oscillators[0].frequency.initial,440,'The semantic confirmation wins over bubbled clicks');
 assert.ok(oscillators.some(o=>o.frequency.initial>1500),'Harmonic layers are present');
 assert.ok(sources.length>oscillators.length,'Filtered transient is present');assert.ok(sources.every(s=>s.stops.length===1),'Every source has a bounded lifetime');
 const count=sources.length;clock+=.01;playSound('error');await Promise.resolve();assert.equal(sources.length,count,'A rapid second event cannot pile up');
 clock+=.10;playSound('click');await Promise.resolve();assert.equal(sources.length,count,'A low-priority cue cannot interrupt a reward');
 clock+=.7;playSound('fuel');await Promise.resolve();assert.ok(sources.length>count);assert.ok(ramps.some(r=>r[0]===0&&r[2]===.008),'Replacing a cue fades its previous bus');
 unlockSound();assert.equal(created,1,'The audio context is reused');
 configureSound(false,.2);const muted=sources.length;playSound('notification');await Promise.resolve();assert.equal(sources.length,muted);
 clock+=1;configureSound(true,.2,true);await Promise.resolve();assert.equal(sources.length,muted,'Startup remains interaction-gated');
 unlockSound();await Promise.resolve();assert.equal(oscillators.at(-12).frequency.initial,146.83,'Optional welcome uses its own signature');
 const welcomed=sources.length;clock+=1;unlockSound();await Promise.resolve();assert.equal(sources.length,welcomed,'Welcome plays only once');
 configureSound(false,.2);
});
