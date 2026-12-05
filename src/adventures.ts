import { bananas, picnic, spawn, zones, zoneAt } from './level';
import type { BananaSpec, Point, Zone } from './level';
import { beachEnding, beachSpawn, beachZones, makeBeachCollision, coconuts } from './beach';
import { makeCollision } from './scenery-data';
import type { CollisionMap } from './physics';
import { islandSpawn, islandStripeItems, islandZoneAt, islandZones, makeIslandCollision, rainbowHill } from './island';
import { babies, dinosaurSpawn, dinosaurZoneAt, dinosaurZones, friendshipHill, makeDinosaurCollision } from './dinosaur-land';
import { makePlaygroundCollision, playSpawn, playgroundZones } from './playground-layout';
import type { StoryKind } from './cinematic';

export const worldIds=['jungle','beach','island','dinosaur','playground'] as const;
export type WorldId=typeof worldIds[number];
interface WorldBase {
  id:WorldId;
  title:WorldId;
  zones:Zone[];
  items:BananaSpec[];
  spawn:Point;
  destination:Point;
  releaseStatus:'released'|'coming-soon';
  collision:()=>CollisionMap;
}
export type AdventureWorldId=Exclude<WorldId,'playground'>;
export type WorldDefinition=WorldBase&({mode:'adventure';collectible:'banana'|'coconut'|'stripe'|'rescue';ending:StoryKind}|
  {mode:'free-play';collectible?:never;ending?:never});
export const adventures:Record<WorldId,WorldDefinition>={
  jungle:{mode:'adventure',id:'jungle',title:'jungle',collectible:'banana',zones,items:bananas,spawn,destination:picnic,releaseStatus:'released',ending:'picnic',collision:makeCollision},
  beach:{mode:'adventure',id:'beach',title:'beach',collectible:'coconut',zones:beachZones,items:coconuts,spawn:beachSpawn,destination:beachEnding,
    releaseStatus:'released',ending:'sandcastle',collision:makeBeachCollision},
  island:{mode:'adventure',id:'island',title:'island',collectible:'stripe',zones:islandZones,items:islandStripeItems,spawn:islandSpawn,
    destination:rainbowHill,releaseStatus:'released',ending:'rainbow',collision:makeIslandCollision},
  dinosaur:{mode:'adventure',id:'dinosaur',title:'dinosaur',collectible:'rescue',zones:dinosaurZones,
    items:babies.map(baby=>({...baby,bonus:false})),spawn:dinosaurSpawn,destination:friendshipHill,
    releaseStatus:'released',ending:'friendship',collision:makeDinosaurCollision},
  playground:{id:'playground',title:'playground',mode:'free-play',zones:playgroundZones,items:[],
    spawn:playSpawn,destination:playSpawn,releaseStatus:'released',collision:makePlaygroundCollision}
};
export const isWorld=(value:unknown):value is WorldId=>typeof value==='string'&&worldIds.some(id=>id===value);
export const released=(world:WorldId)=>adventures[world].releaseStatus==='released';
export const adventureZone=(definition:WorldDefinition,position:Point)=>definition.id==='island'?islandZoneAt(position):definition.id==='dinosaur'?dinosaurZoneAt(position):zoneAt(position,definition.zones);
