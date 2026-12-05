import { bananas, picnic, spawn, zones, zoneAt } from './level';
import type { BananaSpec, Point, Zone } from './level';
import { beachEnding, beachSpawn, beachZones, makeBeachCollision, coconuts } from './beach';
import { makeCollision } from './scenery-data';
import type { CollisionMap } from './physics';
import { islandSpawn, islandStripeItems, islandZoneAt, islandZones, makeIslandCollision, rainbowHill } from './island';
import type { StoryKind } from './cinematic';

export const worldIds=['jungle','beach','island'] as const;
export type WorldId=typeof worldIds[number];
export interface WorldDefinition {
  id:WorldId;
  title:WorldId;
  collectible:'banana'|'coconut'|'stripe';
  zones:Zone[];
  items:BananaSpec[];
  spawn:Point;
  destination:Point;
  releaseStatus:'released'|'coming-soon';
  ending:StoryKind;
  collision:()=>CollisionMap;
}
export const adventures:Record<WorldId,WorldDefinition>={
  jungle:{id:'jungle',title:'jungle',collectible:'banana',zones,items:bananas,spawn,destination:picnic,releaseStatus:'released',ending:'picnic',collision:makeCollision},
  beach:{id:'beach',title:'beach',collectible:'coconut',zones:beachZones,items:coconuts,spawn:beachSpawn,destination:beachEnding,
    releaseStatus:'released',ending:'sandcastle',collision:makeBeachCollision},
  island:{id:'island',title:'island',collectible:'stripe',zones:islandZones,items:islandStripeItems,spawn:islandSpawn,
    destination:rainbowHill,releaseStatus:'released',ending:'rainbow',collision:makeIslandCollision}
};
export const isWorld=(value:unknown):value is WorldId=>typeof value==='string'&&worldIds.some(id=>id===value);
export const released=(world:WorldId)=>adventures[world].releaseStatus==='released';
export const adventureZone=(definition:WorldDefinition,position:Point)=>definition.id==='island'?islandZoneAt(position):zoneAt(position,definition.zones);
