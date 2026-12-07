import { babyIds } from './dinosaur-land';
import { distance } from './level';
import { legacyBeachItems } from './beach';
import { adventures, isWorld, released, worldIds } from './adventures';
import type { WorldDefinition, WorldId } from './adventures';
import type { Point, ZoneId } from './level';
import { motion } from './physics';
import type { CameraMode } from './camera';
import { characterIds } from './character-id';
import type { CharacterId } from './character-id';
import type { CompanionSave } from './character-party';

export type Language = 'en' | 'ms';
export type Quality = 'auto' | 'low' | 'medium' | 'high';
export type CameraDistance = 'close' | 'normal' | 'wide';
export interface Settings {
  language: Language; music: boolean; effects: boolean;
  controls: 'joystick' | 'buttons'; size: 'small' | 'medium' | 'large';
  opacity: number; deadZone: number; leftHanded: boolean; quality: Quality;
  tapMove: boolean; camera: CameraDistance; cameraMode:CameraMode; cameraDrag:boolean;
  activeCharacterId:CharacterId;
}
export const defaults: Settings = {
  language:'en', music:true, effects:true, controls:'joystick', size:'medium',
  opacity:.94, deadZone:.15, leftHanded:false, quality:'auto',
  tapMove:true, camera:'normal', cameraMode:'smart', cameraDrag:true, activeCharacterId:'nyet'
};

interface StoragePort { getItem(key: string): string|null; setItem(key: string, value: string): void; removeItem(key: string): void }
export const saveKey = 'nyet.adventure.v1';
export const progressKey = 'nyet.adventure.v2';
export const legacyBeachKey = 'nyet.adventure.v2.seashell-backup';
export const settingsKey = 'nyet.settings.v1';

export interface Progress {
  version: 1;
  position: Point;
  checkpoint: ZoneId | null;
  visited: ZoneId[];
  collected: string[];
  victory: boolean;
  storyComplete?:boolean;
  lastPlayedAt?:number;
  run?:string;
  discoveredBabies?:string[];
  character?:CharacterId;
  companion?:CompanionSave;
}
export const newProgress=(world:WorldId='jungle'):Progress=>({
  version:1,position:{...adventures[world].spawn},checkpoint:null,visited:[],collected:[],victory:false
});

interface Campaign {
  version:2;
  lastWorld:WorldId;
  worlds:Partial<Record<WorldId,Progress>>;
  completed:Partial<Record<WorldId,true>>;
  runs?:Partial<Record<WorldId,string>>;
}
const freshCampaign=():Campaign=>({version:2,lastWorld:'jungle',worlds:{},completed:{}});

export class SaveSystem {
  constructor(private store:StoragePort|null,private valid:(p:Point,world:WorldId)=>boolean) {}

  private validate(raw:Partial<Progress>|null,world:WorldId):Progress|null {
    if(raw?.version!==1||!Array.isArray(raw.collected)||!Array.isArray(raw.visited)) return null;
    const definition=adventures[world];
    const ids=new Set(definition.items.map(item=>item.id));
    const zones=new Set(definition.zones.map(zone=>zone.id));
    const mapped=world==='beach'?raw.collected.map(id=>legacyBeachItems.get(id)??id):raw.collected;
    const collected=[...new Set(mapped.filter(id=>ids.has(id)))];
    const visited=[...new Set(raw.visited.filter(id=>zones.has(id)))];
    const checkpoint=raw.checkpoint&&zones.has(raw.checkpoint)?raw.checkpoint:null;
    const fallback=definition.zones.find(zone=>zone.id===checkpoint)?.checkpoint??definition.spawn;
    const position=raw.position&&this.valid(raw.position,world)?raw.position:fallback;
    const full=definition.mode==='adventure'&&collected.length===definition.items.length;
    const discovered=world==='dinosaur'&&Array.isArray(raw.discoveredBabies)?raw.discoveredBabies.filter(id=>babyIds.has(id)):[];
    const buddy=raw.companion;
    const companion=buddy&&characterIds.includes(buddy.id)&&buddy.position&&this.valid(buddy.position,world) ? {
      id:buddy.id,position:{x:buddy.position.x,z:buddy.position.z},facing:Number.isFinite(buddy.facing)?buddy.facing:Math.PI,
      ...(buddy.id==='noah'&&world!=='playground'&&buddy.cycling===true?{cycling:true as const}:{})
    }:undefined;
    return {version:1,position:{x:position.x,z:position.z},checkpoint,visited,collected,
      ...(world==='dinosaur'?{discoveredBabies:[...new Set([...discovered,...collected])]}:{}),
      ...(typeof raw.lastPlayedAt==='number'&&Number.isFinite(raw.lastPlayedAt)?{lastPlayedAt:raw.lastPlayedAt}:{}),
      ...(typeof raw.run==='string'?{run:raw.run}:{}),
      ...(raw.character&&characterIds.includes(raw.character)?{character:raw.character}:{}),
      ...(companion?{companion}:{}),
      victory:raw.victory===true&&full,...(raw.storyComplete===true&&full?{storyComplete:true}:{})};
  }

