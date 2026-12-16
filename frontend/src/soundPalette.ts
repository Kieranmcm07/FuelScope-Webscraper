// Slice offsets in the local, 24 kHz mono PCM16 master. See AUDIO_CREDITS.md.
const cuts={
  press:[0,618], selector:[618,3347], open:[3965,2027], close:[5992,1246],
  station:[7238,2721], toggle:[9959,494], save:[10453,4412], success:[14865,6930],
  drop:[21795,7054], update:[28849,9301], error:[38150,2339], warning:[40489,3307],
  navigate:[43796,2271]
} as const;

export const clips={
  click:'press',pop:'toggle',navigation:'navigate',station:'station',open:'open',close:'close',
  fuel:'selector',save:'save',remove:'close',confirmation:'success',search:'save',location:'success',
  notification:'save',recovery:'success',drop:'drop',update:'update',warning:'warning',error:'error',startup:'update'
} as const satisfies Record<string,keyof typeof cuts>;
export type Sound=keyof typeof clips;
export const sampleRate=24000;
let samples:Int16Array|undefined;
let loading:Promise<void>|undefined;
export const paletteReady=()=>!!samples;

async function localAudio(){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),6000);
  try{
    const response=await fetch(new URL('./audio/controls.wav',import.meta.url),{
      signal:controller.signal,credentials:'omit',redirect:'error'
    });
    if(!response.ok)throw Error('Audio unavailable');
    return await response.arrayBuffer();
  }finally{clearTimeout(timer);}
}

// One same-origin asset, loaded on opt-in or preview. Keep the PCM between audio
// context rebuilds. Only a requested clip needs a Web Audio buffer.
export function loadPalette(read=localAudio){
  if(samples)return Promise.resolve();
  if(!loading)loading=read().then(bytes=>{
    const view=new DataView(bytes);
    const frames=cuts.navigate[0]+cuts.navigate[1];
    if(bytes.byteLength!==44+frames*2||view.getUint32(0)!==0x52494646||view.getUint32(8)!==0x57415645||
      view.getUint16(20,true)!==1||view.getUint16(22,true)!==1||view.getUint32(24,true)!==sampleRate||
      view.getUint16(34,true)!==16||view.getUint32(36)!==0x64617461||view.getUint32(40,true)!==frames*2)
      throw Error('Invalid feedback audio');
    samples=new Int16Array(bytes,44);
  }).finally(()=>{loading=undefined;});
  return loading;
}

export function cueSamples(kind:Sound){
  if(!samples)throw Error('Audio not ready');
  const [start,length]=cuts[clips[kind]];
  return Float32Array.from(samples.subarray(start,start+length),value=>value/32768);
}
