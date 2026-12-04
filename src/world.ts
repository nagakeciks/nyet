import * as T from 'three';
import { Batch, emitFronds, makeProp, mesh, palmFronds, palmTrunk, sphere, stone } from './art';
import { bananas, bounds, bridges, distance, point, pond, routeDistance, waterfall, zoneAt } from './level';
import type { Point } from './level';
import { banana, treasure } from './objects';
import { ground } from './physics';
import { fences, houses, rng, scenery, terrainSize } from './scenery-data';
import type { Prop } from './scenery-data';
import { CameraObstacles, FoliagePart } from './camera-obstacles';
import { buildings, flags, landmarks, signposts, woodwork } from './structures';

function sceneryShade() {
  const radii={tree:2.3,palm:1.17,rock:.94,mushroom:.82,log:1.97,shrub:0,flower:0};
  const cells=new Map<string,{x:number;z:number;radius:number}[]>();
  const size=6;
  for(const p of scenery) {
    const radius=radii[p.kind]*p.scale;
    if(radius===0) continue;
    const shade={x:p.x,z:p.z,radius};
    for(let z=Math.floor((p.z-radius)/size);z<=Math.floor((p.z+radius)/size);z++) {
      for(let x=Math.floor((p.x-radius)/size);x<=Math.floor((p.x+radius)/size);x++) {
        const key=x+','+z;
        const cell=cells.get(key);
        if(cell) cell.push(shade); else cells.set(key,[shade]);
      }
    }
  }
  return (p:Point)=>{
    const cell=cells.get(Math.floor(p.x/size)+','+Math.floor(p.z/size));
    let amount=0;
    if(cell) for(const shade of cell) {
      const t=Math.max(0,1-Math.hypot(p.x-shade.x,(p.z-shade.z)*1.38)/shade.radius);
      amount=Math.max(amount,t*t*.28);
    }
    return 1-amount;
  };
}

function propObstruction(obstacles:CameraObstacles,p:Prop) {
  const y=ground(p),s=p.scale;
  switch(p.kind) {
    case 'palm':
      obstacles.addSolid(p.x+.21*s,p.z,y,y+4.23*s,.61*s,.44*s);
      break;
    case 'tree':
      obstacles.addSolid(p.x,p.z,y,y+3.45*s,.46*s,.46*s);
      break;
    case 'rock':
      obstacles.addSolid(p.x,p.z,y,y+1.08*s,.94*s,.88*s);
      break;
    case 'mushroom':
      obstacles.addSolid(p.x,p.z,y,y+.98*s,.24*s,.25*s);
      obstacles.addSolid(p.x,p.z,y+.82*s,y+1.48*s,.84*s,.84*s);
      break;
    case 'log': {
      const sin=Math.abs(Math.sin(p.angle)),cos=Math.abs(Math.cos(p.angle));
      obstacles.addSolid(p.x,p.z,y,y+1.18*s,(1.61*cos+.62*sin)*s,(.62*cos+1.61*sin)*s);
      break;
    }
  }
}

