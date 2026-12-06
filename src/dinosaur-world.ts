import * as T from 'three';
import { AmbientButterflies } from './ambient-butterflies';
import { Batch, disc, sphere, stone, trunk, mesh } from './art';
import { CameraObstacles, FoliagePart } from './camera-obstacles';
import { dinosaurBounds, dinosaurFalls, dinosaurFamilies, dinosaurGround, dinosaurLandmarks, dinosaurPathDistance,
  dinosaurPools, dinosaurVolcano, dinosaurZoneAt, families, friendshipHill } from './dinosaur-land';
import { DinosaurModels } from './dinosaur-models';
import { dinosaurSilhouette } from './dinosaur-icons';
import { distance, point } from './level';
import type { Point } from './level';
import { rng } from './scenery-data';

const floorMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
const leaf=new T.SphereGeometry(1,6,4);
const base=new T.Color('#a4cf79'),sand=new T.Color('#efd29b'),edge=new T.Color('#79ad6d'),tint=new T.Color();

function terrain() {
  const geometry=new T.PlaneGeometry((dinosaurBounds.x+6)*2,(dinosaurBounds.z+6)*2,102,78);
  geometry.rotateX(-Math.PI/2);
  const vertices=geometry.getAttribute('position'),colours=new Float32Array(vertices.count*3),colour=new T.Color();
  for(let i=0;i<vertices.count;i++) {
    const p=point(vertices.getX(i),vertices.getZ(i));
    vertices.setY(i,dinosaurGround(p));
    tint.set(dinosaurZoneAt(p).colour);
    colour.copy(base).lerp(tint,.64)
      .lerp(sand,1-T.MathUtils.smoothstep(dinosaurPathDistance(p),2.5,4.9))
      .lerp(edge,T.MathUtils.smoothstep(Math.max(Math.abs(p.x)-dinosaurBounds.x,Math.abs(p.z)-dinosaurBounds.z),-3,4));
    colour.multiplyScalar(1+.026*Math.sin(p.x*.47+p.z*.41)).toArray(colours,i*3);
  }
  geometry.setAttribute('color',new T.BufferAttribute(colours,3));
  geometry.computeVertexNormals();
  const result=new T.Mesh(geometry,floorMaterial);result.receiveShadow=true;return result;
}

function fern(batch:Batch,p:Point,size:number,angle:number,part:FoliagePart) {
  const h=dinosaurGround(p);
  batch.add(trunk,0x608153,p.x,h+size*.42,p.z,.14*size,.85*size,.13*size,0,0,.19,part);
  for(let i=0;i<5;i++) {
    const a=angle+i*Math.PI*.4;
    for(let j=1;j<=4;j++) {
      const f=j*.24,w=(1.2-f*.62)*size;
      batch.add(leaf,i%2?0x509e51:0x6bab57,p.x+Math.sin(a)*f*size,h+(.73+Math.sin(f*Math.PI)*.28)*size,
        p.z+Math.cos(a)*f*size,w*.22,size*.075,w*.45,a,f*.76-.39,0,part);
    }
  }
}

function tinyFlower(batch:Batch,p:Point,size:number,hue:number) {
  const h=dinosaurGround(p);
  batch.add(trunk,0x599250,p.x,h+size*.48,p.z,.027,size,.027);
  for(let i=0;i<5;i++) {
    const a=i*1.257;
    batch.add(leaf,hue,p.x+Math.sin(a)*size*.18,h+size,p.z+Math.cos(a)*size*.18,size*.14,.065,size*.14);
  }
  batch.add(leaf,0xffdb68,p.x,h+size+.026,p.z,size*.11,.065,size*.11);
}

function marker(color:string,shape:string) {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#fff2d3';ctx.beginPath();ctx.arc(48,48,45,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle=color;ctx.lineWidth=4;ctx.stroke();
  ctx.fillStyle=color;
  ctx.setTransform(3,0,0,3,12,11);ctx.fill(new Path2D(shape));
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  const sprite=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));
  return sprite;
}

