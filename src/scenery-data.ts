import { bounds, bridges, picnic, distance, point, pond, routeDistance, waterfall, zones } from './level';
import type { Point } from './level';
import { CollisionMap } from './physics';

export interface Prop extends Point { kind: 'palm'|'tree'|'rock'|'mushroom'|'shrub'|'flower'|'log'; scale: number; hue: number; angle: number }
export const houses = [
  {x:-72,z:35,size:1.17,colour:0xd66a46}, {x:54,z:-53,size:.92,colour:0xe86c55},
  {x:65,z:-39,size:.88,colour:0x60ac88}, {x:77,z:-37,size:.95,colour:0xeaa745},
  {x:80,z:-54,size:.9,colour:0x9276be}
];
export const fences = [
  {x:-77,z:39,halfX:2.1,halfZ:.17}, {x:-66.5,z:38,halfX:2.4,halfZ:.17},
  {x:-63,z:29,halfX:5.3,halfZ:.18}, {x:60,z:-55,halfX:4.1,halfZ:.18},
  {x:82,z:-42,halfX:.18,halfZ:4.1}
];
export const signs = [
  {x:-66,z:49,dx:1,dz:0,zone:'home'}, {x:-22,z:33,dx:1,dz:.3,zone:'forest'},
  {x:48,z:13,dx:-1,dz:0,zone:'mushroom'}, {x:-62.6,z:3,dx:0,dz:-1,zone:'garden'},
  {x:-4,z:-27,dx:1,dz:0,zone:'village'}, {x:71,z:-50,dx:1,dz:0,zone:'village'}
] as const;

const signature: Prop[] = [
  {kind:'tree',x:-81,z:35,scale:1.2,hue:1,angle:2},
  {kind:'palm',x:-57,z:40,scale:1.3,hue:1,angle:1},
  {kind:'palm',x:0,z:39,scale:1.6,hue:0,angle:2},
  {kind:'palm',x:16,z:51,scale:1.6,hue:0,angle:0},
  {kind:'log',x:24,z:39,scale:1.0,hue:0,angle:-.3},
  {kind:'mushroom',x:30,z:23,scale:2.6,hue:0,angle:.5},
  {kind:'mushroom',x:25,z:26,scale:1.7,hue:2,angle:1},
  {kind:'mushroom',x:9,z:18,scale:2.5,hue:1,angle:2},
  {kind:'log',x:-20.8,z:11.1,scale:1.25,hue:0,angle:.65},
  {kind:'mushroom',x:-34,z:22,scale:2.1,hue:2,angle:1},
  {kind:'mushroom',x:-52,z:10,scale:2.0,hue:0,angle:0},
  {kind:'tree',x:-63,z:-7,scale:1.4,hue:2,angle:2},
  {kind:'rock',x:-59,z:-30,scale:1.85,hue:2,angle:3},
  {kind:'palm',x:-21,z:-43.5,scale:1.15,hue:1,angle:1}
];

export function rng(seed: number) {
  let value=seed>>>0;
  return () => {
    value=(Math.imul(value,1664525)+1013904223)>>>0;
    return value/4294967296;
  };
}

export function rockRing() {
  return Array.from({length:41},(_,i) => {
    const a=i/41*Math.PI*2;
    const p=point(pond.x+Math.cos(a)*(pond.radius+.18),pond.z+Math.sin(a)*(pond.radius+.18));
    return {...p,scale:.83+(i%5)*.12,angle:a,hue:i%3,kind:'rock' as const};
  });
}

export const scenery = (() => {
  const random=rng(49181);
  const prop = (x:number,z:number,kind:Prop['kind'],scale:number):Prop =>
    ({x,z,kind,scale,hue:Math.floor(random()*4),angle:random()*Math.PI*2});
  const result=[...signature,...rockRing()];
  const reserve = (p: Point) =>
    distance(p,pond)<pond.radius+2 || distance(p,waterfall)<waterfall.radius+2 ||
    distance(p,picnic)<6 || houses.some(h=>distance(p,h)<5) ||
    signs.some(s=>distance(p,s)<2.4) || fences.some(f=>distance(p,f)<Math.max(f.halfX,f.halfZ)+1.8);
  for (let i=0;i<1700;i++) {
    const x=(random()-.5)*174;
    const z=(random()-.5)*114;
    const p=point(x,z);
    if (reserve(p)) continue;
    const path=routeDistance(p);
    if (path<2.3) continue;
    const selection=random();
    if (path<5 || i>910) {
      if (selection<.63) result.push(prop(x,z,'flower',.55+random()*.85));
      else if (selection<.72) result.push(prop(x,z,'shrub',.46+random()*.48));
      continue;
    }
    if (result.some(other=>other.kind!=='flower' && other.kind!=='shrub' && distance(other,p)<3.35)) continue;
    const kind = selection<.33?'palm':selection<.49?'tree':selection<.67?'rock':selection<.82?'shrub':'mushroom';
    result.push(prop(x,z,kind,.65+random()*.63));
  }
  for (let x=-87;x<=87;x+=3) {
    for (const z of [-58,58]) result.push(prop(x,z,x%4===0?'tree':'shrub',1.75+random()*.6));
  }
  for (let z=-55;z<=55;z+=3) {
    for (const x of [-88,88]) result.push(prop(x,z,z%4===0?'rock':'shrub',1.85+random()*.6));
  }
  return result;
})();

export function makeCollision() {
  const map=new CollisionMap();
  map.add(pond);
  map.add(waterfall);
  for (const house of houses) map.add({...house,halfX:2.7*house.size,halfZ:2.4*house.size});
  for (const fence of fences) map.add(fence);
  for (const sign of signs) map.add({...sign,radius:.38});
  for (const bridge of bridges) for (const side of [-1,1]) {
    map.add({x:bridge.x,z:bridge.z+side*bridge.halfWidth,halfX:bridge.halfLength,halfZ:.16});
  }
  for (const p of scenery) {
    const radius={tree:.53,palm:.55,rock:.80,mushroom:.36,log:1.42,shrub:0,flower:0}[p.kind];
    if (radius>0) map.add({...p,radius:radius*p.scale});
  }
  return map;
}

export const zonePatches = zones.map(zone => ({
  ...zone, x:zone.path.reduce((sum,p)=>sum+p.x,0)/zone.path.length,
  z:zone.path.reduce((sum,p)=>sum+p.z,0)/zone.path.length
}));
export const terrainSize = {x:bounds.x*2+14,z:bounds.z*2+14};
