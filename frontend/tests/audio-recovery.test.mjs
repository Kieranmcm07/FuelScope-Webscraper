import {loadPalette} from '../src/soundPalette.ts';
import {readFileSync as readAudio} from 'node:fs';
await loadPalette(async()=>Uint8Array.from(readAudio(new URL('../src/audio/controls.wav',import.meta.url))).buffer);
import test from 'node:test';
import assert from 'node:assert/strict';
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
function fakeAudio(initial='suspended'){
 const contexts=[],sources=[],buffers=[];
 const param=()=>({value:0,setTargetAtTime(){},cancelScheduledValues(){}}),node=extra=>({connect(){},disconnect(){this.disconnected=true;},...extra});
 globalThis.AudioContext=class{
  state=initial;currentTime=10;sampleRate=44100;destination={};calls=0;mode='pending';events=new Map();
  constructor(){contexts.push(this);}
  addEventListener(name,fn){this.events.set(name,fn);}removeEventListener(name){this.events.delete(name);}
  change(state){this.state=state;this.events.get('statechange')?.();}
  resume(){this.calls++;if(this.mode==='reject')return Promise.reject(Error('denied'));return new Promise(resolve=>{this.resolve=()=>{this.change('running');resolve();};});}
  close(){this.state='closed';return Promise.resolve();}
  createGain(){return node({gain:param()});}createBiquadFilter(){return node({frequency:param(),Q:param()});}
  createDynamicsCompressor(){return node({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()});}
  createBuffer(_,size,rate){const buffer={duration:size/rate,getChannelData:()=>new Float32Array(size)};buffers.push(buffer);return buffer;}
  createBufferSource(){const source=node({started:false,start(){this.started=true;},stop(){}});sources.push(source);return source;}
 };
 return {contexts,sources,buffers};
}

test('an unresolved resume expires, rebuilds on a later gesture and never flushes old sounds',async()=>{
 const audio=await import('../src/sounds.ts?timeout'),fake=fakeAudio();
 audio.configureSound(true,.15);audio.unlockSound();audio.playSound('notification');await tick();
 const old=fake.contexts[0];assert.equal(old.calls,1);audio.unlockSound();assert.equal(old.calls,1);
 await new Promise(r=>setTimeout(r,audio.RESUME_TIMEOUT_MS+20));assert.equal(audio.audioSnapshot().failures,1);
 audio.previewSound('save',.15);assert.equal(fake.contexts.length,2);old.resolve();await tick();assert.equal(fake.sources.length,0);
 fake.contexts[1].resolve();await tick();assert.equal(fake.sources.length,1);assert.equal(audio.audioSnapshot().recoveries,1);assert.equal(old.events.size,0);
 audio.configureSound(false,.15);
});

test('rejected and interrupted contexts can retry; closed contexts recreate buffers and reset playback timing',async()=>{
 const audio=await import('../src/sounds.ts?states'),fake=fakeAudio();
 audio.configureSound(true,.15);audio.unlockSound();const ctx=fake.contexts[0];ctx.resolve();await tick();
 audio.previewSound('save',.15);await tick();assert.equal(fake.buffers.length,1);
 ctx.change('interrupted');ctx.mode='reject';audio.previewSound('save',.15);await tick();assert.equal(audio.audioSnapshot().failures,1);
 ctx.mode='pending';audio.previewSound('save',.15);ctx.resolve();await tick();assert.equal(fake.sources.length,2);
 ctx.change('closed');audio.previewSound('save',.15);const next=fake.contexts[1];assert.ok(next);next.currentTime=0;next.resolve();await tick();
 assert.equal(fake.sources.length,3);assert.equal(fake.buffers.length,2);assert.equal(ctx.events.size,0);audio.configureSound(false,.15);
});

test('late successful resume discards expired cues, while a fresh preview still plays',async()=>{
 const audio=await import('../src/sounds.ts?expired'),fake=fakeAudio();
 audio.configureSound(true,.2);audio.unlockSound();audio.playSound('drop');await tick();
 await new Promise(r=>setTimeout(r,audio.MAX_CUE_AGE_MS+20));fake.contexts[0].resolve();await tick();assert.equal(fake.sources.length,0);
 audio.previewSound('drop',.2);await tick();assert.equal(fake.sources.length,1);audio.configureSound(false,.2);
});

