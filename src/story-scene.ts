import * as T from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { Character } from './character';
import type { WorldDefinition } from './adventures';
import type { Beat, Cinematic } from './cinematic';
import type { Point } from './level';
import { castlePoint } from './beach';
import { cube, disc, mesh, trunk } from './art';
import { banana } from './objects';
import { shell } from './shell';
import { disposeScenery } from './environment';
import { walkLine } from './navigation';

const friends=[
  {name:'Momo',colour:0x58bde5},{name:'Mimi',colour:0xee87a7},
  {name:'Kiki',colour:0xf3cb55},{name:'Bobo',colour:0xf18953}
];
const formation=[[-3.25,-.55],[-1.65,-2.25],[1.65,-2.25],[3.25,-.55]];
const yawTo=(from:Point,to:Point)=>Math.atan2(to.x-from.x,to.z-from.z);
const lerp=T.MathUtils.lerp;

function cloth(width:number,depth:number,height:(x:number,z:number)=>number) {
  const group=new T.Group();
  for(let z=0;z<6;z++) for(let x=0;x<8;x++) {
    const cell=new T.PlaneGeometry(width/8,depth/6,1,1);
    cell.rotateX(-Math.PI/2);
    const pos=cell.getAttribute('position');
    for(let i=0;i<pos.count;i++){
      const px=pos.getX(i)+(x+.5-4)*width/8,pz=pos.getZ(i)+(z+.5-3)*depth/6;
      pos.setXYZ(i,px,height(px,pz)+.035,pz);
    }
    cell.computeVertexNormals();
    const tile=new T.Mesh(cell,new T.MeshStandardMaterial({
      color:(x+z)%2?0xf6bd93:0xffe7b9,roughness:1,polygonOffset:true,polygonOffsetFactor:-1
    }));
    tile.receiveShadow=true;group.add(tile);
  }
  return group;
}

function basket() {
  const g=new T.Group();
  g.add(mesh(disc,0xab7548,[.72,.115,.65],[0,.08,0]));
  for(let j=0;j<3;j++){
    const ring=new T.Mesh(new T.TorusGeometry(.58+j*.06,.068,6,24),
      new T.MeshStandardMaterial({color:j%2?0xc28b55:0xd69c62,roughness:1}));
    ring.rotation.x=Math.PI/2;
    ring.position.y=.17+j*.12;
    ring.scale.y=.88;g.add(ring);
  }
  const bunch=new T.Group();
  for(let i=0;i<6;i++) {
    const item=banana();item.scale.setScalar(.5);
    item.position.set(Math.cos(i*1.5)*.29,.36+i*.024,Math.sin(i*1.5)*.27);
    item.rotation.set(i*.17,i*.74,.2);bunch.add(item);
  }
  g.add(bunch);
  return g;
}

