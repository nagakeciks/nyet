import * as T from 'three';
import type { Point } from './level';
import { ground } from './physics';
import { rng } from './scenery-data';

interface Spark {
  x:number; y:number; z:number;
  dx:number; dy:number; dz:number;
  age:number; tint:T.Color;
}
const capacity=60;
export class PickupEffects {
  private readonly geometry=new T.CircleGeometry(.14,5);
  private readonly material=new T.MeshBasicMaterial({side:T.DoubleSide,depthWrite:false});
  readonly mesh=new T.InstancedMesh(this.geometry,this.material,capacity);
  private readonly sparks:Spark[]=[];
  private readonly copy=new T.Object3D();
  private readonly random=rng(311);
  private readonly colours=[0xffdd77,0xfff4bc,0xffb875].map(c=>new T.Color(c));

  constructor() {
    this.mesh.count=0;
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=3;
  }

  pickup(p:Point,low:boolean,floor=ground(p),colour?:string) {
    const tint=colour?new T.Color(colour):undefined;
    for(let i=0;i<(low?4:8);i++) {
      if(this.sparks.length>=capacity) this.sparks.shift();
      const angle=this.random()*Math.PI*2;
      const spread=.82+this.random()*1.49;
      this.sparks.push({
        x:p.x,y:floor+.88,z:p.z,dx:Math.cos(angle)*spread,dz:Math.sin(angle)*spread,
        dy:1+this.random()*2.1,age:0,tint:tint&&i%3!==0?tint:this.colours[i%this.colours.length]
      });
    }
  }

  clear() { this.sparks.length=0;this.mesh.count=0; }

  update(dt:number,orientation:T.Quaternion) {
    for(let i=this.sparks.length-1;i>=0;i--) {
      const s=this.sparks[i];
      s.age+=dt;
      if(s.age>.53) { this.sparks.splice(i,1); continue; }
      this.copy.quaternion.copy(orientation).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),s.age*7+i));
      this.copy.position.set(s.x+s.dx*s.age,s.y+s.dy*s.age-2.1*s.age*s.age,s.z+s.dz*s.age);
      this.copy.scale.setScalar(Math.min(1,(.54-s.age)*3.9));
      this.copy.updateMatrix();
      this.mesh.setMatrixAt(i,this.copy.matrix);
      this.mesh.setColorAt(i,s.tint);
    }
    this.mesh.count=this.sparks.length;
    if(this.mesh.count) {
      this.mesh.instanceMatrix.needsUpdate=true;
      if(this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate=true;
    }
  }
}
