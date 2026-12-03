import { VoiceError } from './provider';
import type { Availability, SessionStage, SpeechRecognitionProvider } from './provider';
import type { SpeechLocale } from '../voice';

type RecognitionResult={isFinal:boolean;0?:{transcript:string}};
interface LocalRecognition {
  processLocally:boolean;
  lang:string;
  continuous:boolean;
  interimResults:boolean;
  onresult:((event:{resultIndex:number;results:ArrayLike<RecognitionResult>})=>void)|null;
  onerror:((event:{error:string})=>void)|null;
  onend:(()=>void)|null;
  start():void;
  abort():void;
}
interface RecognitionFactory {
  new():LocalRecognition;
  available?(settings:{langs:string[];processLocally:true}):Promise<string>;
  install?(settings:{langs:string[];processLocally:true}):Promise<boolean>;
}
export function browserRecognition() {
  const speech=window as Window & {SpeechRecognition?:RecognitionFactory;webkitSpeechRecognition?:RecognitionFactory};
  return speech.SpeechRecognition?.available?speech.SpeechRecognition:speech.webkitSpeechRecognition;
}

export class BrowserSpeechProvider implements SpeechRecognitionProvider {
  constructor(private readonly source:()=>RecognitionFactory|undefined=browserRecognition) {}

  async availability(locale:SpeechLocale):Promise<Availability> {
    try {
      const Factory=this.source();
      if(!Factory?.available || !('processLocally' in new Factory())) return 'unavailable';
      const result=await Factory.available({langs:[locale],processLocally:true});
      if(result==='available') return 'ready';
      if((result==='downloadable'||result==='downloading')&&Factory.install) return 'downloadable';
    } catch { /* the local API may be disallowed or unavailable */ }
    return 'unavailable';
  }

  async install(locale:SpeechLocale) {
    const Factory=this.source();
    if(!Factory?.install || !await Factory.install({langs:[locale],processLocally:true})) throw new VoiceError('unavailable');
  }

  async listen(locale:SpeechLocale,signal:AbortSignal,stage:(status:SessionStage)=>void) {
    signal.throwIfAborted();
    const Factory=this.source();
    if(!Factory?.available) throw new VoiceError('unavailable');
    const recognition=new Factory();
    if(!('processLocally' in recognition)) throw new VoiceError('unavailable');
    recognition.processLocally=true;
    if(!recognition.processLocally) throw new VoiceError('unavailable');
    recognition.lang=locale;
    recognition.continuous=false;
    recognition.interimResults=false;
    return new Promise<string|null>((resolve,reject)=>{
      const end=(text:string|null,error?:unknown)=>{
        clearTimeout(timer);
        signal.removeEventListener('abort',abort);
        recognition.onresult=recognition.onerror=recognition.onend=null;
        try { recognition.abort(); } catch { /* already stopped */ }
        if(error) reject(error); else resolve(text);
      };
      const abort=()=>end(null,signal.reason);
      const timer=globalThis.setTimeout(()=>end(null),4200);
      signal.addEventListener('abort',abort,{once:true});
      recognition.onresult=event=>{
        const result=event.results[event.resultIndex];
        if(result?.isFinal) end(result[0]?.transcript??null);
      };
      recognition.onerror=event=>{
        if(event.error==='no-speech') end(null);
        else if(event.error==='not-allowed'||event.error==='service-not-allowed') end(null,new VoiceError('denied'));
        else end(null,new VoiceError(event.error==='language-not-supported'?'unavailable':'error'));
      };
      recognition.onend=()=>end(null);
      try {
        recognition.start();
        stage('listening');
      } catch {
        end(null,new VoiceError('error'));
      }
    });
  }
}
