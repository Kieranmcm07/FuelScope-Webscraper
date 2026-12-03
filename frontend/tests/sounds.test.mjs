import test from 'node:test';
import assert from 'node:assert/strict';
import {configureSound,unlockSound,playSound,soundGroups} from '../src/sounds.ts';
import {renderCue} from '../src/soundPalette.ts';
test('all original cues are short, finite, distinct and fade to silence without clipping',()=>{
 const fingerprints=new Set();for(const kind of [...soundGroups.flatMap(g=>g.sounds.map(s=>s[0])),'confirmation','pop']){
  const samples=renderCue(kind,48000);assert.ok(samples.length/48000<.5);assert.equal(samples[0],0);assert.ok(Math.abs(samples.at(-1))<.000001);assert.ok(samples.every(v=>Number.isFinite(v)&&Math.abs(v)<=.5));
  fingerprints.add(samples.length+':'+Array.from(samples.subarray(100,120)).join(','));
 }assert.equal(fingerprints.size,15);
});
test('sound remains opt-in, reuses context/buffers, coalesces bubbled cues and bounds overlap',async()=>{
 let count=0,time=1;const sources=[],buffers=[],fades=[];
 const node=extra=>({connect(){},disconnect(){},...extra});
 const param=()=>({value:0,cancelScheduledValues(){},setTargetAtTime(value,at,smoothing){fades.push([value,at,smoothing]);}});
 globalThis.AudioContext=class{state='running';sampleRate=48000;destination={};constructor(){count++;}get currentTime(){return time;}
 createGain(){return node({gain:param()});}createBiquadFilter(){return node({frequency:param(),Q:param()});}
 createBuffer(_,length,rate){const samples=new Float32Array(length);const buffer={duration:length/rate,getChannelData:()=>samples};buffers.push(buffer);return buffer;}
 createBufferSource(){const source=node({buffer:null,stops:[],start(){},stop(at){this.stops.push(at);}});sources.push(source);return source;}
 };
 configureSound(false,.2);playSound('click');await Promise.resolve();assert.equal(count,0);
 configureSound(true,.2);playSound('search');await Promise.resolve();assert.equal(count,0);
 unlockSound();playSound('click');playSound('confirmation');playSound('click');await Promise.resolve();assert.equal(count,1);assert.equal(sources.length,1);assert.equal(sources[0].buffer.duration,renderCue('confirmation',48000).length/48000);
 time+=.01;playSound('error');await Promise.resolve();assert.equal(sources.length,1);
 time+=.10;playSound('click');await Promise.resolve();assert.equal(sources.length,1);
 time+=.7;playSound('fuel');await Promise.resolve();assert.equal(sources.length,2);assert.ok(fades.some(f=>f[0]===0));assert.ok(sources.every(s=>s.stops.length));
 time+=.7;playSound('fuel');await Promise.resolve();assert.equal(buffers.length,2,'Same cue reuses its generated buffer');
 configureSound(false,.2);playSound('notification');await Promise.resolve();assert.equal(sources.length,3);
 time+=1;configureSound(true,.2,true);await Promise.resolve();assert.equal(sources.length,3);unlockSound();await Promise.resolve();assert.equal(sources.length,4);
 time+=1;unlockSound();await Promise.resolve();assert.equal(count,1);assert.equal(sources.length,4);configureSound(false,.2);
});