function makeTerrain() {
  const geometry=new T.PlaneGeometry(terrainSize.x,terrainSize.z,210,148);
  geometry.rotateX(-Math.PI/2);
  const positions=geometry.getAttribute('position');
  const colours=new Float32Array(positions.count*3);
  const random=rng(716);
  const dirt=new T.Color(0xdaba78);
  const verge=new T.Color(0xb8c56c);
  const regional=new Map<string,T.Color>();
  const color=new T.Color();
  const shade=sceneryShade();
  for(let i=0;i<positions.count;i++) {
    const p=point(positions.getX(i),positions.getZ(i));
    const zone=zoneAt(p);
    let grass=regional.get(zone.id);
    if(!grass) { grass=new T.Color(zone.colour); regional.set(zone.id,grass); }
    const path=routeDistance(p)+Math.sin(p.x*1.6+p.z*.9)*.12+Math.cos(p.z*2.2)*.1;
    const sandMix=Math.max(0,Math.min(1,(2.03-path)/.79));
    const vergeMix=Math.max(0,Math.min(1,(2.7-path)/.85));
    color.copy(grass).lerp(verge,vergeMix*.67).lerp(dirt,sandMix);
    const d=distance(p,pond);
    const edge=Math.max(0,(Math.max(Math.abs(p.x)-bounds.x,Math.abs(p.z)-bounds.z))/9);
    color.multiplyScalar(1+Math.sin(p.x*.23+p.z*.25)*.065+Math.cos(p.x*.54-p.z*.51)*.034+random()*.047-edge*.14);
    color.multiplyScalar(shade(p)).toArray(colours,i*3);
    const bed=Math.max(0,Math.min(1,(pond.radius+.5-d)/.85));
    positions.setY(i,ground(p)-bed*.76+edge*1.6);
  }
  geometry.setAttribute('color',new T.BufferAttribute(colours,3));
  geometry.computeVertexNormals();
  const terrain=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));
  terrain.receiveShadow=true;
  return terrain;
}

function water(parent:T.Group) {
  const p=new T.Mesh(new T.CircleGeometry(pond.radius,64),new T.MeshStandardMaterial({color:0x54c2bc,roughness:.31,metalness:.08}));
  p.rotation.x=-Math.PI/2;
  p.position.set(pond.x,.135,pond.z);
  parent.add(p);
  const ripples=new T.Group();
  ripples.position.copy(p.position);
  parent.add(ripples);
  const random=rng(514);
  for(let i=0;i<19;i++) {
    const angle=random()*Math.PI*2;
    const rad=Math.sqrt(random())*7.45;
    const ring=new T.Mesh(new T.RingGeometry(.76,.81,28,1,random(),Math.PI*(1+random())),new T.MeshBasicMaterial({
      color:i%2===0?0xb5f1d2:0x78e5cc,transparent:true,opacity:.72,side:T.DoubleSide,depthWrite:false
    }));
    ring.rotation.x=-Math.PI/2; ring.scale.set(.74+i%4*.34,.36+i%3*.16,1);
    ring.position.set(Math.cos(angle)*rad,.015+i*.0005,Math.sin(angle)*rad);
    ripples.add(ring);
  }
  const rockwall=new Batch();
  for(let i=0;i<17;i++) {
    const x=waterfall.x+((i%6)-2.5)*1.46+random()*.52;
    const y=Math.floor(i/6)*1.5+.66;
    rockwall.add(stone,[0x9fa69c,0x889b92,0xa7afa0][i%3],x,y,waterfall.z-random()*1.8,
      1.35+random(),1.27+random()*.6,1.18+random(),random()*4);
  }
  rockwall.emit(parent);
  const cascades:T.Mesh<T.PlaneGeometry,T.MeshStandardMaterial>[]=[];
  for(let i=0;i<9;i++) {
    const ribbon=new T.Mesh(new T.PlaneGeometry(.59,4.67),new T.MeshStandardMaterial({
      color:i%3===0?0xc5efdf:0x65c9c5,side:T.DoubleSide,transparent:true,
      opacity:.77,roughness:.43,depthWrite:false
    }));
    ribbon.position.set(waterfall.x-2.36+i*.58,2.41,waterfall.z+.91+i%3*.049);
    ribbon.rotation.x=-.14; parent.add(ribbon); cascades.push(ribbon);
  }
  const foam=new Batch();
  for(let i=0;i<21;i++) foam.add(sphere,i%2?0xc7f1d9:0xa0e6cf,waterfall.x+(random()-.5)*5.75,
    .19+random()*.17,waterfall.z+1.55+random()*1.51,.27+random()*.44,.1+random()*.23,.31+random()*.38);
  foam.emit(parent);
  return (t:number)=>{
    for(const [i,r] of cascades.entries()) r.material.opacity=.62+Math.sin(t*3+i)*.19;
    for(const [i,object] of ripples.children.entries()) object.scale.z=1+Math.sin(t*1.3+i)*.08;
  };
}

