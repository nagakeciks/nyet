import type { SpeechLocale } from '../voice';
import workerURL from './whisper.worker.ts?worker&url';
import { capturePath, codeCache, hasVoicePack, packCache } from './assets';
import { recordCommand } from './audio';
import { VoiceError } from './provider';
import type { Availability, SessionStage, SpeechRecognitionProvider } from './provider';
import type { Reply, Request } from './protocol';

type Progress=Extract<Reply,{type:'progress'}>;
type Result=Extract<Reply,{type:'ready'|'text'}>;

export class WhisperSpeechProvider implements SpeechRecognitionProvider {
  private worker?:Worker;
  private ready=false;
  private pending=false;

  static supported() {
    return typeof window!=='undefined'&&window.isSecureContext&&typeof Worker!=='undefined'&&
      typeof AudioWorkletNode!=='undefined'&&typeof WebAssembly!=='undefined'&&
      typeof caches!=='undefined'&&!!navigator.mediaDevices?.getUserMedia;
  }

  async availability():Promise<Availability> {
    if(!WhisperSpeechProvider.supported()) return 'unavailable';
    try {
      if(!await hasVoicePack(caches)) return 'downloadable';
      const code={cacheName:codeCache};
      return await caches.match(capturePath,code)&&await caches.match(workerURL,code)?'ready':'downloadable';
    }
    catch { return 'unavailable'; }
  }

  async prepare(download:boolean,signal:AbortSignal,progress:(update:Progress)=>void) {
    signal.throwIfAborted();
    if(this.ready&&!download) {
      if(await this.availability()==='ready') return;
      this.dispose();
      throw new VoiceError('missing');
    }
    this.ready=false;
    if(download) {
      // The capture module must be available offline even before the first microphone tap.
      const cache=await caches.open(codeCache).catch(()=>{throw new VoiceError('storage');});
      await Promise.all([workerURL,capturePath].map(async url=>{
        if(await cache.match(url)) return;
        const response=await fetch(url,{signal,credentials:'same-origin'}).catch(()=>{throw new VoiceError('download');});
        if(!response.ok) throw new VoiceError('download');
        await cache.put(url,response).catch(()=>{throw new VoiceError('storage');});
      }));
    }
    await this.run({type:'prepare',download},signal,progress);
    this.ready=true;
  }

  async listen(locale:SpeechLocale,signal:AbortSignal,stage:(status:SessionStage)=>void) {
    if(!this.ready) throw new VoiceError('missing');
    const audio=await recordCommand(signal,()=>stage('listening'));
    if(signal.aborted) {
      audio.fill(0);
      signal.throwIfAborted();
    }
    stage('processing');
    try {
      const reply=await this.run({type:'recognize',locale,audio},signal);
      return reply.type==='text'?reply.text:null;
    } finally {
      if(audio.byteLength) audio.fill(0);
    }
  }

  async remove() {
    this.dispose();
    if(typeof caches!=='undefined') {
      await Promise.all([caches.delete(packCache),caches.delete(codeCache)]);
    }
  }

  private dispose() {
    this.worker?.terminate();
    this.worker=undefined;
    this.ready=false;
  }

  private run(request:Request,signal:AbortSignal,progress?:(update:Progress)=>void) {
    signal.throwIfAborted();
    if(this.pending) return Promise.reject(new VoiceError('error'));
    this.worker??=new Worker(workerURL,{type:'module'});
    const worker=this.worker;
    this.pending=true;
    return new Promise<Result>((resolve,reject)=>{
      const finish=()=>{
        this.pending=false;
        clearTimeout(timer);
        signal.removeEventListener('abort',abort);
        worker.removeEventListener('message',receive);
        worker.removeEventListener('error',fail);
      };
      const abort=()=>{
        finish();
        this.dispose();
        reject(signal.reason);
      };
      const fail=()=>{
        finish();
        this.dispose();
        reject(new VoiceError('error'));
      };
      const receive=({data}:MessageEvent<Reply>)=>{
        if(data.type==='progress') { progress?.(data);return; }
        finish();
        if(data.type==='failure') {
          if(data.reason==='error'||data.reason==='initialize'||data.reason==='missing') this.dispose();
          reject(new VoiceError(data.reason));
        } else resolve(data);
      };
      const timer=globalThis.setTimeout(()=>{
        finish();
        this.dispose();
        reject(new VoiceError('timeout'));
      },request.type==='prepare'?180000:16000);
      worker.addEventListener('message',receive);
      worker.addEventListener('error',fail,{once:true});
      signal.addEventListener('abort',abort,{once:true});
      try {
        worker.postMessage(request,request.type==='recognize'?[request.audio.buffer]:[]);
      } catch { fail(); }
    });
  }
}