function castle() {
  const stages=Array.from({length:5},()=>new T.Group());
  stages[0].add(mesh(disc,0xe9bd7b,[3.0,.24,2.82],[0,.12,0]));
  const sand=0xf5c883;
  for(const [x,z] of [[-1.7,-1.25],[1.7,-1.25],[-1.7,1.25],[1.7,1.25]]) {
    stages[1].add(mesh(trunk,sand,[.62,2.25,.62],[x,1.31,z]));
    for(let i=0;i<7;i++){
      const a=i*Math.PI*2/7;
      stages[1].add(mesh(cube,0xf5d39a,[.25,.28,.24],[x+Math.cos(a)*.425,2.50,z+Math.sin(a)*.425]));
    }
  }
  for(const side of [-1,1]) {
    stages[2].add(mesh(cube,0xf1c27e,[.34,1.48,2.5],[side*1.69,.90,0]));
    stages[2].add(mesh(cube,0xf2c686,[1.06,1.48,.34],[side*.95,.90,1.25]));
    stages[2].add(mesh(cube,0xeebd78,[1.7,1.48,.35],[side*.80,.90,-1.25]));
    for(let i=0;i<5;i++) stages[2].add(mesh(cube,0xf8d59b,[.25,.28,.39],[i*.54-1.08,1.78,-1.25]));
  }
  const arch=new T.Mesh(new T.TorusGeometry(.53,.17,7,16,Math.PI),new T.MeshStandardMaterial({color:0xf8d49a,roughness:1}));
  arch.position.set(0,1.13,1.31); stages[2].add(arch);
  stages[3].add(mesh(trunk,0xe2b06b,[.86,2.88,.83],[0,1.68,-.1]));
  stages[3].add(mesh(trunk,0xeb9e75,[.91,.78,.91],[0,3.42,-.1]));
  stages[3].add(mesh(trunk,0xbc734f,[.045,1.47,.045],[0,4.20,-.10]));
  const flag=new T.Shape();flag.moveTo(0,0);flag.lineTo(1.15,-.26);flag.lineTo(0,-.53);
  const banner=new T.Mesh(new T.ShapeGeometry(flag),new T.MeshStandardMaterial({color:0xf88c83,side:T.DoubleSide}));
  banner.position.set(0,4.86,-.1);stages[3].add(banner);
  for(let i=0;i<13;i++) {
    const a=i*Math.PI*2/13;
    const item=shell(i);item.scale.setScalar(.46);
    item.position.set(Math.cos(a)*2.32,.28,Math.sin(a)*2.10);
    item.rotation.y=-a;stages[4].add(item);
  }
  for(let i=0;i<5;i++){
    const item=shell(i);item.scale.setScalar(.39);
    item.position.set((i-2)*.25,1.85-Math.abs(i-2)*.11,1.4);
    item.rotation.x=.55;stages[4].add(item);
  }
  return stages;
}

export class StoryScene {
  readonly root=new T.Group();
  readonly cast:Character[];
  readonly eye=new T.Vector3();
  readonly focus=new T.Vector3();
  changedShot=false;
  private readonly anchors:Point[];
  private readonly props=new T.Group();
  private readonly stages:T.Group[]=[];
  private readonly center:Point;
  private readonly snackBasket?:T.Group;
  private previous?:Beat;
  private start?:Point;
  private approach:Point;
  get clips() { return this.cast.map(character=>character.animation.clip); }
  get names() { return ['Nyet',...friends.map(friend=>friend.name)]; }

  constructor(private definition:WorldDefinition,model:GLTF,hero:Character,
    private ground:(p:Point)=>number,private valid:(p:Point)=>boolean) {
    this.center=definition.destination;
    this.cast=[hero,...friends.map(friend=>new Character(model,friend.colour))];
    this.root.add(this.props,...this.cast.slice(1).map(character=>character.root));
    this.anchors=formation.map(([x,z])=>this.at(x,z));
    this.approach=this.at(0,1.75);
    if(definition.ending==='picnic') {
      const mat=cloth(7.1,4.9,(x,z)=>ground(this.at(x,z)));
      mat.position.set(this.center.x,0,this.center.z);
      this.props.add(mat);
      this.snackBasket=basket();
      this.place(this.snackBasket,this.at(.1,.15));
      this.props.add(this.snackBasket);
    } else {
      this.stages=castle();
      for(const stage of this.stages) { this.place(stage,castlePoint);this.props.add(stage); }
      for(const [x,z,colour] of [[2,2.9,0xfa8d82],[.1,-3.25,0x62c6c8],[-3.7,3.2,0xe8a35f]]) {
        const p=this.at(x,z);
        this.props.add(mesh(disc,colour,[.43,.58,.43],[p.x,ground(p)+.31,p.z]));
        this.props.add(mesh(cube,0xe19b68,[.14,.86,.10],[p.x+.34,ground(p)+.51,p.z+.13]));
      }
    }
    this.inactive(0,false);
  }

  private at(x:number,z:number):Point { return {x:this.center.x+x,z:this.center.z+z}; }

  private place(object:T.Object3D,p:Point) { object.position.set(p.x,this.ground(p),p.z); }

