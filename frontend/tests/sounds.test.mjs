import {loadPalette} from '../src/soundPalette.ts';
import {readFileSync as readAudio} from 'node:fs';
await loadPalette(async()=>Uint8Array.from(readAudio(new URL('../src/audio/controls.wav',import.meta.url))).buffer);
﻿import test from 'node:test';
import assert from 'node:assert/strict';
import {configureSound,unlockSound,playSound,previewSound,soundGroups,soundCategory,cueLevel} from '../src/sounds.ts';
import {cueSamples,clips,sampleRate} from '../src/soundPalette.ts';
test('all local clips are short, finite, credited, distinct and fade to silence without clipping',()=>{
 const fingerprints=new Set();const previews=soundGroups.flatMap(g=>g.sounds.map(s=>s[0]));
 assert.deepEqual(previews.sort(),Object.keys(clips).sort());
 for(const kind of previews){
  const samples=cueSamples(kind);assert.ok(samples.length/sampleRate<.5);assert.equal(samples[0],0);assert.ok(Math.abs(samples.at(-1))<.000001);assert.ok(samples.every(v=>Number.isFinite(v)&&Math.abs(v)<=.761));
  fingerprints.add(samples.length+':'+Array.from(samples.subarray(100,120)).join(','));
 }assert.equal(fingerprints.size,13);
 const credits=readAudio(new URL('../src/audio/AUDIO_CREDITS.md',import.meta.url),'utf8');
 assert.equal((credits.match(/\.(?:wav|ogg) \|/g)??[]).length,13);
 assert.match(credits,/CC0 1.0/);
});
test('sound remains opt-in, reuses context/buffers, coalesces bubbled cues and bounds overlap',async()=>{
 let count=0,time=1;const sources=[],buffers=[],fades=[],gains=[];
 const node=extra=>({connect(){},disconnect(){},...extra});
 const param=()=>({value:0,cancelScheduledValues(){},setTargetAtTime(value,at,smoothing){fades.push([value,at,smoothing]);}});
 globalThis.AudioContext=class{state='running';sampleRate=48000;destination={};constructor(){count++;}get currentTime(){return time;}
 createDynamicsCompressor(){return node({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()});}
 createGain(){const gain=param();gains.push(gain);return node({gain});}createBiquadFilter(){return node({frequency:param(),Q:param()});}
 createBuffer(_,length,rate){const samples=new Float32Array(length);const buffer={duration:length/rate,getChannelData:()=>samples};buffers.push(buffer);return buffer;}
 createBufferSource(){const source=node({buffer:null,stops:[],start(){},stop(at){this.stops.push(at);}});sources.push(source);return source;}
 };
 configureSound(false,.2);playSound('click');await Promise.resolve();assert.equal(count,0);
 configureSound(true,.2);playSound('search');await Promise.resolve();assert.equal(count,0);
 unlockSound();playSound('click');playSound('confirmation');playSound('click');await Promise.resolve();assert.equal(count,1);assert.equal(sources.length,1);assert.equal(sources[0].buffer.duration,cueSamples('confirmation').length/sampleRate);
 time+=.01;playSound('error');await Promise.resolve();assert.equal(sources.length,1);
 time+=.10;playSound('click');await Promise.resolve();assert.equal(sources.length,1);
 time+=.7;playSound('fuel');await Promise.resolve();assert.equal(sources.length,2);assert.ok(fades.some(f=>f[0]===0));assert.ok(sources.every(s=>s.stops.length));
 time+=.7;playSound('fuel');await Promise.resolve();assert.equal(buffers.length,2,'Same cue reuses its local buffer');
 configureSound(false,.2);playSound('notification');await Promise.resolve();assert.equal(sources.length,3);
 time+=1;configureSound(true,.2,true);await Promise.resolve();assert.equal(sources.length,3);unlockSound();await Promise.resolve();assert.equal(sources.length,4);
 time+=1;unlockSound();await Promise.resolve();assert.equal(count,1);assert.equal(sources.length,4);configureSound(false,.2);
 time+=1;previewSound('save',.3);await Promise.resolve();assert.equal(sources.length,5,'Explicit preview works without enabling preferences');assert.equal(gains.at(-1).value,.3*cueLevel('save'));
 time+=1;playSound('click');await Promise.resolve();assert.equal(sources.length,5,'Preview does not enable sounds');
 configureSound(true,.3,false,false,true);time+=1;playSound('click');await Promise.resolve();assert.equal(sources.length,5);
 playSound('notification');await Promise.resolve();assert.equal(sources.length,6);
 configureSound(true,.3,false,true,false);time+=1;playSound('drop');await Promise.resolve();assert.equal(sources.length,6);
 playSound('station');await Promise.resolve();assert.equal(sources.length,7);assert.equal(gains.at(-1).value,.3*cueLevel('station'));time+=1;previewSound('station',.3);await Promise.resolve();assert.equal(gains.at(-1).value,.3*cueLevel('station'),'Preview and playback use exactly the same calibrated gain');configureSound(false,.2);
});

