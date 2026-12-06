import * as T from 'three';
import { distance } from './level';
import type { Point } from './level';

export class AmbientButterflies {
  private readonly wings:T.InstancedMesh;
  private readonly shape=new T.Object3D();

  constructor(root:T.Group,private readonly flowers:readonly Point[],private readonly height:(p:Point)=>number) {
    const geometry=new T.CircleGeometry(.13,7);
    geometry.translate(.098,0,0);
    const material=new T.MeshBasicMaterial({side:T.DoubleSide});
    this.wings=new T.InstancedMesh(geometry,material,flowers.length*2);
    this.wings.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.wings.frustumCulled=false;
    const tones=[0xf7ab67,0xdba8f2,0xfbe5a2,0xb3eaf2];
    for(let i=0;i<flowers.length*2;i++) this.wings.setColorAt(i,new T.Color(tones[(i>>1)%tones.length]));
    this.wings.count=0;
    root.add(this.wings);
  }

  update(time:number,player:Point,low:boolean) {
    let visible=0;
    for(const [i,anchor] of this.flowers.entries()) {
      if(distance(player,anchor)>(low?18:25)) continue;
      const phase=time*(.68+i*.08)+i*2.1;
      const butterfly=this.shape;
      butterfly.position.set(anchor.x+Math.sin(phase)*1.8,this.height(anchor)+1.05+Math.sin(phase*1.63)*.44,
        anchor.z+Math.cos(phase)*1.28);
      const flap=Math.sin(time*17+i*1.7)*.83;
      for(const side of [-1,1]) {
        butterfly.rotation.set(-.83,phase+(side<0?Math.PI:0),flap*side);
        butterfly.updateMatrix();
        this.wings.setMatrixAt(visible++,butterfly.matrix);
      }
    }
    this.wings.count=visible;
    this.wings.instanceMatrix.needsUpdate=true;
  }
}
