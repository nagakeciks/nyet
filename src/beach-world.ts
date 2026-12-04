import * as T from 'three';
import { Batch, cube, disc, mesh, palmFronds, palmTrunk, sphere, stone, trunk } from './art';
import { beachBounds, beachGround, beachHuts, beachPalms, beachRocks, beachRouteDistance, beachZones, boardwalk, shoreline, coconuts, tidePools } from './beach';
import { CameraObstacles } from './camera-obstacles';
import { updateCollectibles } from './environment';
import { distance, point } from './level';
import type { Point } from './level';
import { message } from './locale';
import type { Language } from './persistence';
import { rng } from './scenery-data';
import { coconut } from './coconut';
import { rail } from './structures';

function sand() {
  const geometry=new T.PlaneGeometry((beachBounds.x+7)*2,(beachBounds.z+6)*2,145,99);
  geometry.rotateX(-Math.PI/2);
  const position=geometry.getAttribute('position');
  const colours=new Float32Array(position.count*3);
  const dry=new T.Color(0xf2d48d),wet=new T.Color(0xedbe78),dune=new T.Color(0xffe3a6);
  const colour=new T.Color();
  for(let i=0;i<position.count;i++) {
    const p=point(position.getX(i),position.getZ(i));
    const y=beachGround(p);
    const submerged=p.z<shoreline-1;
    position.setY(i,submerged?y-.50:y);
    colour.copy(dry).lerp(wet,Math.max(0,1-Math.abs(p.z-shoreline)/9)*.7).lerp(dune,Math.min(.6,y));
    const path=beachRouteDistance(p);
    colour.multiplyScalar(1+Math.cos(p.x*.47+p.z*.65)*.034-.044*Math.min(1,path/7));
    colour.toArray(colours,i*3);
  }
  geometry.setAttribute('color',new T.BufferAttribute(colours,3));
  geometry.computeVertexNormals();
  const terrain=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));
  terrain.receiveShadow=true;
  return terrain;
}

function pool(parent:T.Group,p:Point,r:number,depth:number) {
  const object=new T.Mesh(new T.CircleGeometry(r,38),new T.MeshStandardMaterial({color:0x57c7c7,roughness:.72}));
  object.rotation.x=-Math.PI/2;
  object.position.set(p.x,depth,p.z);
  parent.add(object);
}

function crab() {
  const group=new T.Group();
  group.add(mesh(sphere,0xf4745e,[.48,.27,.37],[0,.28,0]));
  for(const side of [-1,1]) {
    for(let i=0;i<3;i++) {
      const leg=mesh(sphere,0xe75e48,[.29,.058,.052],[side*.45,.14,.24-i*.25]);
      leg.rotation.y=side*(.35-i*.33);
      group.add(leg);
    }
    group.add(mesh(sphere,0xff9965,[.24,.13,.17],[side*.58,.34,.32]));
    group.add(mesh(sphere,0xfff6d8,[.09,.135,.09],[side*.14,.50,.25]));
    group.add(mesh(sphere,0x543832,[.049,.067,.037],[side*.14,.52,.326]));
  }
  return group;
}

