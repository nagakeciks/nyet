import * as T from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { Character } from './character';
import type { WorldDefinition } from './adventures';
import type { Cinematic } from './cinematic';
import type { Point } from './level';
import { castlePoint } from './beach';
import { rainbowSky, stripes } from './island';
import { rainbowBand, rainbowPiece } from './rainbow-visuals';
import { cube, disc, mesh, trunk } from './art';
import { banana } from './objects';
import { coconut } from './coconut';
import type { StoryProp } from './story-props';
import { disposeScenery } from './environment';
import { walkLine } from './navigation';

const friends=[
  {name:'Momo',colour:0x58bde5},{name:'Mimi',colour:0xee87a7},
  {name:'Kiki',colour:0xf3cb55},{name:'Bobo',colour:0xf18953}
];
const formation=[[-3.24,-.28],[-1.71,-1.92],[1.71,-1.92],[3.24,-.28]];
const buildingSpots=[[-2.05,3.5],[-4.04,1.8],[-3.56,-.32],[.23,3.55],[2.60,2.78]];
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

function basket(coconuts=false) {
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
    const item=coconuts?coconut(i):banana();item.scale.setScalar(coconuts?.61:.48);
    item.position.set(Math.cos(i*1.5)*.29,(coconuts?.46:.36)+i*.024,Math.sin(i*1.5)*.27);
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
  for(const [x,z,colour] of [[-1.7,-1.25,0x79c8bc],[1.7,1.25,0xffd06b]]) {
    stages[4].add(mesh(trunk,0xbc734f,[.036,.79,.036],[x,2.94,z]));
    const pennant=new T.Mesh(new T.ShapeGeometry(flag),new T.MeshStandardMaterial({color:colour,side:T.DoubleSide}));
    pennant.position.set(x,3.33,z);pennant.scale.setScalar(.52);stages[4].add(pennant);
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
  private readonly colours:T.Group[]=[];
  private readonly center:Point;
  private previous?:string;
  private start?:Point;
  private approach:Point;
  private noahStart?:Point;
  get clips() { return this.cast.map(character=>character.animation.clip); }
  get heldProps() { return this.cast.map(character=>character.heldProp); }
  get names() { return ['Nyet',...friends.map(friend=>friend.name)]; }

  constructor(private definition:WorldDefinition,model:GLTF,hero:Character,
    private ground:(p:Point)=>number,private valid:(p:Point)=>boolean,private noah?:Character) {
    this.center=definition.destination;
    this.cast=[hero,...friends.map(friend=>new Character(model,friend.colour))];
    this.root.add(this.props,...this.cast.slice(1).map(character=>character.root));
    this.anchors=formation.map(([x,z])=>this.at(x,z));
    this.approach=this.at(0,1.75);
    if(definition.ending==='picnic') {
      const mat=cloth(7.8,5.1,(x,z)=>ground(this.at(x,z)));
      mat.position.set(this.center.x,0,this.center.z);
      this.props.add(mat);
      const bananas=basket();
      this.place(bananas,this.at(.1,.15));
      this.props.add(bananas);
    } else if(definition.ending==='sandcastle') {
      this.stages=castle();
      const harvest=basket(true);
      this.place(harvest,this.at(-1.25,1.55));
      this.props.add(harvest);
      for(const stage of this.stages) { this.place(stage,castlePoint);this.props.add(stage); }
      for(const [x,z,colour] of [[2,2.9,0xfa8d82],[.1,-3.25,0x62c6c8],[-3.7,3.2,0xe8a35f]]) {
        const p=this.at(x,z);
        this.props.add(mesh(disc,colour,[.43,.58,.43],[p.x,ground(p)+.31,p.z]));
        const toy=mesh(cube,0xe19b68,[.105,.82,.10],[p.x+.34,ground(p)+.35,p.z+.13]);
        toy.rotation.z=.5;this.props.add(toy);
        this.props.add(mesh(disc,0xecc38b,[.7,.23,.62],[p.x-.62,ground(p)+.09,p.z+.42]));
      }
    }
    if(definition.ending==='rainbow') {
      this.colours=stripes.map((_,i)=>rainbowPiece(i));
      this.props.add(...this.colours);
    }
    this.inactive(0,false);
  }

  private at(x:number,z:number):Point { return {x:this.center.x+x,z:this.center.z+z}; }

  private place(object:T.Object3D,p:Point) { object.position.set(p.x,this.ground(p),p.z); }

  inactive(dt:number,finished:boolean,nearby=true) {
    if(this.root.visible!==nearby) this.root.visible=nearby;
    if(!nearby) return;
    this.stages.forEach((group,i)=>group.visible=finished||i===0);
    for(const piece of this.colours) piece.visible=false;
    this.anchors.forEach((p,i)=>this.cast[i+1].story(p,this.ground(p),yawTo(p,this.center),'stand',undefined,dt));
  }

  begin(position:Point,nyetCompanion?:Point) {
    const destination=this.at(0,1.75);
    this.noahStart=nyetCompanion?{...position}:undefined;
    const nyet=nyetCompanion??position;
    const canApproach=walkLine(nyet,destination,this.valid);
    this.start={...(nyetCompanion&&!canApproach?destination:nyet)};
    this.approach=canApproach?destination:this.start;
    this.previous=undefined;
  }

  update(timeline:Cinematic,dt:number) {
    this.cast[0].root.visible=true;
    if(this.noah) {
      this.noah.root.visible=!!this.noahStart;
      if(this.noahStart) {
        const candidates=this.definition.ending==='sandcastle'?[this.at(2.95,3.8),this.at(-4,2.8)]:
          [this.at(3.95,1.48),this.at(-3.95,1.48)];
        const from=this.noahStart;
        const spot=candidates.find(this.valid)??from;
        const walking=timeline.beat==='arrival'&&walkLine(from,spot,this.valid);
        const p=walking?{x:lerp(from.x,spot.x,timeline.fraction),z:lerp(from.z,spot.z,timeline.fraction)}:spot;
        this.noah.story(p,this.ground(p),yawTo(p,walking?spot:this.center),walking?'walk':'stand',undefined,dt);
      }
    }
    this.root.visible=true;
    if(this.definition.ending==='friendship') {this.friendship(timeline,dt);return;}
    if(this.definition.ending==='rainbow') {this.restoreTheRainbow(timeline,dt);return;}
    const beat=timeline.beat,progress=timeline.fraction,picnic=this.definition.ending==='picnic';
    const seated=picnic&&['seating','eating','celebrating','complete'].includes(beat);
    const working=!picnic&&['preparing','building','growing','celebrating','complete'].includes(beat);
    const biteClose=picnic&&beat==='eating'&&timeline.elapsed>=1.02&&timeline.elapsed<2.52;
    const toolClose=!picnic&&beat==='building'&&timeline.elapsed>=.85&&timeline.elapsed<3.2;
    const shot=beat+(biteClose||toolClose?'-close':'');
    this.changedShot=shot!==this.previous;
    this.previous=shot;
    for(const [i,character] of this.cast.entries()) {
      const offset=i?formation[i-1]:[0,-2.42];
      let actor=this.at(offset[0],offset[1]);
      if(i===0&&!seated&&!working) {
        const start=this.start??this.approach;
        actor=beat==='arrival'?{x:lerp(start.x,this.approach.x,progress),z:lerp(start.z,this.approach.z,progress)}:this.approach;
      }
      if(working) {
        const [x,z]=buildingSpots[i];
        actor={x:castlePoint.x+x,z:castlePoint.z+z};
      }
      const reveal=working&&(beat==='celebrating'||beat==='complete');
      const look=reveal?{x:castlePoint.x-2.6,z:castlePoint.z+10.5}:working?castlePoint:this.at(0,.95);
      const facing=beat==='arrival'&&i===0?yawTo(this.start??actor,this.approach):yawTo(actor,look);
      const eating=beat==='eating'&&timeline.elapsed>=.12+i*.11;
      const walking=beat==='arrival'&&i===0&&this.start&&Math.hypot(this.start.x-this.approach.x,this.start.z-this.approach.z)>.15;
      const making=working&&(beat==='building'||beat==='growing')&&timeline.elapsed>.07+i*.14;
      const usingTools=working&&!reveal;
      const pose=eating||picnic&&beat==='celebrating'?'eat':seated?'sit':walking?'walk':usingTools?'work':'stand';
      let prop:StoryProp|undefined;
      if(picnic&&seated) prop=beat==='celebrating'||beat==='complete'?'peel':'banana';
      if(usingTools) prop=i%2===0?'spade':'bucket';
      character.story(actor,this.ground(actor)+(seated?.044:0),facing,pose,prop,usingTools&&!making?0:dt,.94+i*.021);
    }
    if(!picnic) {
      let last=0;
      if(beat==='building') last=progress<.28?0:progress<.68?1:2;
      if(beat==='growing') last=progress<.32?2:progress<.69?3:4;
      if(beat==='celebrating'||beat==='complete') last=4;
      this.stages.forEach((group,i)=>group.visible=i<=last);
    }
    if(biteClose) {
      const actor=this.cast[0].root.position;
      this.focus.set(actor.x-.10,actor.y+.91,actor.z+.21);
      this.eye.set(actor.x-1.82,actor.y+1.69,actor.z+3.12);
      return;
    }
    if(toolClose) {
      this.focus.set(castlePoint.x-2.28,this.ground(castlePoint)+1.05,castlePoint.z+1.48);
      this.eye.set(castlePoint.x-6.55,this.focus.y+2.15,castlePoint.z-2.8);
      return;
    }
    const center=working?castlePoint:this.center;
    const focusY=this.ground(center)+(seated?.92:working?1.64:1.24);
    const sharingPicnic=picnic&&beat==='sharing';
    this.focus.set(center.x+(working?-1.04:0),focusY,center.z+(seated?-.76:0));
    const side=beat==='arrival'?3.8:sharingPicnic?2.8:working?-2.6:lerp(-.92,.65,progress);
    const lift=sharingPicnic?2.98:working?3.8:seated?2.82:3.85;
    const back=sharingPicnic?7.1:working?10.5:seated?9.15:9.4;
    this.eye.set(center.x+side,focusY+lift,center.z+back);
  }

  private restoreTheRainbow(timeline:Cinematic,dt:number) {
    const beat=timeline.beat,progress=timeline.fraction,floor=this.ground(this.center);
    this.changedShot=this.previous!==beat;
    this.previous=beat;
    const celebration=beat==='celebrating'||beat==='complete';
    const wide=beat==='restoring'||beat==='brightening'||celebration;
    for(const [i,character] of this.cast.entries()) {
      const start=this.start??this.approach;
      const actor=i?this.anchors[i-1]:beat==='arrival'?
        {x:lerp(start.x,this.approach.x,progress),z:lerp(start.z,this.approach.z,progress)}:this.approach;
      const look=celebration?this.at(0,15):beat==='arrival'&&i===0?this.approach:rainbowSky;
      const walking=beat==='arrival'&&i===0&&Math.hypot(start.x-this.approach.x,start.z-this.approach.z)>.15;
      character.story(actor,this.ground(actor),yawTo(actor,look),celebration?'cheer':walking?'walk':'stand',undefined,dt,.96+i*.035);
    }
    for(const [i,piece] of this.colours.entries()) {
      const gather=beat==='gathering';
      const move=beat==='restoring'?T.MathUtils.smoothstep(progress,i*.055,.60+i*.055):0;
      piece.visible=(gather||beat==='restoring')&&move<.995;
      if(!piece.visible) continue;
      const angle=i*Math.PI*2/this.colours.length+(gather?progress*Math.PI*.64:Math.PI*.64);
      const endAngle=Math.PI*.5+(i-3)*.16;
      const r=rainbowBand(i)-.33;
      const scale=(gather?T.MathUtils.smoothstep(progress,.045*i,.18+.045*i):1)*(1-move*.48);
      piece.position.set(lerp(this.center.x+Math.sin(angle)*3.4,rainbowSky.x+Math.cos(endAngle)*r,move),
        lerp(floor+2.75+Math.sin(angle*2)*.32,this.ground(rainbowSky)+1.15+Math.sin(endAngle)*r,move),
        lerp(this.center.z+Math.cos(angle)*2.45,rainbowSky.z,move));
      piece.rotation.y=(gather?progress*2.2:2.2)*(1-move);
      piece.scale.setScalar(scale);
    }
    const side=wide?(celebration?2.2:lerp(5.2,2.5,progress)):beat==='arrival'?3.1:-2.6;
    this.eye.set(this.center.x+side,floor+(wide?8.2:4.4),this.center.z+(wide?21.6:10.2));
    this.focus.set(this.center.x,floor+(wide?4.9:beat==='gathering'?2.15:1.27),this.center.z+(wide?-5.7:0));
  }

  private friendship(timeline:Cinematic,dt:number) {
    const {beat,fraction}=timeline,center=this.center,floor=this.ground(center);
    const wide=beat==='celebrating'||beat==='complete';
    const family=beat==='familyGather'||beat==='familyJoy';
    const shot=wide?'wide':beat;
    this.changedShot=shot!==this.previous;this.previous=shot;
    for(const [i,character] of this.cast.entries()) {
      const anchor=i===0?this.at(0,1.05):this.at((i-2.5)*2.35,1.7+Math.abs(i-2.5)*.53);
      const start=i===0?(this.start??anchor):this.anchors[i-1];
      const walking=beat==='arrival'&&walkLine(start,anchor,this.valid);
      const p=walking?this.at(lerp(start.x,anchor.x,fraction)-center.x,lerp(start.z,anchor.z,fraction)-center.z):anchor;
      character.story(p,this.ground(p),walking?yawTo(start,anchor):yawTo(p,this.at(0,18)),
        walking?'walk':beat==='familyJoy'||beat==='celebrating'?'cheer':'stand',undefined,dt);
    }
    if(family) {
      const side=beat==='familyGather'?-1:1;
      this.eye.set(center.x+side*(8.2-fraction),floor+6.9,center.z+10.9);
      this.focus.set(center.x+side*7.4,floor+1.8,center.z-7.3);
    } else {
      this.eye.set(center.x+(wide?lerp(1.4,-1.4,fraction):1.15),floor+(wide?10.9:4.6),center.z+(wide?22.6:10.1));
      this.focus.set(center.x,floor+(wide?2.2:1.08),center.z+(wide?-4.8:.9));
    }
  }

  restore() {
    this.previous=undefined;
  }

  dispose() {
    for(const character of this.cast.slice(1)) character.dispose();
    disposeScenery(this.props);
    this.root.removeFromParent();
  }
}
