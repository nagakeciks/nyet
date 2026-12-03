import { point } from './level';
import type { Point } from './level';

export type SpeechLocale='en-US'|'ms-MY';
type Travel='forward'|'left'|'right'|'back'|'slow';
export type VoiceCommand=Travel|'keep'|'stop'|'jump'|'turn'|'help';

const phrases:Record<VoiceCommand,string[]>={
  forward:['jalan','maju','jalan ke hadapan','jalan ke depan','jalan kedepan','go','forward','go forward','lari','run'],
  left:['kiri','ke kiri','jalan kiri','jalan ke kiri','jalan kekiri','left','go left','move left'],
  right:['kanan','ke kanan','jalan kanan','jalan ke kanan','jalan kekanan','right','go right','move right'],
  back:['undur','belakang','ke belakang','jalan ke belakang','back','backward','backwards','go back','go backward','move backward','move backwards'],
  stop:['berhenti','stop'],jump:['lompat','jump'],slow:['perlahan','jalan perlahan','slow','go slowly','walk slowly'],
  keep:['terus','teruskan','keep going'],turn:['pusing','pusing belakang','turn around'],help:['tolong','help']
};

export function voiceCommand(speech:string):VoiceCommand|null {
  const words=speech.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,' ')
    .trim().replace(/^nyet(?:\s+|$)/,'').replace(/\s+/g,' ');
  return (Object.keys(phrases) as VoiceCommand[]).find(command=>phrases[command].includes(words))??null;
}

const directions:Record<Travel,Point>={
  forward:point(0,-1),left:point(-1,0),right:point(1,0),back:point(0,1),slow:point(0,-.36)
};
export const voiceDurations={forward:2000,left:1500,right:1500,back:1500,slow:2000,keep:5000};
export class SpokenMotion {
  constructor(private readonly durations:Readonly<typeof voiceDurations>=voiceDurations) {}
  private last:Travel='forward';
  private until=0;

  start(command:Travel|'keep',now:number) {
    if(command!=='keep') this.last=command;
    this.until=now+(command==='keep'?Math.min(5000,this.durations.keep):this.durations[command]);
  }
  sample(now:number) { return now<this.until?directions[this.last]:null; }
  stop() { this.until=0; }
  reset() { this.stop(); this.last='forward'; }
}