  private campaign():Campaign {
    try {
      const original=this.store?.getItem(progressKey)??null;
      const raw=JSON.parse(original??'null') as Partial<Campaign>|null;
      if(raw?.version===2) {
        const data=freshCampaign();
        for(const world of worldIds) {
          const progress=this.validate(raw.worlds?.[world]??null,world);
          if(progress) data.worlds[world]=progress;
          if(adventures[world].mode==='adventure'&&(progress?.storyComplete||raw.completed?.[world]===true)) data.completed[world]=true;
        }
        data.runs=Object.fromEntries(worldIds.flatMap(id=>typeof raw.runs?.[id]==='string'?[[id,raw.runs[id]]]:[]));
        if(isWorld(raw.lastWorld)&&released(raw.lastWorld)) data.lastWorld=raw.lastWorld;
        if(!data.worlds[data.lastWorld]) {
          data.lastWorld=worldIds.filter(id=>released(id)&&data.worlds[id]).sort((a,b)=>
            (data.worlds[b]?.lastPlayedAt??0)-(data.worlds[a]?.lastPlayedAt??0))[0]??'jungle';
        }
        if(original&&Array.isArray(raw.worlds?.beach?.collected)&&raw.worlds.beach.collected.some(id=>legacyBeachItems.has(id))) {
          this.migrateBeach(original,data);
        }
        return data;
      }
    } catch { /* fall back to the original save */ }
    const data=freshCampaign();
    try {
      const old=this.validate(JSON.parse(this.store?.getItem(saveKey)??'null'),'jungle');
      if(old) {
        delete old.storyComplete;
        data.worlds.jungle=old;
        this.flush(data);
      }
    } catch { /* no recoverable legacy save */ }
    return data;
  }

  private migrateBeach(original:string,data:Campaign) {
    try {
      if(this.store&&!this.store.getItem(legacyBeachKey)) this.store.setItem(legacyBeachKey,original);
      this.flush(data);
    } catch { /* read through the migration when a backup cannot be stored */ }
  }

  private put(key:string,value:unknown) {
    const encoded=JSON.stringify(value);
    try {
      if(!this.store) return false;
      this.store.setItem(key,encoded);
      return this.store.getItem(key)===encoded;
    } catch { return false; }
  }

  private flush(data:Campaign) { return this.put(progressKey,data); }

  read(world:WorldId='jungle') { return this.campaign().worlds[world]??null; }
  last() { return this.campaign().lastWorld; }
  completed(world:WorldId) { return this.campaign().completed[world]===true; }
  available(world:WorldId) { return released(world); }

  enter(world:WorldId) {
    const data=this.campaign();
    const progress=data.worlds[world]??{...newProgress(world),run:data.runs?.[world]};
    if(released(world)) {
      data.lastWorld=world;
      progress.lastPlayedAt=Date.now();
      data.worlds[world]=progress;
      this.flush(data);
    }
    return progress;
  }

