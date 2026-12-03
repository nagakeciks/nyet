import { bananaIds, bananas, distance, spawn, totalBananas, zones } from './level';
import type { Point, ZoneId } from './level';
import { motion } from './physics';
import type { VoiceEngine } from './voice/provider';

export type Language = 'en' | 'ms';
export type Quality = 'auto' | 'low' | 'medium' | 'high';
export type CameraDistance = 'close' | 'normal' | 'wide';
export interface Settings {
  language: Language; music: boolean; effects: boolean;
  controls: 'joystick' | 'buttons'; size: 'small' | 'medium' | 'large';
  opacity: number; deadZone: number; leftHanded: boolean; quality: Quality;
  tapMove: boolean; camera: CameraDistance; voice: boolean; speechLanguage: 'en-US' | 'ms-MY'; voiceEngine: VoiceEngine;
}
export const defaults: Settings = {
  language:'en', music:true, effects:true, controls:'buttons', size:'medium',
  opacity:.94, deadZone:.15, leftHanded:false, quality:'auto',
  tapMove:true, camera:'normal', voice:false, speechLanguage:'ms-MY', voiceEngine:'auto'
};

interface StoragePort { getItem(key: string): string|null; setItem(key: string, value: string): void; removeItem(key: string): void }
export const saveKey = 'nyet.adventure.v1';
export const settingsKey = 'nyet.settings.v1';

export interface Progress {
  version: 1;
  position: Point;
  checkpoint: ZoneId | null;
  visited: ZoneId[];
  collected: string[];
  victory: boolean;
}
export const newProgress = (): Progress => ({
  version:1, position:{...spawn}, checkpoint:null, visited:[], collected:[], victory:false
});
const zoneIds = new Set(zones.map(zone => zone.id));
const isZone = (id: ZoneId) => zoneIds.has(id);

export class SaveSystem {
  constructor(private store: StoragePort | null, private valid: (p: Point)=>boolean) {}
  read(): Progress | null {
    try {
      const raw = JSON.parse(this.store?.getItem(saveKey) ?? 'null') as Partial<Progress> | null;
      if (raw?.version!==1 || !Array.isArray(raw.collected) || !Array.isArray(raw.visited)) return null;
      const collected = [...new Set(raw.collected.filter(id => bananaIds.has(id)))];
      const visited = [...new Set(raw.visited.filter(isZone))];
      const checkpoint = raw.checkpoint && isZone(raw.checkpoint) ? raw.checkpoint : null;
      const fallback = zones.find(zone => zone.id===checkpoint)?.checkpoint ?? spawn;
      const position = raw.position && this.valid(raw.position) ? raw.position : fallback;
      return { version:1, position:{x:position.x,z:position.z}, checkpoint, visited, collected,
        victory: raw.victory===true && collected.length===totalBananas };
    } catch { return null; }
  }
  write(progress: Progress) {
    try { this.store?.setItem(saveKey,JSON.stringify(progress)); } catch { /* browsing without storage */ }
  }
  clear() {
    try { this.store?.removeItem(saveKey); } catch { /* browsing without storage */ }
  }
  settings(): Settings {
    try {
      const raw = JSON.parse(this.store?.getItem(settingsKey) ?? 'null') as Partial<Settings> | null;
      if (!raw) return {...defaults};
      return {
        language: raw.language==='ms'?'ms':'en',
        controls: raw.controls==='joystick'?'joystick':'buttons',
        size: raw.size==='small'||raw.size==='large' ? raw.size : 'medium',
        opacity: typeof raw.opacity==='number' && Number.isFinite(raw.opacity) ? Math.max(.4,Math.min(1,raw.opacity)) : defaults.opacity,
        deadZone: typeof raw.deadZone==='number' && Number.isFinite(raw.deadZone) ? Math.max(.04,Math.min(.35,raw.deadZone)) : defaults.deadZone,
        tapMove:raw.tapMove!==false, camera:raw.camera==='close'||raw.camera==='wide'?raw.camera:'normal',
        voiceEngine:raw.voiceEngine==='browser'||raw.voiceEngine==='whisper'?raw.voiceEngine:'auto',
        voice:raw.voice===true, speechLanguage:raw.speechLanguage==='en-US'?'en-US':'ms-MY',
        leftHanded:raw.leftHanded===true, music:raw.music!==false, effects:raw.effects!==false,
        quality: raw.quality==='low'||raw.quality==='medium'||raw.quality==='high' ? raw.quality : 'auto'
      };
    } catch { return {...defaults}; }
  }
  writeSettings(settings: Settings) {
    try { this.store?.setItem(settingsKey,JSON.stringify(settings)); } catch { /* browsing without storage */ }
  }
}

export class Adventure {
  readonly ids: Set<string>;
  constructor(readonly progress: Progress) { this.ids = new Set(progress.collected); }
  collect(id: string) {
    if (!bananaIds.has(id) || this.ids.has(id)) return false;
    this.ids.add(id);
    this.progress.collected.push(id);
    return true;
  }
  collectNear(p: Point) {
    return bananas.filter(b => !this.ids.has(b.id) && distance(b,p)<motion.collectionRadius && this.collect(b.id));
  }
  zoneCount(id: ZoneId) { return bananas.filter(b => b.zone===id && this.ids.has(b.id)).length; }
  checkpoint(id: ZoneId) {
    if (this.progress.visited.includes(id)) return false;
    this.progress.visited.push(id);
    this.progress.checkpoint=id;
    return true;
  }
  get remaining() { return totalBananas-this.ids.size; }
  win() {
    if (this.remaining!==0 || this.progress.victory) return false;
    this.progress.victory=true;
    return true;
  }
}
