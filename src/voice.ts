import { point } from './level';
import type { Point } from './level';

export type SpeechLocale='en-US'|'ms-MY';
type Travel='forward'|'left'|'right'|'back'|'slow';
export type VoiceCommand=Travel|'keep'|'stop'|'jump'|'turn'|'help';

const phrases:Record<VoiceCommand,string[]>={
  forward:['jalan','maju','jalan ke hadapan','jalan ke depan','go','forward','go forward','lari','run'],
  left:['kiri','ke kiri','jalan kiri','jalan ke kiri','left','go left','move left'],
  right:['kanan','ke kanan','jalan kanan','jalan ke kanan','right','go right','move right'],
  back:['undur','belakang','ke belakang','jalan ke belakang','back','backward','backwards','go back','go backward'],
  stop:['berhenti','stop'],jump:['lompat','jump'],slow:['perlahan','jalan perlahan','slow','go slowly','walk slowly'],
  keep:['terus','teruskan','keep going'],turn:['pusing','pusing belakang','turn around'],help:['tolong','help']
};

export function voiceCommand(speech:string):VoiceCommand|null {
  const words=speech.normalize('NFKC').toLowerCase().replace(/[^\p{L}\s]/gu,' ')
    .trim().replace(/^nyet(?:\s+|$)/,'').replace(/\s+/g,' ');
  return (Object.keys(phrases) as VoiceCommand[]).find(command=>phrases[command].includes(words))??null;
}

const directions:Record<Travel,Point>={
  forward:point(0,-1),left:point(-1,0),right:point(1,0),back:point(0,1),slow:point(0,-.36)
};
export class SpokenMotion {
  private last:Travel='forward';
  private until=0;

  start(command:Travel|'keep',now:number) {
    if(command!=='keep') this.last=command;
    this.until=now+(command==='keep'?5000:command==='forward'||command==='slow'?2000:1500);
  }
  sample(now:number) { return now<this.until?directions[this.last]:null; }
  stop() { this.until=0; }
  reset() { this.stop(); this.last='forward'; }
}

type RecognitionResult={isFinal:boolean;0?:{transcript:string}};
interface LocalRecognition {
  processLocally:boolean;
  lang:string;
  continuous:boolean;
  interimResults:boolean;
  onresult:((event:{resultIndex:number;results:ArrayLike<RecognitionResult>})=>void)|null;
  onerror:(()=>void)|null;
  onend:(()=>void)|null;
  start():void;
  abort():void;
}
interface RecognitionFactory {
  new():LocalRecognition;
  available?(settings:{langs:string[];processLocally:true}):Promise<string>;
}

export type SpeechStatus='listening'|'unavailable'|'error'|'quiet';
export class LocalSpeech {
  private recognition?:LocalRecognition;
  private epoch=0;
  private timer=0;
  busy=false;

  constructor(private readonly source:()=>RecognitionFactory|undefined,private readonly update:(status:SpeechStatus)=>void,
    private readonly accepted:(command:VoiceCommand|null)=>void) {}

  async start(locale:SpeechLocale) {
    if(this.busy) return;
    const seq=++this.epoch;
    this.busy=true;
    try {
      const Constructor=this.source();
      if(!Constructor?.available || await Constructor.available({langs:[locale],processLocally:true})!=='available') {
        if(this.epoch===seq) this.finish('unavailable');
        return;
      }
      if(this.epoch!==seq) return;
      const instance=new Constructor();
      if(!('processLocally' in instance)) { this.finish('unavailable');return; }
      instance.processLocally=true;
      if(instance.processLocally!==true) { this.finish('unavailable');return; }
      instance.lang=locale;
      instance.continuous=false;
      instance.interimResults=false;
      instance.onresult=event=>{
        const result=event.results[event.resultIndex];
        if(!result?.isFinal || this.epoch!==seq) return;
        const command=voiceCommand(result[0]?.transcript??'');
        this.finish('quiet');
        this.accepted(command);
      };
      instance.onerror=()=>{ if(this.epoch===seq) this.finish('error'); };
      instance.onend=()=>{ if(this.epoch===seq) this.finish('quiet'); };
      this.recognition=instance;
      this.timer=globalThis.setTimeout(()=>this.finish('quiet'),5200) as unknown as number;
      instance.start();
      this.update('listening');
    } catch {
      if(this.epoch===seq) this.finish('unavailable');
    }
  }

  cancel() { if(this.busy) this.finish('quiet'); }
  private finish(status:SpeechStatus) {
    this.epoch++;
    globalThis.clearTimeout(this.timer);
    this.busy=false;
    const instance=this.recognition;
    this.recognition=undefined;
    if(instance){
      instance.onresult=instance.onerror=instance.onend=null;
      try { instance.abort(); } catch { /* browser already stopped */ }
    }
    this.update(status);
  }
}

export function browserSpeech() {
  const speech=window as Window & {SpeechRecognition?:RecognitionFactory;webkitSpeechRecognition?:RecognitionFactory};
  return speech.SpeechRecognition?.available?speech.SpeechRecognition:speech.webkitSpeechRecognition;
}
