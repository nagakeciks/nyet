import { voiceCommand } from '../voice';
import type { SpeechLocale,VoiceCommand } from '../voice';
import { BrowserSpeechProvider } from './browser';
import { VoiceError } from './provider';
import type { VoiceEngine,VoiceProblem } from './provider';
import { WhisperSpeechProvider } from './whisper';

type Phase='idle'|'checking'|'offer'|'downloading'|'initializing'|'ready'|'listening'|'processing'|'problem';
export interface VoiceState {
  phase:Phase;
  loaded:number;
  installed:boolean;
  browserPack:boolean;
  whisperUnavailable?:boolean;
  problem?:VoiceProblem;
  retryDownload?:boolean;
}

export class VoiceCommandManager {
  private readonly browser=new BrowserSpeechProvider();
  private readonly whisper=new WhisperSpeechProvider();
  private current?:AbortController;
  private installation?:AbortController;
  private state:VoiceState={phase:'idle',loaded:0,installed:false,browserPack:false};
  get busy() { return !!this.current; }

  constructor(private readonly update:(state:VoiceState)=>void,private readonly accepted:(command:VoiceCommand|null)=>void) {}

  private set(patch:Partial<VoiceState>) {
    this.state={...this.state,...patch};
    this.update(this.state);
  }

  async refresh() {
    const available=await this.whisper.availability();
    if(this.current||this.installation) return;
    this.set({installed:available==='ready',whisperUnavailable:available==='unavailable'});
  }

  async start(locale:SpeechLocale,engine:VoiceEngine) {
    if(this.current||this.installation) return;
    const operation=new AbortController();
    const {signal}=operation;
    this.current=operation;
    this.set({phase:'checking',problem:undefined,browserPack:false,retryDownload:false});
    try {
      const browser=engine==='whisper'?'unavailable':await this.browser.availability(locale);
      signal.throwIfAborted();
      if(browser==='ready') {
        try {
          const text=await this.browser.listen(locale,signal,phase=>this.set({phase}));
          signal.throwIfAborted();
          this.complete(text);
          return;
        } catch(error) {
          signal.throwIfAborted();
          if(engine==='browser'||!(error instanceof VoiceError)||error.reason!=='unavailable') throw error;
        }
      }
      if(engine==='browser') {
        this.set({phase:'problem',problem:'unavailable',browserPack:browser==='downloadable'});
        return;
      }
      const whisper=await this.whisper.availability();
      signal.throwIfAborted();
      if(whisper==='unavailable') throw new VoiceError('unsupported');
      if(whisper==='downloadable') {
        this.set({phase:'offer',loaded:0,installed:false,browserPack:browser==='downloadable'});
        return;
      }
      this.set({installed:true});
      await this.whisper.prepare(false,signal,progress=>this.set({phase:progress.stage}));
      const text=await this.whisper.listen(locale,signal,phase=>this.set({phase}));
      signal.throwIfAborted();
      this.complete(text);
    } catch(error) {
      if(!signal.aborted) {
        const problem=error instanceof VoiceError?error.reason:'error';
        if(problem==='missing') this.set({phase:'offer',installed:false});
        else this.set({phase:'problem',problem});
      }
    } finally {
      if(this.current===operation) {
        this.current=undefined;
        if(['checking','initializing','listening','processing'].includes(this.state.phase)) this.rest();
      }
    }
  }

  private complete(text:string|null) {
    this.current=undefined;
    this.rest();
    this.accepted(voiceCommand(text??''));
  }

  async download() {
    if(this.installation||this.current) return;
    if(await this.whisper.availability()==='unavailable') {
      this.set({phase:'problem',problem:'unsupported',whisperUnavailable:true});
      return;
    }
    if(this.installation||this.current) return;
    const operation=new AbortController();
    this.installation=operation;
    this.set({phase:'downloading',loaded:0,problem:undefined,retryDownload:false});
    try {
      await this.whisper.prepare(true,operation.signal,progress=>{
        if(progress.stage==='downloading') this.set({phase:progress.stage,loaded:progress.loaded});
        else this.set({phase:progress.stage});
      });
      operation.signal.throwIfAborted();
      this.set({phase:'ready',installed:true});
    } catch(error) {
      if(!operation.signal.aborted) this.set({phase:'problem',problem:error instanceof VoiceError?error.reason:'download',retryDownload:true});
    } finally {
      if(this.installation===operation) this.installation=undefined;
    }
  }

  async installBrowser(locale:SpeechLocale) {
    if(this.installation||this.current||!this.state.browserPack) return;
    const operation=new AbortController();
    this.installation=operation;
    this.set({phase:'initializing',problem:undefined});
    try {
      await this.browser.install(locale);
      if(!operation.signal.aborted) this.set({phase:'ready',browserPack:false});
    } catch {
      if(!operation.signal.aborted) this.set({phase:'problem',problem:'unavailable'});
    } finally { if(this.installation===operation) this.installation=undefined; }
  }

  cancel() {
    if(!this.current) return;
    this.current.abort();
    this.current=undefined;
    this.rest();
  }

  cancelDownload() {
    if(!this.installation) return;
    this.installation.abort();
    this.installation=undefined;
    this.set({phase:this.state.installed?'ready':'offer',loaded:0});
  }

  dismiss() { this.rest(); }
  private rest() { this.set({phase:'idle',problem:undefined}); }

  async remove() {
    this.cancel();
    this.cancelDownload();
    try {
      await this.whisper.remove();
      this.set({phase:'idle',loaded:0,installed:false});
    } catch { this.set({phase:'problem',problem:'storage'}); }
  }
}
