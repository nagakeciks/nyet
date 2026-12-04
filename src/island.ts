import { distance, pathDistance, point } from './level';
import type { Point, Zone } from './level';
import { CollisionMap } from './physics';

export const islandBounds=point(58,47);
export const islandSpawn=point(0,37);
export const rainbowHill=point(0,-1);
export const rainbowSky=point(0,-13);
export const islandLagoon={x:43,z:-31,radius:6.4};
export const giantTree={x:0,z:-39,radius:2.5};
export const crystalArch={x:42,z:1};
export const colourZones=['redGarden','pumpkinPatch','sunflowerMeadow','giantGrove','waterfallLagoon',
  'crystalCave','violetField'] as const;

export const stripes=[
  {id:'rainbow_red',name:'stripeRed',colour:'#f15d69',ground:'#e0b79e',zone:'redGarden',x:-36,z:24},
  {id:'rainbow_orange',name:'stripeOrange',colour:'#fb993d',ground:'#eedc9c',zone:'pumpkinPatch',x:-46,z:-2},
  {id:'rainbow_yellow',name:'stripeYellow',colour:'#f6cc37',ground:'#e9e9a2',zone:'sunflowerMeadow',x:-34,z:-28},
  {id:'rainbow_green',name:'stripeGreen',colour:'#55c271',ground:'#aed49d',zone:'giantGrove',x:1,z:-33},
  {id:'rainbow_blue',name:'stripeBlue',colour:'#40b3ef',ground:'#b1dac1',zone:'waterfallLagoon',x:32,z:-28},
  {id:'rainbow_indigo',name:'stripeIndigo',colour:'#6562dd',ground:'#b9c9d9',zone:'crystalCave',x:42,z:1},
  {id:'rainbow_violet',name:'stripeViolet',colour:'#bd6ce6',ground:'#d7beda',zone:'violetField',x:37,z:25}
] as const;
export const stripeById=new Map<string,(typeof stripes)[number]>(stripes.map(item=>[item.id,item]));

const junctions=[
  point(-31,21),point(-40,-1),point(-29,-23),point(0,-29),point(29,-22),point(38,1),point(31,21)
];
const corners=[point(-39,12),point(-37,-15),point(-17,-29),point(17,-29),point(36,-14),point(38,13),point(0,21.5)];
export const islandZones:Zone[]=stripes.map((item,i)=>({
  id:item.zone,path:i===1?[junctions[i],point(-37,-10),corners[i],point(-37,-19),junctions[i+1]]:
    [junctions[i],corners[i],junctions[(i+1)%junctions.length]],
  detour:i===5?[junctions[i],point(38,5.5),point(item.x,5.5),point(item.x,item.z)]:[junctions[i],point(item.x,item.z)],checkpoint:junctions[i],mainBananas:0,bonusBananas:0,colour:item.ground
}));
islandZones.push({
  id:'rainbowHill',path:[islandSpawn,point(0,28),point(0,12),rainbowHill],
  detour:[rainbowHill,point(0,-14),junctions[3]],checkpoint:islandSpawn,mainBananas:0,bonusBananas:0,colour:'#b0dda5'
});

export const islandRoutes=islandZones.flatMap(zone=>[zone.path,zone.detour]);
const bridgeSite=([x,z]:[number,number])=>({x,z,halfLength:3,halfWidth:2.3});
export const rainbowBridges=([[0,28],[-37,-15]] as [number,number][]).map(bridgeSite);
export const bridgePools=rainbowBridges.flatMap(deck=>[-1,1].map(side=>({x:deck.x+side*5.9,z:deck.z,radius:2.65})));
export const crystalGateRocks=[point(crystalArch.x-2.35,crystalArch.z),point(crystalArch.x+2.35,crystalArch.z)];
export const islandPillars=[point(-5.9,-6.8),point(5.9,-6.8)];
export const appleTrees=[point(-46,24),point(-46,17),point(-49,28),point(-30,33)];
export const islandSolids=[giantTree,...appleTrees.map(p=>({...p,radius:.46})),...crystalGateRocks.map(p=>({...p,radius:.92})),...islandPillars.map(p=>({...p,radius:.65}))];
export const islandRouteDistance=(p:Point)=>Math.min(...islandRoutes.map(route=>pathDistance(p,route)));
export const islandStripeItems=stripes.map(({id,zone,x,z})=>({id,zone,x,z,bonus:false}));

export const islandStops=colourZones.flatMap((zone,i)=>{
  const p=junctions[i],bend=corners[i];
  return [[zone,p.x,p.z],[zone,(p.x+bend.x)*.5,(p.z+bend.z)*.5]] as [typeof zone,number,number][];
});
export const islandBikeStart={x:5.5,z:35.5,heading:-2.82};

export function islandGround(p:Point) {
  const mound=Math.exp(-((p.x-rainbowHill.x)**2+(p.z-rainbowHill.z)**2)/130);
  return .33+.15*Math.sin(p.x*.17)*Math.cos(p.z*.18)+mound*1.75;
}

export function makeIslandCollision() {
  const map=new CollisionMap(islandBounds,islandSpawn,islandGround);
  for(const solid of islandSolids) map.add(solid);
  for(const pool of [islandLagoon,...bridgePools]) map.add({...pool,radius:pool.radius+.32});
  for(const deck of rainbowBridges) for(const side of [-1,1]) {
    map.add({x:deck.x+side*deck.halfWidth,z:deck.z,halfX:.15,halfZ:deck.halfLength});
  }
  // The island perimeter stays solid during jumps.
  for(const edge of [-1,1]) {
    map.add({x:edge*57.5,z:0,halfX:.23,halfZ:47});
    map.add({x:0,z:edge*46.5,halfX:58,halfZ:.23});
  }
  return map;
}

export function islandZoneAt(p:Point) {
  const hub=islandZones[islandZones.length-1];
  if(distance(p,rainbowHill)<10||Math.abs(p.x)<7&&p.z>17) return hub;
  let nearest=0;
  for(let i=1;i<stripes.length;i++) if(distance(p,stripes[i])<distance(p,stripes[nearest])) nearest=i;
  return islandZones[nearest];
}