  write(progress:Progress,world:WorldId='jungle') {
    const data=this.campaign();
    if(progress.run!==data.runs?.[world]) return false;
    const saved=data.worlds[world];
    const collected=[...new Set([...(saved?.collected??[]),...progress.collected])];
    const visited=[...new Set([...(saved?.visited??[]),...progress.visited])];
    const storyComplete=progress.storyComplete||saved?.storyComplete;
    data.worlds[world]={...progress,collected,visited,storyComplete,victory:progress.victory||saved?.victory===true,
      lastPlayedAt:Math.max(progress.lastPlayedAt??0,saved?.lastPlayedAt??0)};
    if(world==='dinosaur') data.worlds[world]!.discoveredBabies=[...new Set([
      ...(saved?.discoveredBabies??[]),...(progress.discoveredBabies??[]).filter(id=>babyIds.has(id)),...collected
    ])];
    if(adventures[world].mode==='adventure'&&storyComplete&&collected.length===adventures[world].items.length) data.completed[world]=true;
    return this.flush(data);
  }

  clear(world:WorldId='jungle') {
    const data=this.campaign();
    delete data.worlds[world];
    data.runs={...data.runs,[world]:globalThis.crypto.randomUUID()};
    return this.flush(data);
  }
  settings(): Settings {
    try {
      const raw = JSON.parse(this.store?.getItem(settingsKey) ?? 'null') as Partial<Settings> | null;
      if (!raw) return {...defaults};
      return {
        language: raw.language==='ms'?'ms':'en',
        controls: raw.controls==='buttons'?'buttons':defaults.controls,
        size: raw.size==='small'||raw.size==='large' ? raw.size : 'medium',
        opacity: typeof raw.opacity==='number' && Number.isFinite(raw.opacity) ? Math.max(.4,Math.min(1,raw.opacity)) : defaults.opacity,
        deadZone: typeof raw.deadZone==='number' && Number.isFinite(raw.deadZone) ? Math.max(.04,Math.min(.35,raw.deadZone)) : defaults.deadZone,
        tapMove:raw.tapMove!==false, camera:raw.camera==='close'||raw.camera==='wide'?raw.camera:'normal',
        activeCharacterId:raw.activeCharacterId==='noah'?'noah':'nyet',
        cameraMode:raw.cameraMode==='fixed'?'fixed':'smart', cameraDrag:raw.cameraDrag!==false,
        leftHanded:raw.leftHanded===true, music:raw.music!==false, effects:raw.effects!==false,
        quality: raw.quality==='low'||raw.quality==='medium'||raw.quality==='high' ? raw.quality : 'auto'
      };
    } catch { return {...defaults}; }
  }
  writeSettings(settings: Settings) {
    return this.put(settingsKey,settings);
  }
}

export class Adventure {
  readonly ids: Set<string>;
  private readonly allowed:Set<string>;
  constructor(readonly progress:Progress,readonly definition:WorldDefinition=adventures.jungle) {
    this.ids=new Set(progress.collected);
    this.allowed=new Set(definition.items.map(item=>item.id));
  }
  collect(id: string) {
    if (!this.allowed.has(id) || this.ids.has(id)) return false;
    this.ids.add(id);
    this.progress.collected.push(id);
    return true;
  }
  collectNear(p: Point) {
    if(this.definition.collectible==='rescue') return [];
    return this.definition.items.filter(b => !this.ids.has(b.id) && distance(b,p)<motion.collectionRadius && this.collect(b.id));
  }
  zoneCount(id: ZoneId) { return this.definition.items.filter(b => b.zone===id && this.ids.has(b.id)).length; }
  checkpoint(id: ZoneId) {
    if (this.progress.visited.includes(id)) return false;
    this.progress.visited.push(id);
    this.progress.checkpoint=id;
    return true;
  }
  get remaining() { return this.definition.items.length-this.ids.size; }
  win() {
    if (this.definition.mode!=='adventure' || this.remaining!==0 || this.progress.storyComplete) return false;
    this.progress.victory=true;
    this.progress.storyComplete=true;
    return true;
  }
}
