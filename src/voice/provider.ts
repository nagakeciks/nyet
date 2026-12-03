import type { SpeechLocale } from '../voice';

export type VoiceEngine='auto'|'browser'|'whisper';
export type Availability='ready'|'downloadable'|'unavailable';
export type SessionStage='listening'|'processing';
export type VoiceProblem='unavailable'|'unsupported'|'denied'|'silence'|'download'|'storage'|'initialize'|'missing'|'timeout'|'error';

export class VoiceError extends Error {
  constructor(readonly reason:VoiceProblem) { super(reason); }
}

export interface SpeechRecognitionProvider {
  availability(locale:SpeechLocale):Promise<Availability>;
  listen(locale:SpeechLocale,signal:AbortSignal,stage:(status:SessionStage)=>void):Promise<string|null>;
}
