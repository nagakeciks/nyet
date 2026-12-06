import { distance, point } from './level';
import type { Point, Zone, ZoneId } from './level';
import { CollisionMap } from './physics';
import { rng } from './scenery-data';

export const dinosaurFamilies=['triceratops','brachiosaurus','stegosaurus','trex'] as const;
export type DinosaurFamily=typeof dinosaurFamilies[number];
export type BabyId=`${DinosaurFamily}-${1|2}`;

export const dinosaurSpawn=point(-38,27);
export const friendshipHill=point(0,-3);
export const dinosaurBounds=point(58,43);
export const dinosaurBikeStart={x:-43,z:25,heading:1.58};

const p=(...values:[number,number][])=>values.map(([x,z])=>point(x,z));
export const dinosaurZones:Zone[]=[
  {id:'fernForest',path:p([-49,29],[-33,27],[-15,20],[0,19],[20,23],[45,25]),checkpoint:point(-37,27),colour:'#96c96a'},
  {id:'giantTreeValley',path:p([45,25],[44,8],[37,-5],[43,-25]),checkpoint:point(39,21),colour:'#b0ce7c'},
  {id:'volcanoValley',path:p([43,-25],[23,-28],[1,-26],[-23,-27],[-44,-26]),checkpoint:point(35,-25),colour:'#edc380'},
  {id:'fossilGarden',path:p([-44,-26],[-39,-10],[-41,7],[-49,29]),checkpoint:point(-38,-23),colour:'#e6cf99'},
  {id:'friendshipHill',path:p([0,19],[0,-3],[0,-26]),detour:p([-39,-10],[-19,-7],[0,-3],[19,-8],[37,-5]),
    checkpoint:friendshipHill,colour:'#b6db82'}
].map(zone=>({detour:[],mainBananas:0,bonusBananas:0,...zone})) as Zone[];

interface Family {
  home:Point;
  facing:number;
  tint:string;
  babyRadius:number;
  motherRadius:number;
  gathering:Point;
}
export const families:Record<DinosaurFamily,Family>={
  triceratops:{home:point(-29,35),facing:Math.PI,tint:'#e46b88',babyRadius:.62,motherRadius:1.27,gathering:point(-12,-8)},
  brachiosaurus:{home:point(49,16),facing:-Math.PI/2,tint:'#389b70',babyRadius:.72,motherRadius:1.74,gathering:point(-5,-13)},
  stegosaurus:{home:point(-47,-25),facing:Math.PI/2,tint:'#8172c6',babyRadius:.65,motherRadius:1.30,gathering:point(5,-13)},
  trex:{home:point(45,-30),facing:-.8,tint:'#d07926',babyRadius:.64,motherRadius:1.63,gathering:point(12,-8)}
};

export interface BabySpec extends Point {id:BabyId;family:DinosaurFamily;name:string;zone:ZoneId;slot:0|1}
export const babies:BabySpec[]=[
  {id:'triceratops-1',family:'triceratops',name:'Trixie',zone:'giantTreeValley',slot:0,x:31,z:27},
  {id:'triceratops-2',family:'triceratops',name:'Trico',zone:'fossilGarden',slot:1,x:-33,z:-23},
  {id:'brachiosaurus-1',family:'brachiosaurus',name:'Brachy',zone:'fernForest',slot:0,x:-33,z:14},
  {id:'brachiosaurus-2',family:'brachiosaurus',name:'Bree',zone:'volcanoValley',slot:1,x:29,z:-24},
  {id:'stegosaurus-1',family:'stegosaurus',name:'Steggy',zone:'giantTreeValley',slot:0,x:34,z:7},
  {id:'stegosaurus-2',family:'stegosaurus',name:'Stella',zone:'friendshipHill',slot:1,x:13,z:-17},
  {id:'trex-1',family:'trex',name:'Rexy',zone:'fossilGarden',slot:0,x:-32,z:-5},
  {id:'trex-2',family:'trex',name:'Roro',zone:'fernForest',slot:1,x:-16,z:25}
];
export const babyIds=new Set<string>(babies.map(baby=>baby.id));

export function familySpot(family:DinosaurFamily,slot:0|1,celebration=false) {
  const {home,gathering,facing,motherRadius,babyRadius}=families[family];
  const center=celebration?gathering:home;
  const angle=(celebration?0:facing)+(slot===0?-.70:.70);
  const spacing=motherRadius+babyRadius+.85;
  return point(center.x+Math.sin(angle)*spacing,center.z+Math.cos(angle)*spacing);
}

export const dinosaurStops:[ZoneId,number,number][]=[
  ['fernForest',-37,25],['fernForest',-19,21],['fernForest',14,24],
  ['giantTreeValley',40,25],['giantTreeValley',38,8],['giantTreeValley',39,-10],
  ['fossilGarden',-39,-19],['fossilGarden',-39,7],['fossilGarden',-26,-11],
  ['volcanoValley',32,-28],['volcanoValley',16,-31],['volcanoValley',-13,-29],
  ['friendshipHill',-14,6],['friendshipHill',15,8]
];