export class DinosaurWorld {
  readonly root=new T.Group();
  readonly terrain=terrain();
  readonly cameraObstacles=new CameraObstacles();
  readonly collectibles=new Map<string,T.Group>();
  readonly language=()=>{};
  setReunited(ids:ReadonlySet<string>) {
    this.complete.clear();
    for(const family of dinosaurFamilies) if(ids.has(family+'-1')&&ids.has(family+'-2')) this.complete.add(family);
  }
  private readonly butterflies=new AmbientButterflies(this.root,[point(-34,22),point(-10,1),point(30,11),point(-34,-16)],dinosaurGround);
  private readonly markers=dinosaurFamilies.map(family=>marker(families[family].tint,dinosaurSilhouette(family)));
  private readonly hill=marker('#c1792d','M12 2L15 9L23 10L17 16L18 23L12 19L5 23L6 15L1 10L9 9Z');
  private readonly falls:T.Group;
  private ready=false;
  private readonly complete=new Set<string>();

  static async load() { return new DinosaurWorld(await DinosaurModels.load()); }

  constructor(readonly models:DinosaurModels) {
    const batch=new Batch(),river=new T.Group(),rand=rng(1926);
    this.falls=river;
    this.root.add(this.terrain,this.models.root,river);
    for(const o of dinosaurLandmarks) {
      const h=dinosaurGround(o),s=o.size;
      if(o.kind==='tree'||o.kind==='fern') {
        const part=new FoliagePart();
        if(o.kind==='fern') fern(batch,o,s,o.angle,part);
        else {
          batch.add(trunk,0x8e6045,o.x,h+s*.96,o.z,s*.24,s*1.93,s*.26,o.angle,0,.07,part);
          for(let j=0;j<7;j++) {
            const a=o.angle+j*.90;
            batch.add(sphere,j%2?0x6bae59:0x549853,o.x+Math.sin(a)*s*.42,h+s*(1.86+.21*Math.sin(a)),
              o.z+Math.cos(a)*s*.42,s*.65,s*.34,s*.64,a,0,.11,part);
          }
        }
        this.cameraObstacles.addFoliage(part);
      } else {
        batch.add(stone,o.kind==='fossil'?0xc7a18b:o.z<0&&o.x>0?0xc89472:0x99ac8d,
          o.x,h+.28*s,o.z,s*.78,s*.62,s*.63,o.angle,.26);
        if(o.kind==='fossil') for(let i=0;i<9;i++) {
          const a=o.angle+i*.53,r=.035*i*s;
          batch.add(leaf,0xffe8ba,o.x+Math.sin(a)*r,h+.88*s+(i%2)*.018,o.z+Math.cos(a)*r,.16*s,.045*s,.095*s,a);
        }
        if(s>1.55) this.cameraObstacles.addSolid(o.x,o.z,h,h+s*.81,s*.65,s*.60);
      }
    }
    for(const pond of dinosaurPools) {
      const h=dinosaurGround(pond)+.57;
      const water=new T.Mesh(new T.CircleGeometry(pond.radius,36),new T.MeshStandardMaterial({color:0x5abcba,roughness:.42}));
      water.rotation.x=-Math.PI/2;water.position.set(pond.x,h,pond.z);this.root.add(water);
      for(let i=0;i<24;i++) {
        const a=i*Math.PI/12,r=pond.radius+.10,x=pond.x+Math.sin(a)*r,z=pond.z+Math.cos(a)*r;
        batch.add(stone,i%3?0xcad2ac:0xf3e3b4,x,dinosaurGround(point(x,z))+.05,z,.58,.28,.46,a);
      }
    }
    const waterfallHeight=dinosaurGround(dinosaurFalls)+2.35;
    for(let i=0;i<5;i++) {
      const stream=mesh(sphere,i%2?0xa4eee0:0x68c9cc,[.20,1.39,.15],[dinosaurFalls.x-1.3,dinosaurGround(dinosaurFalls)+1,dinosaurFalls.z+(i-2)*.22]);
      stream.rotation.z=-.39;river.add(stream);
    }
    for(let i=0;i<10;i++) {
      const p=point(dinosaurFalls.x-2.49+rand()*.7,dinosaurFalls.z+(rand()-.5)*1.8);
      batch.add(leaf,0xe0f8e8,p.x,waterfallHeight-2.35,p.z,.22,.11,.20);
    }
    for(const [i,[x,z,w,h]] of [
      [-63,1,11,6],[-64,-22,14,8],[-50,-47,17,7],[-28,-50,17,8],[-6,-52,17,5],
      [17,-49,14,7],[58,-39,12,6],[63,-20,12,7],[65,7,15,7],[64,32,12,5],[-63,28,12,6]
    ].entries()) {
      batch.add(sphere,[0x84b78d,0x9cbe87,0xa6c693][i%3],x,-1,z,w,h,8,i*.9);
      batch.add(sphere,[0x79ae85,0x89b583,0xa8c387][i%3],x+(i%2?3:-4),0,z-3,w*.71,h*.57,5,i*.27);
    }
    const volcano=dinosaurVolcano;
    batch.add(trunk,0xc58c76,volcano.x,4.7,volcano.z,6.0,9.9,6.6,.35);
    batch.add(stone,0xf0b38c,volcano.x,9.25,volcano.z,4.38,1.05,4.60,.4);
    batch.add(disc,0xb78378,volcano.x,10.11,volcano.z,2.95,.18,2.5);
    for(let i=0;i<5;i++) batch.add(sphere,0xe6d0ba,volcano.x-i*.71,11.4+i*.62,volcano.z+i*.52,.77+i*.17,.52+i*.07,.66+i*.09);
    for(let i=0;i<100;i++) {
      const a=rand()*Math.PI*2,r=5+rand()*10.7;
      tinyFlower(batch,point(Math.sin(a)*r,friendshipHill.z+Math.cos(a)*r),.25+rand()*.43,[0xf38d92,0xffe379,0xb995d7,0xfff0c7][i%4]);
    }
    for(let i=0;i<18;i++) {
      const a=i*.78,r=2.2+rand()*6.2;
      const p=point(-34+Math.cos(a)*r,21+Math.sin(a)*r);
      if(dinosaurPathDistance(p)>2.6) tinyFlower(batch,p,.34+rand()*.31,[0xf3879f,0xffda78,0xeee7b4][i%3]);
    }
    for(let i=0;i<84;i++) {
      const p=point((rand()-.5)*107,(rand()-.5)*75);
      if(dinosaurPathDistance(p)<3||dinosaurPools.some(pool=>distance(p,pool)<pool.radius+.6)) continue;
      tinyFlower(batch,p,.28+rand()*.47,[0xf2949e,0xffdd6e,0xe4a3d2][i%3]);
    }
    for(let i=0;i<55;i++) {
      const f=i/55,a=f*Math.PI*2;
      const p=point(Math.max(-61,Math.min(61,71*Math.sin(a))),Math.max(-46,Math.min(46,56*Math.cos(a))));
      batch.add(stone,i%2?0x9aa887:0xb5b490,p.x,dinosaurGround(p)+.1,p.z,1.42+rand()*.8,.33+rand()*1.1,1.37+rand()*.8,a);
    }
    for(const [i,f] of dinosaurFamilies.entries()) {
      const {home,tint}=families[f],spot=this.markers[i];
      const h=dinosaurGround(home);
      this.cameraObstacles.addSolid(home.x,home.z,h+.3,h+(f==='brachiosaurus'?2.55:1.85),
        families[f].motherRadius*.61,families[f].motherRadius*.63);
      spot.position.set(home.x,h+3.93,home.z);spot.scale.set(1.16,1.16,1);this.root.add(spot);
      for(let j=0;j<9;j++) {
        const a=j*Math.PI*2/9;
        tinyFlower(batch,point(home.x+Math.cos(a)*3.9,home.z+Math.sin(a)*3.9),.39,Number('0x'+tint.slice(1)));
      }
    }
    const archZ=friendshipHill.z-4.8,archY=dinosaurGround(point(0,archZ));
    for(let i=0;i<=12;i++) {
      const a=i*Math.PI/12;
      batch.add(stone,i%3===0?0xf0cf9b:0xe0b892,Math.cos(a)*3.65,archY+.13+Math.sin(a)*3.16,archZ,.58,.52,.53,a);
    }
    this.hill.position.set(0,archY+3.60,archZ);
    this.hill.scale.set(.96,.96,1);this.root.add(this.hill);
    batch.emit(this.root);
  }

  setReady(value:boolean) {this.ready=value;}
  update(t:number,p:Point,_collected:Set<string>,low:boolean) {
    this.butterflies.update(t,p,low);
    this.hill.visible=this.ready&&distance(p,friendshipHill)<44;
    this.markers.forEach((marker,i)=>{marker.visible=!this.complete.has(dinosaurFamilies[i])&&distance(p,families[dinosaurFamilies[i]].home)<18;});
    this.falls.visible=distance(p,dinosaurFalls)<35;
    if(this.falls.visible&&!low) this.falls.children.forEach((mesh,i)=>{mesh.scale.y=1.39+Math.sin(t*5+i)*.12;});
  }

  dispose() {
    this.models.dispose();
    for(const mark of [...this.markers,this.hill]) {mark.material.map?.dispose();mark.material.dispose();mark.removeFromParent();}
  }
}