export class BeachWorld {
  readonly root=new T.Group();
  readonly terrain=sand();
  readonly cameraObstacles=new CameraObstacles();
  readonly collectibles=new Map<string,T.Group>();
  private readonly moving:{object:T.Object3D;point:Point;phase:number}[]=[];
  private readonly palms:T.Group[]=[];
  private readonly waves:T.InstancedMesh;
  private readonly waveTransform=new T.Object3D();
  private readonly signs:{object:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>;canvas:HTMLCanvasElement;key:typeof beachZones[number]['id']}[]=[];
  constructor() {
    this.root.add(this.terrain);
    const batch=new Batch();
    const ocean=new T.Mesh(new T.PlaneGeometry(340,130),new T.MeshStandardMaterial({color:0x44b9c7,roughness:.79}));
    ocean.rotation.x=-Math.PI/2;
    ocean.position.set(0,.06,-101);
    this.root.add(ocean);
    const waveMaterial=new T.MeshBasicMaterial({color:0xd5ffff,transparent:true,opacity:.52,depthWrite:false});
    this.waves=new T.InstancedMesh(new T.PlaneGeometry(1,1),waveMaterial,42);
    this.waves.frustumCulled=false;
    this.root.add(this.waves);
    const random=rng(6413);
    for(let i=0;i<12;i++) {
      const x=-126+i*21+random()*7,z=-84-random()*24;
      batch.add(sphere,0x83be97,x,.15,z,6+random()*4,2.3+random()*3,4+random()*3);
      batch.add(sphere,0xb2ce96,x-1,1.6,z-1,3.7,3.1,3.8);
    }
    for(const p of tidePools) {
      pool(this.root,p,p.radius,beachGround(p)+.09);
      for(let i=0;i<17;i++) {
        const a=i/17*Math.PI*2;
        const x=p.x+Math.cos(a)*p.radius,z=p.z+Math.sin(a)*p.radius;
        batch.add(stone,i%2?0xe7c7ac:0xd8b3a1,x,beachGround(point(x,z))+.16,z,.54,.42,.57,a);
      }
    }
    rail(batch,point(0,shoreline),76,false,beachGround);
    for(let n=-boardwalk.halfLength;n<=boardwalk.halfLength;n+=.52) {
      const p=point(boardwalk.x+n,boardwalk.z);
      batch.add(cube,n%3===0?0xc18053:0xda9f70,p.x,beachGround(p)+.045,p.z,.48,.09,3.3);
    }
    for(const side of [-1,1]) {
      const p=point(boardwalk.x,boardwalk.z+side*boardwalk.halfWidth);
      rail(batch,p,boardwalk.halfLength,false,beachGround,true);
      this.cameraObstacles.addSolid(p.x,p.z,beachGround(p)-.12,beachGround(p)+1.54,boardwalk.halfLength,.16);
    }
    for(const hut of beachHuts) {
      const {x,z,s,colour}=hut,y=beachGround(hut);
      batch.add(cube,0xf6d2a1,x,y+1.22*s,z,4.2*s,2.5*s,3.5*s);
      batch.add(cube,0xb27254,x,y+.89*s,z+1.77*s,1.03*s,1.78*s,.13*s);
      batch.add(cube,0x66b6b4,x+1.12*s,y+1.38*s,z+1.78*s,.82*s,.68*s,.16*s);
      for(const side of [-1,1]) {
        batch.add(cube,colour,x+side*1.1*s,y+2.71*s,z,2.6*s,.25*s,4.05*s,0,0,-side*.43);
      }
      for(let j=0;j<7;j++) batch.add(cube,0xcb905d,x,y+(.32+j*.32)*s,z+1.765*s,4.14*s,.035*s,.055*s);
      this.cameraObstacles.addSolid(x,z,y,y+3.35*s,2.3*s,1.97*s);
    }
    for(const p of beachPalms) {
      const y=beachGround(p);
      batch.add(palmTrunk,0xb68150,p.x,y+2.05*p.s,p.z,p.s,p.s,p.s);
      const crown=palmFronds(0x55aa72);
      crown.position.set(p.x+.54*p.s,y+4.10*p.s,p.z);
      crown.scale.setScalar(p.s);
      this.root.add(crown); this.palms.push(crown);
      batch.add(sphere,0xc49849,p.x+.50*p.s,y+3.88*p.s,p.z+.18*p.s,.27*p.s,.30*p.s,.25*p.s);
      this.cameraObstacles.addSolid(p.x+.22*p.s,p.z,y,y+4.2*p.s,.59*p.s,.46*p.s);
    }
    for(const p of beachRocks) {
      const y=beachGround(p),i=Math.round(p.x+p.z);
      batch.add(stone,i%2?0xe8b5a5:0xd8cbb6,p.x,y+.39*p.s,p.z,p.s,.68*p.s,.84*p.s,i*.7);
      this.cameraObstacles.addSolid(p.x,p.z,y,y+1.1*p.s,p.s,.85*p.s);
    }
    for(const [i,[x,z]] of [[-68,20],[-62,17],[-57,22],[-55,10],[-45,-8],[-37,-26],[-10,9],[25,5],[38,-20],[50,-12],[60,7],[68,9]].entries()) {
      const y=beachGround(point(x,z));
      batch.add(trunk,0xd6945e,x,y+1.3,z,.065,2.55,.065);
      for(const j of [0,1,2,3,4,5,6,7]) {
        const fan=new T.ConeGeometry(1.46,.46,8,1,false,j*Math.PI/4,Math.PI/4);
        const top=mesh(fan,j%2?[0xf0848d,0x64c9c1,0xf4bd68,0x9a91ce][i%4]:0xffedc4,[1,1,1],[x,y+2.64,z]);
        // Each striped sector has its own side, but the umbrella is decorative.
        this.root.add(top);
      }
      batch.add(cube,0xf2aa7e,x+.9,y+.09,z+.38,1.32,.13,.72,i*.2);
    }
    for(const [i,[x,z]] of [[-41,-22],[-14,16],[18,0],[29,-12],[34,-18],[41,-19],[43,-11],[58,4]].entries()){
      const object=crab();
      const p=point(x,z);
      object.position.set(x,beachGround(p),z);
      this.moving.push({object,point:p,phase:i*.7});
      this.root.add(object);
    }
    for(let i=0;i<4;i++){
      const x=-66+i*42,z=-49-i*5;
      const boat=new T.Group();
      boat.position.set(x,.15,z);
      boat.add(mesh(sphere,0xdb8864,[1.7,.29,.60],[0,0,0]));
      boat.add(mesh(trunk,0xab7654,[.063,2.7,.063],[0,1.5,0]));
      const sailShape=new T.Shape();
      sailShape.moveTo(0,0);sailShape.lineTo(1.5,0);sailShape.lineTo(0,2.25);
      const sail=new T.Mesh(new T.ShapeGeometry(sailShape),new T.MeshStandardMaterial({
        color:[0xf3d488,0xffddd2,0xfaf4d9,0xe29c80][i],side:T.DoubleSide
      }));
      sail.position.set(.07,.48,0);
      boat.add(sail); this.root.add(boat); this.moving.push({object:boat,point:point(x,z),phase:i});
    }
    for(let i=0;i<380;i++){
      const x=(random()-.5)*146,z=-34+random()*73;
      const p=point(x,z);
      if(beachRouteDistance(p)<2||tidePools.some(pool=>distance(p,pool)<pool.radius+1)||x>53&&z>3) continue;
      const y=beachGround(p);
      const tint=[0xef986d,0xf3adab,0xf0cc78,0x85b991][i%4];
      batch.add(sphere,tint,x,y+.17,z,.20+(i%5)*.035,.19,.17,i);
      if(i%3===0) batch.add(sphere,0x7eb98a,x+.18,y+.07,z,.25,.075,.13,i);
      if(i%67===0) {
        batch.add(trunk,0xa67e65,x,y+.22,z,.23,1.7,.23,i,0,Math.PI/2);
      }
    }
    for(const [i,zone] of beachZones.entries()) {
      const {x,z}=zone.checkpoint,y=beachGround(zone.checkpoint);
      batch.add(disc,0xd5a86f,x,y+.035,z,.91,.09,.91);
      batch.add(disc,0xffe7ac,x,y+.08,z,.71,.075,.71);
      const pos=point(x+(i%2?-2.7:2.7),z-2.2);
      const height=beachGround(pos);
      batch.add(trunk,0xad754c,pos.x,height+.85,pos.z,.09,1.8,.09);
      const canvas=document.createElement('canvas');canvas.width=384;canvas.height=118;
      const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
      const panel=new T.Mesh(new T.PlaneGeometry(3.15,.94),new T.MeshBasicMaterial({map:texture,alphaTest:.5,side:T.DoubleSide}));
      panel.position.set(pos.x,height+1.62,pos.z);
      this.signs.push({object:panel,canvas,key:zone.id}); this.root.add(panel);
    }
    batch.emit(this.root);
    for(const [i,item] of coconuts.entries()) {
      const object=coconut(i);
      object.position.set(item.x,beachGround(item)+.56,item.z);
      this.collectibles.set(item.id,object);
      this.root.add(object);
    }
    this.language('en');
  }