export const dinosaurPools=[{x:-18,z:5,radius:5.1},{x:22,z:3,radius:5.45}];
export const dinosaurFalls=point(26,4);
export const dinosaurVolcano=point(44,-47);

export function dinosaurGround(p:Point) {
  const mound=Math.exp(-Math.pow(distance(p,friendshipHill)/16.5,2))*1.24;
  let depth=0;
  for(const pool of dinosaurPools) depth=Math.max(depth,Math.max(0,Math.min(1,(pool.radius-distance(p,pool))/.95))*.87);
  return .21*Math.sin(p.x*.11)*Math.cos(p.z*.16)+.13*Math.sin(p.z*.17)+mound+.18-depth;
}

const routes=dinosaurZones.flatMap(zone=>[zone.path,zone.detour]).filter(route=>route.length>1);
export function dinosaurPathDistance(p:Point) {
  let nearest=Infinity;
  for(const route of routes) for(let i=1;i<route.length;i++) {
    const a=route[i-1],b=route[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz)));
    nearest=Math.min(nearest,Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz));
  }
  return nearest;
}

type Landmark=Point & {kind:'tree'|'fern'|'rock'|'fossil';size:number;angle:number;radius:number};
const landmark=(kind:Landmark['kind'],p:Point,size:number,angle:number):Landmark=>({
  ...p,kind,size,angle,radius:size*({tree:.31,fern:.29,rock:.80,fossil:.59}[kind])
});
export const dinosaurLandmarks:Landmark[]=[
  landmark('tree',point(42,15),4.8,.4),landmark('tree',point(46,9),3,.9),
  landmark('tree',point(28,15),3.8,1.1),landmark('rock',point(-23,13),2.5,.2),
  landmark('fossil',point(-49,-13),2.30,1.3),landmark('fossil',point(-43,-32),2.1,-.8),
  landmark('rock',dinosaurFalls,2.1,.7),landmark('rock',point(24,2),1.65,0)
];
const random=rng(7028);
const safePlaces=[dinosaurSpawn,friendshipHill,...babies,...dinosaurStops.map(([,x,z])=>point(x,z)),
  ...dinosaurFamilies.flatMap(f=>[families[f].home,familySpot(f,0),familySpot(f,1)])];
for(let i=0;i<240;i++) {
  const p=point((random()-.5)*111,(random()-.5)*81);
  const near=distance(p,friendshipHill);
  if(near<18||dinosaurPathDistance(p)<5.8||dinosaurPools.some(pool=>distance(p,pool)<pool.radius+1.8)||
    safePlaces.some(target=>distance(p,target)<5.5)||dinosaurLandmarks.some(o=>distance(p,o)<o.radius+2.3)) continue;
  const kind=p.x<-9&&p.z>5?'fern':p.x>16&&p.z>-17?'tree':p.x<-20&&p.z<0?'fossil':'rock';
  const size=kind==='tree'?2.05+random()*1.8:.65+random()*(kind==='fern'?1.65:1);
  dinosaurLandmarks.push(landmark(kind,p,size,random()*Math.PI*2));
}

const homes=new WeakMap<CollisionMap,Map<DinosaurFamily,Point & {radius:number}>>();

export function setDinosaurHome(map:CollisionMap,family:DinosaurFamily,blocked:boolean) {
  const occupied=homes.get(map);
  if(!occupied) return;
  const previous=occupied.get(family);
  if(blocked&&!previous) {
    const {home,motherRadius}=families[family];
    const circle={...home,radius:motherRadius};
    occupied.set(family,circle);
    map.add(circle);
  } else if(!blocked&&previous) {
    map.remove(previous);
    occupied.delete(family);
  }
}

export function makeDinosaurCollision(withHomes=true) {
  const map=new CollisionMap(dinosaurBounds,dinosaurSpawn,dinosaurGround);
  for(const object of dinosaurLandmarks) map.add({x:object.x,z:object.z,radius:object.radius});
  for(const x of [-3.65,3.65]) map.add({x,z:friendshipHill.z-4.8,radius:.68});
  for(const pool of dinosaurPools) map.add({...pool,radius:pool.radius+.40});
  if(withHomes) {
    homes.set(map,new Map());
    for(const family of dinosaurFamilies) setDinosaurHome(map,family,true);
  }
  return map;
}

export function dinosaurZoneAt(p:Point) {
  if(distance(p,friendshipHill)<17) return dinosaurZones[4];
  return dinosaurZones[p.z>=0?(p.x<0?0:1):(p.x<0?3:2)];
}
