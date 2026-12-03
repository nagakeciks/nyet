import { capturePath,codeCache } from './assets';
import { VoiceError } from './provider';

export const sampleRate=16000;
const recordingSeconds=3;
const frame=320;

function downsample(source:Float32Array,rate:number) {
  if(rate===sampleRate) return source;
  const ratio=rate/sampleRate;
  const output=new Float32Array(Math.floor(source.length/ratio));
  for(let i=0;i<output.length;i++) {
    const start=i*ratio,end=start+ratio;
    let total=0;
    for(let j=Math.floor(start);j<end && j<source.length;j++) {
      const weight=Math.min(end,j+1)-Math.max(start,j);
      total+=source[j]*weight;
    }
    output[i]=total/ratio;
  }
  return output;
}

export function speechSamples(source:Float32Array,rate:number) {
  if(!Number.isFinite(rate)||rate<=0||source.length/rate<.16) return null;
  const audio=downsample(source,rate);
  const levels:number[]=[];
  for(let i=0;i+frame<=audio.length;i+=frame) {
    let energy=0;
    for(let j=i;j<i+frame;j++) energy+=audio[j]**2;
    levels.push(Math.sqrt(energy/frame));
  }
  const sorted=[...levels].sort((a,b)=>a-b);
  const baseline=sorted[Math.floor(sorted.length*.23)]??0;
  const floor=Math.max(.007,baseline*2.15+.002);
  let first=levels.length,last=-1,voiced=0;
  for(const [index,level] of levels.entries()) {
    if(level<floor) continue;
    first=Math.min(first,index);
    last=index;
    voiced++;
  }
  if(voiced<6||last-first<5) {
    if(audio!==source) audio.fill(0);
    return null;
  }
  const trimmed=audio.slice(Math.max(0,(first-7)*frame),Math.min(audio.length,(last+10)*frame));
  if(audio!==source) audio.fill(0);
  return trimmed;
}

export async function recordCommand(signal:AbortSignal,listening:()=>void) {
  signal.throwIfAborted();
  const context=new AudioContext();
  let stream:MediaStream|undefined;
  let worklet:AudioWorkletNode|undefined;
  const chunks:Float32Array[]=[];
  try {
    const wake=context.resume();
    void wake.catch(()=>{});
    const permission=navigator.mediaDevices.getUserMedia({
      audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:false},video:false
    }).then(media=>{
      if(signal.aborted) media.getTracks().forEach(track=>track.stop());
      return media;
    }).catch(error=>{
      throw new VoiceError(error instanceof DOMException &&
        ['NotAllowedError','SecurityError'].includes(error.name)?'denied':'unavailable');
    });
    stream=await new Promise<MediaStream>((resolve,reject)=>{
      const abort=()=>reject(signal.reason);
      signal.addEventListener('abort',abort,{once:true});
      void permission.then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));
    });
    signal.throwIfAborted();
    await wake;
    // Audio worklet module requests do not reliably reach the service worker offline.
    const capture=await caches.match(capturePath,{cacheName:codeCache});
    if(!capture) throw new VoiceError('missing');
    const captureURL=URL.createObjectURL(await capture.blob());
    try { await context.audioWorklet.addModule(captureURL); }
    finally { URL.revokeObjectURL(captureURL); }
    signal.throwIfAborted();
    const input=context.createMediaStreamSource(stream);
    worklet=new AudioWorkletNode(context,'nyet-command-capture');
    let frames=0;
    const limit=Math.round(recordingSeconds*context.sampleRate);
    listening();
    await new Promise<void>((resolve,reject)=>{
      const abort=()=>done(signal.reason);
      const done=(error?:unknown)=>{
        clearTimeout(timer);
        signal.removeEventListener('abort',abort);
        if(worklet) worklet.port.onmessage=null;
        if(error) reject(error); else resolve();
      };
      const timer=globalThis.setTimeout(()=>done(),recordingSeconds*1000+160);
      signal.addEventListener('abort',abort,{once:true});
      worklet!.port.onmessage=({data}:MessageEvent<Float32Array>)=>{
        const take=Math.min(limit-frames,data.length);
        if(take>0) {
          chunks.push(data.subarray(0,take));
          frames+=take;
        }
        if(frames>=limit) done();
      };
      input.connect(worklet!).connect(context.destination);
    });
    stream.getTracks().forEach(track=>track.stop());
    const samples=new Float32Array(frames);
    let cursor=0;
    for(const chunk of chunks) { samples.set(chunk,cursor); cursor+=chunk.length; }
    const result=speechSamples(samples,context.sampleRate);
    samples.fill(0);
    if(!result) throw new VoiceError('silence');
    return result;
  } finally {
    for(const chunk of chunks) chunk.fill(0);
    worklet?.disconnect();
    worklet?.port.close();
    stream?.getTracks().forEach(track=>track.stop());
    await context.close().catch(()=>{});
  }
}