test('background transitions discard audio and lifecycle cleanup releases listeners and context',async()=>{
 const audio=await import('../src/sounds.ts?lifecycle'),fake=fakeAudio('running'),events=new Map();
 const target={hidden:false,addEventListener:(name,fn)=>events.set(name,fn),removeEventListener:name=>events.delete(name)};
 const dispose=audio.installAudioLifecycle(target,target);audio.configureSound(true,.2);audio.unlockSound();audio.playSound('click');
 target.hidden=true;events.get('visibilitychange')();await tick();assert.equal(fake.sources.length,0);
 target.hidden=false;events.get('visibilitychange')();events.get('pageshow')();audio.playSound('click');await tick();assert.equal(fake.sources.length,0);
 audio.unlockSound();audio.playSound('click');await tick();assert.equal(fake.sources.length,1);
 dispose();assert.equal(events.size,0);assert.equal(fake.contexts[0].state,'closed');assert.equal(fake.contexts[0].events.size,0);
});

test('trusted mouse down, touch/pen release, click fallback and keyboard activate first-tap audio exactly once',async()=>{
 for(const [type,pointerType] of [['pointerdown','mouse'],['pointerup','touch'],['pointerup','pen'],['click',''],['keydown','']]){
   const sound=await import('../src/sounds.ts?gesture-'+type+pointerType),fake=fakeAudio();
   sound.configureSound(true,.25);
   const event={type,pointerType,button:0,isPrimary:true,isTrusted:true,key:'Enter'};
   for(const rejected of [{...event,isTrusted:false},{...event,type:'pointerdown',pointerType:'touch'},{...event,type:'pointercancel'},{...event,type:'keydown',repeat:true}]){
     sound.activateAudio(rejected);
   }
   assert.equal(fake.contexts.length,0);
   sound.activateAudio(event);sound.activateAudio({...event,type:'click'});
   sound.playSound('open');sound.playSound('click');
   const ctx=fake.contexts[0];assert.equal(ctx.calls,1);
   ctx.change('suspended');ctx.change('running');await tick();
   assert.equal(fake.sources.length,1,'state event resumes even before the promise resolves');
   ctx.resolve();await tick();assert.equal(fake.sources.length,1);
   sound.setAudioForeground(false);assert.equal(ctx.state,'closed');
   sound.setAudioForeground(true);sound.playSound('notification');await tick();
   assert.equal(fake.sources.length,1,'no resume autoplay');
   sound.activateAudio(event);sound.playSound('fuel');fake.contexts[1].resolve();await tick();
   assert.equal(fake.sources.length,2);
   sound.setAudioForeground(false);
 }
});

test('background cancels a pending preview and the next explicit test recovers while muted',async()=>{
 const sound=await import('../src/sounds.ts?paused-preview'),fake=fakeAudio();
 sound.previewSound('save',.3);
 sound.setAudioForeground(false);fake.contexts[0].resolve();await tick();
 assert.equal(fake.sources.length,0);
 sound.setAudioForeground(true);sound.previewSound('save',.3);fake.contexts[1].resolve();await tick();
 assert.equal(fake.sources.length,1);assert.equal(sound.audioSnapshot().lastCue,'Preview · save');
 sound.playSound('station');await tick();assert.equal(fake.sources.length,1);
 sound.setAudioForeground(false);
});

test('a frozen running clock cannot silence later taps indefinitely',async()=>{
 const sound=await import('../src/sounds.ts?frozen'),fake=fakeAudio('running');
 const real=Date.now;let now=10000;
 try{
   Date.now=()=>now;
   sound.configureSound(true,.3);
   for(let i=0;i<2;i++){
     sound.unlockSound();sound.playSound('station');await tick();
     now+=sound.RESUME_TIMEOUT_MS+1;
   }
   assert.equal(fake.sources.length,2);assert.equal(fake.contexts.length,2);
   assert.match(sound.audioSnapshot().lastFailure,/clock stalled/);
 }finally{Date.now=real;sound.setAudioForeground(false);}
});