test('notification categories are independent of interactions',()=>{
 for(const sound of ['notification','drop','update','recovery'])assert.equal(soundCategory(sound),'notification');
 for(const sound of ['click','station','save','remove','navigation','warning','error'])assert.equal(soundCategory(sound),'interaction');
});
test('recordings have useful energy, headroom and contiguous indexed samples',()=>{
 let frames=0;
 for(const clip of new Set(Object.values(clips))){
  const samples=cueSamples(Object.keys(clips).find(k=>clips[k]===clip));
  const peak=Math.max(...samples.map(Math.abs)),rms=Math.sqrt(samples.reduce((sum,v)=>sum+v*v,0)/samples.length);
  assert.ok(peak>.2&&peak<=.731&&rms>.025&&rms<.35,clip);
  frames+=samples.length;
 }
 assert.equal(44+frames*2,readAudio(new URL('../src/audio/controls.wav',import.meta.url)).length);
});
test('one shared load, safe failure and retry on missing or malformed WAV',async()=>{
 const palette=await import('../src/soundPalette.ts?retry');
 let requests=0;
 const bad=async()=>{requests++;return new ArrayBuffer(44);};
 const first=palette.loadPalette(bad);
 assert.equal(first,palette.loadPalette(bad));
 await assert.rejects(first,/Invalid feedback/);
 assert.equal(requests,1);
 assert.equal(palette.paletteReady(),false);
 await palette.loadPalette(async()=>Uint8Array.from(readAudio(new URL('../src/audio/controls.wav',import.meta.url))).buffer);
 assert.equal(palette.paletteReady(),true);
});
test('a suspended mobile context waits for resume, and muting cancels queued playback',async()=>{
 const audio=await import('../src/sounds.ts?resume-regression');let resolve,ctx,started=0;
 const param=()=>({value:0,setTargetAtTime(){},cancelScheduledValues(){}}),node=extra=>({connect(){},disconnect(){},...extra});
 globalThis.AudioContext=class{state='suspended';currentTime=10;sampleRate=44100;destination={};constructor(){ctx=this;}
  resume(){return new Promise(r=>{resolve=()=>{this.state='running';r();};});}
  createGain(){return node({gain:param()});}createBiquadFilter(){return node({frequency:param(),Q:param()});}
  createDynamicsCompressor(){return node({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()});}
  createBuffer(_,size,rate){return {duration:size/rate,getChannelData:()=>new Float32Array(size)};}
  createBufferSource(){return node({start(){started++;},stop(){}});}
 };
 audio.configureSound(true,.25);audio.unlockSound();audio.playSound('search');await Promise.resolve();assert.equal(started,0);
 resolve();await new Promise(r=>setTimeout(r,0));assert.equal(started,1);
 ctx.state='suspended';ctx.currentTime+=1;audio.unlockSound();audio.playSound('notification');audio.configureSound(false,.25);resolve();await new Promise(r=>setTimeout(r,0));assert.equal(started,1);
});

test('everyday cues are shorter and quieter than alerts without reducing all categories equally',()=>{
 for(const kind of ['click','pop','navigation','station','open','close','fuel']){assert.ok(cueLevel(kind)<cueLevel('notification'));assert.ok(cueSamples(kind).length/sampleRate<.21);}
 assert.ok(cueLevel('save')>cueLevel('click'));assert.ok(cueLevel('notification')<1);
});