export class World {
  readonly root=new T.Group();
  readonly terrain=makeTerrain();
  readonly cameraObstacles=new CameraObstacles();
  readonly collectibles=new Map<string,T.Group>();
  readonly chest=treasure();
  private readonly foliage=new T.Group();
  private readonly details=new T.Group();
  private readonly chunks:{x:number;z:number;chunk:T.Group}[]=[];
  private readonly butterflies:T.Group[]=[];
  private readonly clouds:T.Group[]=[];
  private readonly palms:T.Group[]=[];
  private readonly animateWater:(t:number)=>void;
  readonly language:(id:string)=>void;

  constructor() {
    this.root.add(this.terrain,this.foliage,this.details,this.chest.group);
    const batches=new Map<string,{basic:Batch;leaves:Batch}>();
    const details=new Map<string,Batch>();
    for(const [index,prop] of scenery.entries()) {
      const key=Math.floor(prop.x/32)+','+Math.floor(prop.z/32);
      if (!batches.has(key)) batches.set(key,{basic:new Batch(),leaves:new Batch()});
      if (!details.has(key)) details.set(key,new Batch());
      const batch=batches.get(key)!;
      const part=prop.kind==='tree'||prop.kind==='palm'||prop.kind==='shrub'?new FoliagePart():undefined;
      propObstruction(this.cameraObstacles,prop);
      if (prop.kind==='flower' && index%4!==0) makeProp(details.get(key)!,batch.leaves,prop);
      else makeProp(batch.basic,batch.leaves,prop,part);
      if(part) this.cameraObstacles.addFoliage(part);
    }
    for(const [key,batch] of batches) {
      const chunk=new T.Group();
      batch.basic.emit(chunk); emitFronds(batch.leaves,chunk);
      const [x,z]=key.split(',').map(Number);
      this.chunks.push({x:(x+.5)*32,z:(z+.5)*32,chunk});
      this.foliage.add(chunk);
      details.get(key)?.emit(this.details);
    }
    this.addStructuresToCamera();
    const structures=new Batch();
    buildings(structures); woodwork(structures); landmarks(structures,this.root);
    for(let i=0;i<37;i++) {
      const a=i*2.37;
      const x=-67+Math.cos(a)*(1.1+i%7*.22);
      const z=36+Math.sin(a)*(1.1+i%5*.29);
      makeProp(structures,structures,{ x,z,kind:'flower',scale:.77+i%4*.15,hue:i%4,angle:a });
    }
    for(let i=0;i<7;i++) {
      const x=15+i*1.04,z=12.3+Math.sin(i*.61)*.86;
      structures.add(stone,i%2?0xb5a897:0xb5b1a6,x,ground(point(x,z))+.025,z,.54,.13,.38,i*.83);
    }
    structures.emit(this.root);
    this.language=signposts(this.root);
    flags(this.root);
    this.animateWater=water(this.root);
    for(const b of bananas) {
      const object=banana();
      object.position.set(b.x,ground(b)+.84,b.z);
      object.rotation.z=-.34;
      this.collectibles.set(b.id,object);
      this.root.add(object);
    }

    const random=rng(1124);
    for(let i=0;i<14;i++) {
      const cloud=new T.Group();
      cloud.position.set((random()-.5)*200,17+random()*11,-121+random()*84);
      const batch=new Batch();
      for(let j=0;j<5;j++) batch.add(sphere,0xe2f0d8,j*2.75,Math.sin(j)*1.1,0,4.2,1.6+random(),2.5);
      batch.emit(cloud);
      this.root.add(cloud);
      this.clouds.push(cloud);
    }
    for(const [x,z] of [[-66,38],[-70,44],[-53,39],[11,38],[30,18],[-53,-38],[-62,-19],[73,-48]]) {
      const butterfly=new T.Group();
      const colors=[0xf3ae55,0xf6cc65,0xcd95de,0xf4889b];
      for(const side of [-1,1]) {
        const wing=new T.Group();
        wing.add(mesh(sphere,colors[Math.floor(random()*colors.length)],[.30,.065,.19],[side*.25,0,0]));
        wing.add(mesh(sphere,0xffe5ae,[.12,.06,.12],[side*.29,.029,.05]));
        butterfly.add(wing);
      }
      butterfly.userData.origin=new T.Vector3(x,1.5+random(),z);
      this.root.add(butterfly);
      this.butterflies.push(butterfly);
    }
    for(const [x,z] of [[-83,42],[-59,33],[7,39],[30,28],[-62,-48],[68,-54]]) {
      const top=palmFronds(0x5ca350);
      const y=ground(point(x,z));
      top.position.set(x+.54,y+4.84,z);
      this.cameraObstacles.addSolid(x+.21,z,y-.07,y+4.91,.61,.44);
      const base=new Batch();
      base.add(palmTrunk,0xa57d49,x,y+2.42,z,1,1.18,1);
      base.emit(this.root);
      this.root.add(top); this.palms.push(top);
    }
  }

