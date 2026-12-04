import * as T from 'three';
import { stripes } from './island';

const stripeShape=new T.TorusGeometry(.58,.13,8,18,Math.PI*.8);
const tipShape=new T.SphereGeometry(.124,9,6);
const fleckShape=new T.OctahedronGeometry(.12);
const trim=new T.MeshBasicMaterial({color:0xffeec1});
const fleck=new T.MeshBasicMaterial({color:0xfff8da});

export function rainbowPiece(index:number) {
  const group=new T.Group();
  const offset=-Math.PI*.1;
  const caps=[new T.Mesh(tipShape,trim),new T.Mesh(tipShape,trim)];
  const piece=new T.Mesh(stripeShape,new T.MeshStandardMaterial({
    color:stripes[index].colour,emissive:stripes[index].colour,emissiveIntensity:.6,roughness:.52
  }));
  piece.rotation.z=offset;
  for(const [i,cap] of caps.entries()) {
    const angle=offset+i*Math.PI*.8;
    cap.position.set(Math.cos(angle)*.58,Math.sin(angle)*.58,0);
  }
  const star=new T.Mesh(fleckShape,fleck);
  star.position.set(.41,.93,.03);
  star.scale.y=1.5;
  group.add(piece,star,...caps);
  return group;
}

export const rainbowBand=(index:number)=>10.75-index*.76;

export class RainbowDisplay {
  readonly root=new T.Group();
  private readonly bands=stripes.map(({colour},index)=>{
    const radius=rainbowBand(index);
    const geometry=new T.RingGeometry(radius-.70,radius,64,1,0,Math.PI);
    const material=new T.MeshBasicMaterial({color:colour,side:T.DoubleSide});
    const band=new T.Mesh(geometry,material);
    this.root.add(band);
    return band;
  });
  private amount=-1;

  show(amount:number) {
    if(amount===this.amount) return;
    this.amount=amount;
    this.root.visible=amount>0;
    for(const [i,band] of this.bands.entries()) {
      const progress=T.MathUtils.clamp(amount*1.43-i*.071,0,1);
      const count=Math.floor(progress*64);
      band.geometry.setDrawRange(Math.floor((64-count)/2)*6,count*6);
    }
  }
}
