import * as T from 'three';
import { Batch, cube, disc, sphere, stone, trunk } from './art';
import { CameraObstacles, FoliagePart } from './camera-obstacles';
import { updateCollectibles } from './environment';
import { appleTrees, bridgePools, crystalArch, crystalGateRocks, giantTree, islandBounds, islandGround, islandLagoon, islandPillars,
  islandRouteDistance, islandStripeItems, islandZones, rainbowBridges, rainbowHill, rainbowSky, stripes } from './island';
import { distance, point } from './level';
import type { Point, ZoneId } from './level';
import { message } from './locale';
import type { Language } from './persistence';
import { RainbowDisplay, rainbowPiece } from './rainbow-visuals';
import { rng } from './scenery-data';
import { rail } from './structures';

const pools=[islandLagoon,...bridgePools];
const water=new T.MeshStandardMaterial({color:0x5bbfe2,roughness:.6});
const terrainMaterial=()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.91});
const crystal=new T.OctahedronGeometry(1);
const mt=new T.Color();
const pathTone=new T.Color('#fff0ba');

function makeTerrain() {
  const geometry=new T.PlaneGeometry((islandBounds.x+3)*2,(islandBounds.z+3)*2,108,86);
  geometry.rotateX(-Math.PI/2);
  const vertices=geometry.getAttribute('position');
  const colours=new Float32Array(vertices.count*3);
  const lawn=new T.Color('#b5df9a'),shore=new T.Color('#f6ddae');
  const palette=stripes.map(item=>new T.Color(item.ground));
  for(let i=0;i<vertices.count;i++) {
    const p=point(vertices.getX(i),vertices.getZ(i));
    const depth=pools.reduce((lowest,pool)=>Math.max(lowest,1-T.MathUtils.smoothstep(distance(p,pool),pool.radius-.58,pool.radius+.05)),0);
    vertices.setY(i,islandGround(p)-depth*.48);
    mt.copy(lawn);
    for(const [j,region] of stripes.entries()) mt.lerp(palette[j],Math.max(0,1-(distance(p,region)/25)**2)*.86);
    const lane=islandRouteDistance(p);
    mt.lerp(pathTone,1-T.MathUtils.smoothstep(lane,2.15,4.8));
    const edge=Math.max(Math.abs(p.x)-islandBounds.x,Math.abs(p.z)-islandBounds.z);
    mt.lerp(shore,T.MathUtils.smoothstep(edge,-3,1));
    mt.multiplyScalar(1+Math.sin(p.x*.46+p.z*.29)*.024).toArray(colours,i*3);
  }
  geometry.setAttribute('color',new T.BufferAttribute(colours,3));
  geometry.computeVertexNormals();
  const ground=new T.Mesh(geometry,terrainMaterial());
  ground.receiveShadow=true;
  return ground;
}

function pond(batch:Batch,p:Point,r:number,parent:T.Group) {
  const y=islandGround(p)-.09;
  const surface=new T.Mesh(new T.CircleGeometry(r,36),water);
  surface.rotation.x=-Math.PI/2;
  surface.position.set(p.x,y,p.z);
  parent.add(surface);
  for(let i=0;i<20;i++) {
    const a=i*Math.PI*.1,x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r;
    batch.add(stone,i%2?0xd9dfce:0xf1e6ce,x,islandGround(point(x,z))+.16,z,r*.095,.26,r*.11,a);
  }
}

function blowFlower(batch:Batch,p:Point,size:number,shade:string,seed:number,sunflower=false) {
  const y=islandGround(p);
  batch.add(trunk,0x55a269,p.x,y+size*.49,p.z,.053*size,size,.053*size);
  for(const side of [-1,1]) {
    batch.add(sphere,0x7ebc76,p.x+side*.22*size,y+.37*size,p.z,.25*size,.105*size,.15*size,0,0,side*.37);
  }
  for(let k=0;k<6;k++) {
    const a=k*Math.PI/3;
    batch.add(sphere,shade,p.x+Math.sin(a)*.28*size,y+size+Math.cos(a)*.28*size,p.z,
      .157*size,.196*size,.13*size,seed*.3,0,-a);
  }
  batch.add(sphere,sunflower?0x9a6239:0xffe49d,p.x,y+size,p.z+.10*size,.22*size,.21*size,.13*size);
}

function pumpkin(batch:Batch,p:Point,s:number) {
  const y=islandGround(p);
  for(let i=0;i<7;i++) {
    const a=i*Math.PI*2/7;
    batch.add(sphere,i%2?0xffaf48:0xf68631,p.x+Math.cos(a)*s*.29,y+s*.46,p.z+Math.sin(a)*s*.29,s*.44,s*.49,s*.47);
  }
  batch.add(trunk,0x608651,p.x+.04,y+s*.98,p.z,.1*s,.3*s,.1*s,0,0,.24);
}

function gem(batch:Batch,p:Point,s:number,shade:string) {
  batch.add(crystal,shade,p.x,islandGround(p)+s*.54,p.z,s*.29,s*.76,s*.32,p.x*.4,0,.16);
}