  private addStructuresToCamera() {
    for(const h of houses) {
      const y=ground(h),s=h.size;
      this.cameraObstacles.addSolid(h.x,h.z,y,y+3.25*s,2.72*s,2.45*s);
      this.cameraObstacles.addSolid(h.x,h.z,y+3.22*s,y+4.9*s,2.91*s,2.83*s);
    }
    for(const fence of fences) {
      const y=ground(fence);
      this.cameraObstacles.addSolid(fence.x,fence.z,y-.18,y+1.49,fence.halfX,fence.halfZ);
    }
    for(const bridge of bridges) for(const side of [-1,1]) {
      const y=ground(bridge);
      this.cameraObstacles.addSolid(bridge.x,bridge.z+side*bridge.halfWidth,y-.35,y+1.56,bridge.halfLength,.17);
    }
    this.cameraObstacles.addSolid(waterfall.x,waterfall.z-1,-.4,4.65,4.74,1.67);
  }

  update(t:number,p:Point,collected:Set<string>,victory:boolean,low:boolean) {
    const visibleRadius=low?48:68;
    for(const {x,z,chunk} of this.chunks) {
      chunk.visible=Math.abs(p.x-x)<visibleRadius&&Math.abs(p.z-z)<visibleRadius;
    }
    this.details.visible=!low;
    let i=0;
    for(const b of bananas) {
      const object=this.collectibles.get(b.id)!;
      object.visible=!collected.has(b.id) && distance(p,b)<65;
      if(object.visible) {
        object.rotation.y=t*1.13+i*.69;
        object.position.y=ground(b)+.86+Math.sin(t*2.65+i)*.18;
      }
      i++;
    }
    const target=victory?-1.31:0;
    this.chest.lid.rotation.x+=(target-this.chest.lid.rotation.x)*.095;
    this.animateWater(t);
    for(const [i,butterfly] of this.butterflies.entries()) {
      butterfly.visible=!low;
      if(low) continue;
      const origin=butterfly.userData.origin as T.Vector3;
      butterfly.position.set(origin.x+Math.cos(t*.88+i)*1.6,origin.y+Math.sin(t*2.55+i)*.32,origin.z+Math.sin(t*.88+i)*1.87);
      butterfly.rotation.y=-t*.88-i;
      for(const [j,wing] of butterfly.children.entries()) wing.rotation.z=Math.sin(t*17+i)*(j===0?-.8:.8);
    }
    for(const [i,palm] of this.palms.entries()) palm.rotation.z=Math.sin(t*1.25+i)*.052;
    for(const [i,cloud] of this.clouds.entries()) cloud.position.x+=Math.cos(t*.05+i)*.009;
  }
}
