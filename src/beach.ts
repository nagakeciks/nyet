import { makeCollectibles, pathDistance, point } from './level';
import type { Point, Zone } from './level';
import { CollisionMap } from './physics';

const path=(coords:[number,number][])=>coords.map(([x,z])=>point(x,z));
const zone=(id:Zone['id'],route:[number,number][],branch:[number,number][],main:number,extra:number,colour:number):Zone=>({
  id,path:path(route),detour:path(branch),checkpoint:point(...route[0]),mainBananas:main,bonusBananas:extra,colour:'#'+colour.toString(16).padStart(6,'0')
});
export const beachBounds={x:77,z:43};
export const beachSpawn=point(-65,26);
export const beachEnding=point(63,17);
export const castlePoint=point(68,14);
export const tidePools=[{x:-41,z:-13,radius:4.1},{x:-26,z:-34,radius:2.45}];
export const shoreline=-36;
export const boardwalk={x:3,z:18,halfLength:6.5,halfWidth:1.65};
export const beachZones=[
  zone('arrival',[[-65,26],[-67,9],[-61,-1],[-51,-5]],[[-67,15],[-57,15],[-54,9],[-57,-2]],7,3,0xf4d487),
  zone('cove',[[-51,-5],[-53,-20],[-43,-30],[-29,-25],[-22,-16]],[[-52,-19],[-44,-23],[-37,-22],[-35,-15],[-28,-17]],10,5,0xf1d788),
  zone('coconut',[[-22,-16],[-16,-4],[-8,12],[-4,18],[10,18],[12,10]],[[-16,-4],[-23,4],[-19,12],[-12,19],[-7,19]],7,3,0xe8cf85),
  zone('crab',[[12,10],[20,-2],[29,-16],[42,-26],[53,-15]],[[21,-3],[31,1],[38,-6],[37,-15],[47,-17]],10,5,0xf0d784),
  zone('sandcastle',[[53,-15],[65,-12],[70,-1],[65,9],[63,17]],[[65,-12],[58,-7],[56,0],[61,8]],7,3,0xf4db9b)
];
export const coconuts=makeCollectibles(beachZones,'coconut-');
export const legacyBeachItems=new Map(coconuts.map(item=>[item.id.replace(/^coconut-/,'shell-'),item.id]));
export const beachRouteDistance=(p:Point)=>Math.min(...beachZones.map(region=>
  Math.min(pathDistance(p,region.path),pathDistance(p,region.detour))));
export const beachHuts=[
  {x:-71,z:28,s:1.0,colour:0xe68577},{x:-58,z:28,s:.83,colour:0x6fc9c0},
  {x:-48,z:-8,s:.68,colour:0x9b9ddd},{x:27,z:-5.5,s:.67,colour:0xefab75},
  {x:36,z:-24,s:.70,colour:0x73c6ce},{x:72,z:23,s:.95,colour:0xe6a56a},{x:58,z:23,s:.78,colour:0xef9697}
];
export const beachPalms=[
  [-73,12],[-60,18],[-57,6],[-50,1],[-61,-18],[-47,-34],[-34,-29],[-28,-10],[-31,3],
  [-21,21],[-14,25],[-5,8],[1,22],[11,26],[16,15],[15,-13],[22,-11],[25,-28],
  [40,-33],[47,-28],[50,-6],[54,5],[61,13],[73,-13],[73,11]
].map(([x,z],i)=>({x,z,s:.75+(i%5)*.1}));
export const beachRocks=[
  [-48,-32],[-35,-34],[-31,-30],[-39,-5],[-29,8],[-13,5.4],[-1,4],
  [6,25],[15,1],[18,-26],[26,-31],[43,-34],[48,-30],[58,-20],[63,-25],[70,-31]
].map(([x,z],i)=>({x,z,s:.62+(i%4)*.19}));

export function beachGround(p:Point) {
  return .17*Math.sin(p.x*.14)*Math.cos(p.z*.13)+.15+
    .38*Math.exp(-((p.x+12)**2+(p.z-26)**2)/240)+.30*Math.exp(-((p.x-31)**2+(p.z+5)**2)/185);
}
export function makeBeachCollision() {
  const map=new CollisionMap(beachBounds,beachSpawn,beachGround);
  map.add({x:0,z:shoreline-30,halfX:80,halfZ:30});
  for(const p of tidePools) map.add({...p,radius:p.radius+.55});
  for(const p of beachPalms) map.add({...p,radius:.46*p.s});
  for(const p of beachRocks) map.add({...p,radius:.88*p.s});
  for(const p of beachHuts) map.add({...p,halfX:2.2*p.s,halfZ:1.8*p.s});
  for(const s of [-1,1]) map.add({x:boardwalk.x,z:boardwalk.z+s*boardwalk.halfWidth,halfX:boardwalk.halfLength,halfZ:.13});
  map.add({...castlePoint,radius:2.3});
  return map;
}
