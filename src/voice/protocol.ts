import type { SpeechLocale } from '../voice';
import type { VoiceProblem } from './provider';

export type Request={type:'prepare';download:boolean}|{type:'recognize';locale:SpeechLocale;audio:Float32Array};
export type Reply=
  | {type:'progress';stage:'downloading';loaded:number}
  | {type:'progress';stage:'initializing'}
  | {type:'ready';elapsed:number}
  | {type:'text';text:string;elapsed:number}
  | {type:'failure';reason:VoiceProblem};
