import { bananas, picnic, spawn, zones, zoneAt } from './level';
import type { BananaSpec, Point, Zone } from './level';
import { beachEnding, beachSpawn, beachZones, makeBeachCollision, shells } from './beach';
import { makeCollision } from './scenery-data';
import type { CollisionMap } from './physics';

export type WorldId='jungle'|'beach';
export interface WorldDefinition {
  id:WorldId;
  title:'jungle'|'beach';
  collectible:'banana'|'shell';
  zones:Zone[];
  items:BananaSpec[];
  spawn:Point;
  destination:Point;
  prerequisite?:WorldId;
  ending:'picnic'|'sandcastle';
  collision:()=>CollisionMap;
}
export const adventures:Record<WorldId,WorldDefinition>={
  jungle:{id:'jungle',title:'jungle',collectible:'banana',zones,items:bananas,spawn,destination:picnic,ending:'picnic',collision:makeCollision},
  beach:{id:'beach',title:'beach',collectible:'shell',zones:beachZones,items:shells,spawn:beachSpawn,destination:beachEnding,
    prerequisite:'jungle',ending:'sandcastle',collision:makeBeachCollision}
};
export const worldIds=['jungle','beach'] as const;
export const isWorld=(value:unknown):value is WorldId=>value==='jungle'||value==='beach';
export const adventureZone=(definition:WorldDefinition,position:Point)=>zoneAt(position,definition.zones);
