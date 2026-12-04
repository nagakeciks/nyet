import * as T from 'three';

export type StoryProp='banana'|'peel'|'spade'|'bucket';
const yellow=new T.MeshStandardMaterial({color:0xffcf2b,roughness:.69,emissive:0xc78a14,emissiveIntensity:.32});
const pale=new T.MeshStandardMaterial({color:0xffedb0,roughness:.83,emissive:0x6c542c,emissiveIntensity:.21});
const bruise=new T.MeshStandardMaterial({color:0xa16a31,roughness:.9});
const handle=new T.MeshStandardMaterial({color:0xffcb59,roughness:.78});
const coral=new T.MeshStandardMaterial({color:0xf18e75,roughness:.73});
const teal=new T.MeshStandardMaterial({color:0x52b9b7,roughness:.66,side:T.DoubleSide});
const sand=new T.MeshStandardMaterial({color:0xe9be82,roughness:1});

function peeled(full:boolean) {
  const model=new T.Group();
  const base=new T.Mesh(new T.CapsuleGeometry(.021,.037,4,8),yellow);
  base.position.y=.001;model.add(base);
  const fruit=new T.Mesh(new T.CapsuleGeometry(.017,full?.073:.013,4,8),pale);
  fruit.position.set(.007,full?.052:.020,.004);fruit.rotation.z=-.15;model.add(fruit);
  for(let i=0;i<3;i++) {
    const angle=i*2*Math.PI/3+.62;
    const lobe=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([
      new T.Vector3(.016,.021,0),new T.Vector3(.033,.013,0),new T.Vector3(.053,-.014,0),new T.Vector3(.043,-.044,0)
    ]),7,.010,6),yellow);
    lobe.rotation.y=angle;model.add(lobe);
  }
  const tip=new T.Mesh(new T.SphereGeometry(.009,7,5),bruise);
  tip.position.y=-.028;model.add(tip);
  return model;
}

function spade() {
  const model=new T.Group();
  const grip=new T.Mesh(new T.CapsuleGeometry(.009,.137,4,8),handle);
  grip.position.y=.038;model.add(grip);
  const blade=new T.Mesh(new T.SphereGeometry(1,10,7),coral);
  blade.position.y=.126;blade.scale.set(.046,.046,.011);model.add(blade);
  const loop=new T.Mesh(new T.TorusGeometry(.015,.004,6,12),teal);
  loop.position.y=-.031;model.add(loop);
  return model;
}

function bucket() {
  const model=new T.Group();
  const pail=new T.Mesh(new T.CylinderGeometry(.062,.044,.076,10,1,true),teal);

  pail.position.y=-.096;model.add(pail);
  const fill=new T.Mesh(new T.CylinderGeometry(.056,.043,.057,10),sand);
  fill.position.y=-.103;model.add(fill);
  const rim=new T.Mesh(new T.TorusGeometry(.062,.005,5,12),teal);
  rim.rotation.x=Math.PI/2;rim.position.y=-.058;model.add(rim);
  const grip=new T.Mesh(new T.TorusGeometry(.061,.0055,6,14,Math.PI),handle);
  grip.position.y=-.058;model.add(grip);
  return model;
}

const templates:Record<StoryProp,T.Group>={banana:peeled(true),peel:peeled(false),spade:spade(),bucket:bucket()};
const fruitAxis=new T.Vector3(.28,.92,.27).normalize();
const up=new T.Vector3(0,1,0);

export class StoryGrip {
  private readonly socket=new T.Group();
  private readonly props=new Map<StoryProp,T.Group>();
  private active?:StoryProp;
  readonly hand?:T.Object3D;

  constructor(rig:T.Object3D) {
    let hand:T.Bone|undefined;
    rig.traverse(node=>{
      if(node instanceof T.Bone&&node.name.replace(/[^a-z0-9]/gi,'').toLowerCase()==='mixamorigrighthand') hand=node;
    });
    this.hand=hand;
    this.socket.name='RightHandStoryGrip';
    this.socket.position.set(.011,.048,.028);
    this.hand?.add(this.socket);
  }

  get held() { return this.hand?this.active:undefined; }

  show(next?:StoryProp) {
    if(!this.hand||next===this.active) return;
    if(this.active) this.props.get(this.active)?.removeFromParent();
    this.active=next;
    if(!next) return;
    let prop=this.props.get(next);
    if(!prop) {
      prop=templates[next].clone(true);
      if(next==='banana'||next==='peel') prop.quaternion.setFromUnitVectors(up,fruitAxis);
      else if(next==='spade') prop.rotation.set(-.18,.25,-.2);
      else prop.rotation.set(.17,-.21,.25);
      this.props.set(next,prop);
    }
    this.socket.add(prop);
  }
}