  inactive(dt:number,finished:boolean,nearby=true) {
    if(this.root.visible!==nearby) this.root.visible=nearby;
    if(!nearby) return;
    this.stages.forEach((group,i)=>group.visible=finished||i===0);
    this.anchors.forEach((p,i)=>this.cast[i+1].story(p,this.ground(p),yawTo(p,this.center),'stand',false,dt));
  }

  begin(position:Point) {
    this.start={...position};
    const destination=this.at(0,1.75);
    this.approach=walkLine(position,destination,this.valid)?destination:{...position};
    this.previous=undefined;
  }

  update(timeline:Cinematic,dt:number) {
    this.root.visible=true;
    const beat=timeline.beat,progress=timeline.fraction,picnic=this.definition.ending==='picnic';
    this.changedShot=beat!==this.previous;
    this.previous=beat;
    const seated=picnic&&['seating','eating','celebrating','complete'].includes(beat);
    const working=!picnic&&['building','decorating','celebrating','complete'].includes(beat);
    const food=picnic&&['sharing','seating','eating'].includes(beat);
    for(const [i,character] of this.cast.entries()) {
      const offset=i?formation[i-1]:[0,-1.15];
      let actor=this.at(offset[0],offset[1]);
      if(i===0&&!seated&&!working) {
        const start=this.start??this.approach;
        actor=beat==='arrival'?{x:lerp(start.x,this.approach.x,progress),z:lerp(start.z,this.approach.z,progress)}:this.approach;
      }
      const buildingPoint=!picnic&&working?{x:castlePoint.x+(offset[0]-.5)*.95-2.5,z:castlePoint.z+offset[1]+4.3}:actor;
      if(working) actor=buildingPoint;
      const facing=beat==='arrival'&&i===0?yawTo(this.start??actor,this.approach):
        yawTo(actor,!picnic&&working?castlePoint:this.at(0,.8));
      const share=food&&(beat!=='sharing'||progress>.15+i*.12);
      const eating=beat==='eating'&&timeline.elapsed>=.20+i*.12;
      const walking=beat==='arrival'&&i===0&&this.start&&Math.hypot(this.start.x-this.approach.x,this.start.z-this.approach.z)>.15;
      // A cut from the basket to the group introduces the authored seated pose.
      const continueChew=beat==='celebrating'&&picnic;
      const making=working&&(beat==='building'||beat==='decorating')&&timeline.elapsed>.06+i*.15;
      const pose=eating||continueChew?'eat':seated?'sit':walking?'walk':making?'work':'stand';
      character.story(actor,this.ground(actor)+(seated?.040:0),facing,pose,share,dt,.93+i*.025);
    }
    if(this.snackBasket) this.snackBasket.visible=beat!=='eating'||progress<.84;
    if(!picnic) {
      let last=0;
      if(beat==='building') last=Math.min(3,Math.floor(progress*4));
      if(beat==='decorating') last=progress>.32?4:3;
      if(beat==='celebrating'||beat==='complete') last=4;
      this.stages.forEach((group,i)=>group.visible=i<=last);
    }
    const center=!picnic&&working?castlePoint:this.center;
    const focusY=this.ground(center)+(seated?.79:1.28);
    const close=beat==='sharing'||beat==='decorating';
    const x=beat==='arrival'?3.8:close?4.1:lerp(-1.2,1.15,progress);
    const z=beat==='arrival'?9.4:close?(working?10.1:7.9):11.55;
    this.focus.set(center.x+(working?-1.4:0),focusY,center.z);
    this.eye.set(center.x+x-(working?2:0),focusY+(close?3.7:4.2),center.z+z);
  }

  restore() {
    if(this.snackBasket) this.snackBasket.visible=true;
    this.previous=undefined;
  }

  dispose() {
    for(const character of this.cast.slice(1)) character.dispose();
    disposeScenery(this.props);
    this.root.removeFromParent();
  }
}