export class IslandWorld {
  readonly root=new T.Group();
  readonly terrain=makeTerrain();
  readonly cameraObstacles=new CameraObstacles();
  readonly collectibles=new Map<string,T.Group>();
  private readonly rainbow=new RainbowDisplay();
  private readonly signs:{canvas:HTMLCanvasElement;texture:T.CanvasTexture;key:ZoneId}[]=[];
  private readonly cloudlets=new T.Group();
  private readonly cascade=new T.InstancedMesh(stone,new T.MeshBasicMaterial({color:0xa7f2ff}),11);
  private readonly cursor=new T.Object3D();
  private readonly terrainTint=new T.Color(0xf1f3fc);
  private readonly restoredTint=new T.Color(0xfffcf4);

  constructor() {
    const batch=new Batch(),random=rng(9393);
    this.root.add(this.terrain,this.rainbow.root,this.cloudlets,this.cascade);
    this.rainbow.root.position.set(rainbowSky.x,islandGround(rainbowSky)+1.15,rainbowSky.z);
    this.restoreRainbow(0);
    this.cascade.frustumCulled=false;
    const sea=new T.Mesh(new T.PlaneGeometry(520,520),new T.MeshBasicMaterial({color:0x7ecfe1}));
    sea.rotation.x=-Math.PI/2;sea.position.y=-.45;
    this.root.add(sea);

    const clouds=new Batch();
    for(let i=0;i<15;i++) {
      const x=(i%5-2)*29+(random()-.5)*15;
      const z=i<10?-68-Math.floor(i/5)*38:-17+(i%5)*24;
      const y=11+random()*8;
      for(let k=0;k<5;k++) {
        clouds.add(sphere,k%2?0xfff6ed:0xfffcf7,x+(k-2)*1.85,y+Math.sin(k*Math.PI/4)*.85,z,
          1.8+random(),1.2+random()*.8,1.5+random());
      }
    }
    clouds.emit(this.cloudlets);
    for(const side of [-1,1]) {
      rail(batch,point(side*57.5,0),46.5,true,islandGround);
      rail(batch,point(0,side*46.5),57.5,false,islandGround);
    }
    for(const pool of pools) pond(batch,pool,pool.radius,this.root);
    for(const bridge of rainbowBridges) {
      for(let i=0;i<14;i++) {
        const p=point(bridge.x,bridge.z+(i-6.5)*.43);
        batch.add(cube,stripes[i%7].colour,p.x,islandGround(p)+.04,p.z,bridge.halfWidth*2,.14,.435);
      }
      for(const side of [-1,1]) {
        const p=point(bridge.x+side*bridge.halfWidth,bridge.z);
        rail(batch,p,bridge.halfLength,true,islandGround);
        this.cameraObstacles.addSolid(p.x,p.z,islandGround(p),islandGround(p)+1.34,.15,bridge.halfLength);
      }
    }

    for(const [i,region] of stripes.entries()) {
      for(let k=0;k<62;k++) {
        const p=point(region.x+(random()-.5)*33,region.z+(random()-.5)*25);
        if(Math.abs(p.x)>54||Math.abs(p.z)>43||islandRouteDistance(p)<3.6||distance(p,region)<2.45||
          distance(p,rainbowHill)<10||pools.some(pool=>distance(p,pool)<pool.radius+.8)||i===5&&Math.abs(p.x-crystalArch.x)<3.2) continue;
        const s=.52+random()*(i===2?1.8:1.17);
        if(i===1) pumpkin(batch,p,s);
        else if(i===5) gem(batch,p,s,k%2?'#8982f1':'#7fc2fa');
        else blowFlower(batch,p,s,region.colour,k,i===2);
      }
    }
    for(const [i,p] of [...appleTrees,giantTree].entries()) {
      const large=p===giantTree,s=large?2.75:1;
      const b=islandGround(p),part=new FoliagePart();
      batch.add(trunk,0x996957,p.x,b+1.8*s,p.z,.46*s,3.6*s,.47*s);
      for(let j=0;j<7;j++) {
        const a=j*Math.PI*2/7,x=p.x+Math.cos(a)*1.2*s,z=p.z+Math.sin(a)*1.2*s;
        const tint=large?[0x58ae88,0x86c974,0x44a480]:[0x71b480,0x94ca81,0x56a477];
        batch.add(sphere,tint[j%3],x,b+(3.75+(j%3)*.38)*s,z,1.41*s,1.43*s,1.31*s,0,0,0,part);
        if(!large) batch.add(sphere,0xe95c6a,x,b+3.18,z,.33,.36,.31,i*j,0,0,part);
      }
      this.cameraObstacles.addSolid(p.x,p.z,b,b+3.6*s,.46*s,.47*s);
      this.cameraObstacles.addFoliage(part);
    }
    for(const rock of crystalGateRocks) {
      const y=islandGround(rock);
      batch.add(stone,0x9a91cc,rock.x,y+1.68,rock.z,1.27,2.15,1.13);
      this.cameraObstacles.addSolid(rock.x,rock.z,y,y+3.36,.93,.93);
    }
    batch.add(stone,0xa7a2dd,crystalArch.x,islandGround(crystalArch)+3.58,crystalArch.z,3.17,.67,1.19);
    this.cameraObstacles.addSolid(crystalArch.x,crystalArch.z,islandGround(crystalArch)+2.85,islandGround(crystalArch)+4.25,3.1,1.1);
    for(const side of [-1,1]) for(let i=0;i<4;i++) {
      const x=crystalArch.x+side*(3.7+i%2*.65),z=crystalArch.z+(i-1.5)*1.95;
      gem(batch,point(x,z),.72+(i%4)*.24,i%2?'#7569dd':'#9bd4f6');
    }
    for(let i=0;i<11;i++) {
      const x=islandLagoon.x+(i%5-2)*.97,z=islandLagoon.z-3.1-(i%3)*.91;
      batch.add(stone,i%2?0xa6a4c4:0xc7c5d2,x,islandGround(islandLagoon)+2.32,z,1.48,2.8+(i%3)*.35,1.38);
    }
    const falls=new T.Mesh(new T.CylinderGeometry(.68,.88,4.6,12),new T.MeshBasicMaterial({color:0x79d7f1}));
    falls.scale.z=.31;
    falls.position.set(islandLagoon.x,islandGround(islandLagoon)+2.46,islandLagoon.z-2.15);
    falls.rotation.x=-.095;
    this.root.add(falls);
    for(let i=0;i<130;i++) {
      const p=point((random()-.5)*108,(random()-.5)*80);
      if(islandRouteDistance(p)<3.15||distance(p,rainbowHill)<9||
        pools.some(pool=>distance(p,pool)<pool.radius+1)) continue;
      const y=islandGround(p),s=.20+random()*.53;
      batch.add(sphere,i%4===0?0xf2e6ae:0x94c98b,p.x,y+.08,p.z,s,.10,s*.62);
    }
    for(const [i,p] of islandPillars.entries()) {
      const y=islandGround(p),shade=stripes[i?4:0].colour;
      batch.add(trunk,0xe3cfa6,p.x,y+1.4,p.z,.44,2.8,.42);
      batch.add(crystal,shade,p.x,y+3.13,p.z,.55,.7,.55);
      this.cameraObstacles.addSolid(p.x,p.z,y,y+2.85,.5,.5);
    }
    for(const [i,region] of islandZones.entries()) {
      const color=stripes[i]?.colour??'#ffd774';
      const p=i===7?point(-5,7):point(stripes[i].x+(i<3?3.1:-3.1),stripes[i].z+1.2);
      const y=islandGround(p);
      batch.add(trunk,0xad8256,p.x,y+.76,p.z,.09,1.52,.09);
      const canvas=document.createElement('canvas');canvas.width=384;canvas.height=108;
      const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
      const sign=new T.Mesh(new T.PlaneGeometry(3.5,.984),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));
      sign.position.set(p.x,y+1.51,p.z);
      this.signs.push({key:region.id,canvas,texture});
      this.root.add(sign);
      batch.add(disc,color,region.checkpoint.x,islandGround(region.checkpoint)+.025,region.checkpoint.z,1.04,.05,1.04);
    }

