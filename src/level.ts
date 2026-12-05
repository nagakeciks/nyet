export interface Point { x: number; z: number }
export type ZoneId = 'home' | 'forest' | 'mushroom' | 'garden' | 'village' | 'arrival' | 'cove' | 'coconut' | 'crab' | 'sandcastle'
  | 'playground' | 'fernForest' | 'giantTreeValley' | 'fossilGarden' | 'volcanoValley' | 'friendshipHill'
  | 'redGarden' | 'pumpkinPatch' | 'sunflowerMeadow' | 'giantGrove' | 'waterfallLagoon' | 'crystalCave' | 'violetField' | 'rainbowHill';
export interface Zone {
  id: ZoneId;
  path: Point[];
  detour: Point[];
  checkpoint: Point;
  mainBananas: number;
  bonusBananas: number;
  colour: string;
}
export interface BananaSpec extends Point { id: string; zone: ZoneId; bonus: boolean }
export const point = (x: number, z: number): Point => ({ x, z });
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const line = (...coords: [number, number][]) => coords.map(([x, z]) => point(x, z));

export const bounds = { x: 90, z: 60 };
export const spawn = point(-73, 46);
export const picnic = point(77, -47);
export const pond = { x: -49, z: -27, radius: 10.1 };
export const waterfall = { x: -49, z: -35, radius: 4.5 };
export const bridges = [
  { x: 45, z: 46, halfLength: 6.5, halfWidth: 2.65 },
  { x: -33, z: -41, halfLength: 6.2, halfWidth: 2.65 }
];

export const zones: Zone[] = [
  { id: 'home', path: line([-73,46],[-60,46],[-48,44],[-35,35],[-20,37]),
    detour: line([-62,46],[-61,35],[-51,32],[-43,40]), checkpoint: point(-72,46),
    mainBananas: 8, bonusBananas: 2, colour: '#a3d35a' },
  { id: 'forest', path: line([-20,37],[3,46],[24,46],[38,46],[52,46],[69,40],[73,28],[67,20],[48,16]),
    detour: line([3,46],[8,33],[20,28],[28,33],[33,46]), checkpoint: point(-15,39),
    mainBananas: 11, bonusBananas: 4, colour: '#87c752' },
  { id: 'mushroom', path: line([48,16],[26,18],[3,9],[-22,19],[-45,16],[-61,12],[-68,0]),
    detour: line([8,11],[4,1],[-10,-3],[-23,5],[-29,18]), checkpoint: point(44,16),
    mainBananas: 7, bonusBananas: 3, colour: '#9ed263' },
  { id: 'garden', path: line([-68,0],[-68,-21],[-65,-35],[-54,-43],[-40,-41],[-26,-41],[-12,-34],[-5,-23]),
    detour: line([-68,-13],[-61,-10],[-53,-12],[-49,-14],[-40,-12],[-34,-16],[-29,-27],[-24,-33],[-13,-34]), checkpoint: point(-68,-6),
    mainBananas: 11, bonusBananas: 4, colour: '#91d368' },
  { id: 'village', path: line([-5,-23],[15,-25],[34,-34],[47,-44],[63,-47],[77,-47]),
    detour: line([51,-45],[54,-35],[66,-34],[72,-42],[72,-47]), checkpoint: point(0,-23.5),
    mainBananas: 8, bonusBananas: 2, colour: '#a8ce57' }
];

export function along(path: Point[], fraction: number): Point {
  const lengths = path.slice(1).map((end, i) => distance(end, path[i]));
  let left = lengths.reduce((sum, length) => sum + length, 0) * fraction;
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i]) {
      const t = left / lengths[i];
      return point(path[i].x + (path[i+1].x-path[i].x)*t, path[i].z + (path[i+1].z-path[i].z)*t);
    }
    left -= lengths[i];
  }
  return path[path.length-1];
}

export function segmentDistance(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.min(1, Math.max(0, ((p.x-a.x)*dx + (p.z-a.z)*dz)/(dx*dx+dz*dz)));
  return Math.hypot(p.x-a.x-t*dx, p.z-a.z-t*dz);
}

export function pathDistance(p: Point, path: Point[]) {
  let nearest = Infinity;
  for (let i=1;i<path.length;i++) nearest = Math.min(nearest,segmentDistance(p,path[i-1],path[i]));
  return nearest;
}

export function zoneAt(p: Point, regions=zones) {
  let nearest = regions[0];
  let best = Infinity;
  for (const zone of regions) {
    const score = Math.min(pathDistance(p,zone.path),pathDistance(p,zone.detour)+1);
    if (score < best) { nearest = zone; best = score; }
  }
  return nearest;
}

export const makeCollectibles=(regions:Zone[],prefix=''):BananaSpec[]=>regions.flatMap(zone => [
  ...Array.from({length: zone.mainBananas}, (_, i) => ({
    ...along(zone.path, 0.06 + 0.87 * i / (zone.mainBananas-1)),
    id: prefix+zone.id+'-'+(i+1), zone:zone.id, bonus:false
  })),
  ...Array.from({length: zone.bonusBananas}, (_, i) => ({
    ...along(zone.detour, (i+1)/(zone.bonusBananas+1)),
    id: prefix+zone.id+'-'+(zone.mainBananas+i+1), zone:zone.id, bonus:true
  }))
]);
export const bananas=makeCollectibles(zones);
export const bananaIds = new Set(bananas.map(banana => banana.id));
export const totalBananas = bananas.length;
export const routeDistance = (p: Point) => Math.min(...zones.map(zone =>
  Math.min(pathDistance(p, zone.path), pathDistance(p, zone.detour))));