  language(id:string) {
    for(const {canvas,object,key} of this.signs) {
      const ctx=canvas.getContext('2d')!;
      ctx.fillStyle='#3e7779';ctx.fillRect(0,0,384,118);
      ctx.fillStyle='#fff4d8';ctx.fillRect(12,12,360,94);
      ctx.fillStyle='#2d595d';ctx.font='bold 33px system-ui';ctx.textBaseline='middle';ctx.textAlign='center';
      ctx.fillText(message(id as Language,key),192,61,330);
      object.material.map!.needsUpdate=true;
    }
  }

  update(time:number,p:Point,collected:Set<string>,low:boolean) {
    updateCollectibles(coconuts,this.collectibles,beachGround,time,p,collected,.57);
    const waves=low?18:42;
    this.waves.count=waves;
    for(let i=0;i<waves;i++) {
      const phase=time*.72+i*.93,angle=Math.sin(phase)*.06;
      this.waveTransform.position.set((i%15-7)*10.5+Math.sin(phase)*1.3,.095+i*.0003,-39-Math.floor(i/15)*12-Math.cos(phase)*1.3);
      this.waveTransform.rotation.set(-Math.PI/2,0,angle);
      this.waveTransform.scale.set(3.1+Math.sin(phase)*1.03,.17+i%3*.09,1);
      this.waveTransform.updateMatrix();
      this.waves.setMatrixAt(i,this.waveTransform.matrix);
    }
    this.waves.instanceMatrix.needsUpdate=true;
    for(const [i,entry] of this.moving.entries()) {
      const turn=time*.55+entry.phase;
      entry.object.position.x=entry.point.x+Math.sin(turn)*(i<8?1.5:4.4);
      entry.object.position.y=i<8?beachGround(point(entry.object.position.x,entry.point.z)):.19+Math.sin(turn)*.07;
      entry.object.rotation.y=Math.sin(turn)*.2;
    }
    for(const [i,palm] of this.palms.entries()) palm.rotation.z=Math.sin(time*.89+i)*.042;
  }
}