    batch.emit(this.root);
    for(const [i,item] of stripes.entries()) {
      const piece=rainbowPiece(i);
      piece.position.set(item.x,islandGround(item)+1.25,item.z);
      this.collectibles.set(item.id,piece);this.root.add(piece);
    }
  }

  language(id:string) {
    for(const [i,{canvas,texture,key}] of this.signs.entries()) {
      const ctx=canvas.getContext('2d')!;
      ctx.fillStyle='#fff3d4';ctx.fillRect(0,0,384,108);
      ctx.strokeStyle=stripes[i]?.colour??'#e7b852';ctx.lineWidth=12;ctx.strokeRect(0,0,384,108);
      ctx.font='800 31px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#284840';
      ctx.fillText(message(id as Language,key),192,54,349);texture.needsUpdate=true;
    }
  }

  restoreRainbow(amount:number) {
    this.rainbow.show(amount);
    this.terrain.material.color.copy(this.terrainTint).lerp(this.restoredTint,amount);
  }

  update(time:number,p:Point,collected:Set<string>,low:boolean) {
    updateCollectibles(islandStripeItems,this.collectibles,islandGround,time,p,collected,1.22);
    this.cloudlets.position.x=Math.sin(time*.11)*2.2;
    this.cascade.count=distance(p,islandLagoon)>48?0:low?6:11;
    for(let i=0;i<this.cascade.count;i++) {
      const progress=(time*.78+i*.13)%1;
      this.cursor.position.set(islandLagoon.x+Math.sin(i*4.5)*.86,islandGround(islandLagoon)+5.4-5.25*progress,
        islandLagoon.z-1.79+progress*.65);
      this.cursor.scale.set(.24,.94-progress*.55,.19);
      this.cursor.updateMatrix();
      this.cascade.setMatrixAt(i,this.cursor.matrix);
    }
    this.cascade.instanceMatrix.needsUpdate=true;
  }
}
