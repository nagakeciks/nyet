import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { AmbientButterflies } from './ambient-butterflies';
import { Batch, cube, disc, sphere, stone, trunk } from './art';
import { CameraObstacles, FoliagePart } from './camera-obstacles';
import { PlaygroundBubbles } from './playground-bubbles';
import type { View } from './view';
import type { Character } from './character';
import { distance, point } from './level';
import type { Point } from './level';
import type { CollisionMap, PlayerMotion } from './physics';
import { bubbleJar, equipment, pivotHeight, playBenches, playBounds, playgroundZones, playTrees, seatDistance,
  slideEnd, slideHeight, slideStart, slideTop, stairEnd, stairStart, stepCount, suspensionLength, suspensionTop,
  swingX, worldPlace } from './playground-layout';
import type { Activity, Rider } from './playground-layout';
import { FootNoah } from './playground-noah';
import { PlaygroundPlay } from './playground-play';
import type { PlaygroundRig } from './playground-rig';
import { rng } from './scenery-data';

const rounded=new RoundedBoxGeometry(1,1,1,2,.13);
const cylinder=new T.CylinderGeometry(1,1,1,10);
const wandRing=new T.TorusGeometry(.108,.018,6,22);
const jarRim=new T.TorusGeometry(.166,.026,6,22);
const colours={cream:0xfff1c8,jade:0x428e70,blue:0x56b4ca,navy:0x286579,red:0xf07a6a,yellow:0xffd47a,rose:0xf09a8c};
const origin=new T.Vector3(0,1,0);

function surfaces() {
  const geometry=new T.PlaneGeometry((playBounds.x+3)*2,(playBounds.z+3)*2,70,62);
  geometry.rotateX(-Math.PI/2);
  const points=geometry.getAttribute('position'),colors=new Float32Array(points.count*3);
  const grass=new T.Color('#a6ce77'),turf=new T.Color('#92c776'),path=new T.Color('#ebd5a3'),c=new T.Color();
  const lines=playgroundZones.flatMap(zone=>[zone.path,zone.detour]);
  for(let i=0;i<points.count;i++) {
    const p=point(points.getX(i),points.getZ(i));
    let d=Infinity;
    for(const line of lines) for(let j=1;j<line.length;j++) {
      const a=line[j-1],b=line[j],dx=b.x-a.x,dz=b.z-a.z;
      const t=T.MathUtils.clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz),0,1);
      d=Math.min(d,Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t));
    }
    c.copy(grass).lerp(turf,.48+.48*Math.sin(p.x*.11+p.z*.15))
      .lerp(path,1-T.MathUtils.smoothstep(d,1.25,2.44));
    c.multiplyScalar(1+.027*Math.sin(p.x*.67)*Math.cos(p.z*.48)).toArray(colors,i*3);
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  const terrain=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));
  terrain.receiveShadow=true;
  return terrain;
}

const materials=new Map<number,T.MeshStandardMaterial>();
function material(colour:number) {
  let result=materials.get(colour);
  if(!result) {result=new T.MeshStandardMaterial({color:colour,roughness:.81});materials.set(colour,result);}
  return result;
}
function block(parent:T.Object3D,colour:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,shape:T.BufferGeometry=rounded) {
  const mesh=new T.Mesh(shape,material(colour));
  mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);
  mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);
  return mesh;
}
function rail(parent:T.Object3D,colour:number,a:T.Vector3,b:T.Vector3,r:number) {
  const m=block(parent,colour,...a.clone().add(b).multiplyScalar(.5).toArray(),r,a.distanceTo(b),r,cylinder);
  m.quaternion.setFromUnitVectors(origin,b.clone().sub(a).normalize());
  return m;
}
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const pivot=(root:T.Group,x:number,y:number,z:number)=>{const g=new T.Group();g.position.set(x,y,z);root.add(g);return g;};

function plate(root:T.Group,radius:number,colour:number,x=0,z=0) {
  const mat=block(root,colour,x,.006,z,radius,.024,radius*.87,disc);
  mat.castShadow=false;
}
function makeSlide(root:T.Group) {
  plate(root,4.42,0xe7b69b,0,-.65);
  for(const side of [-1,1]) {
    for(const z of [-2.7,-1.23]) rail(root,colours.jade,v(side*.81,.02,z),v(side*.81,slideTop,z),.11);
    rail(root,colours.yellow,v(side*.87,.70,stairStart),v(side*.87,slideTop+.87,stairEnd),.073);
    rail(root,colours.yellow,v(side*.87,slideTop+.87,stairEnd),v(side*.87,slideTop+.87,slideStart),.073);
    for(const u of [0,.44,1]){
      const y=slideTop*u,z=T.MathUtils.lerp(stairStart,stairEnd,u);
      rail(root,colours.jade,v(side*.86,y,z),v(side*.86,y+.85,z),.064);
    }
  }
  for(let index=0;index<stepCount;index++) {
    const f=(index+1)/stepCount,y=slideTop*f,z=T.MathUtils.lerp(stairStart-.18,stairEnd,f);
    block(root,index%2?0xf6bc66:0xffd684,0,y-.065,z,1.65,.13,.44);
  }
  block(root,colours.jade,0,slideTop-.09,-1.99,1.76,.18,.72);
  const stream:number[]=[],triangles:number[]=[];
  const edges:[T.Vector3[],T.Vector3[]]=[[],[]];
  const count=26;
  for(let i=0;i<=count;i++) {
    const f=i/count,z=T.MathUtils.lerp(slideStart,slideEnd,f),y=slideHeight(f);
    stream.push(-.77,y,z,.77,y,z);
    if(i<count) {const n=i*2;triangles.push(n,n+2,n+1,n+1,n+2,n+3);}
    edges[0].push(v(-.77,y+.13,z));edges[1].push(v(.77,y+.13,z));
  }
  for(const points of edges) {
    const pipe=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),28,.102,8,false),material(colours.red));
    pipe.castShadow=true;pipe.receiveShadow=true;root.add(pipe);
  }
  const surface=new T.BufferGeometry();
  surface.setAttribute('position',new T.Float32BufferAttribute(stream,3));surface.setIndex(triangles);surface.computeVertexNormals();
  const finish=new T.Mesh(surface,new T.MeshStandardMaterial({color:0xffb953,side:T.DoubleSide,roughness:.56}));
  finish.receiveShadow=true;root.add(finish);
  block(root,colours.red,0,.146,slideEnd,1.65,.247,.27);
}

function makeSeesaw(root:T.Group) {
  plate(root,3.82,0xf1d39a);
  block(root,0x57a688,0,.29,0,.95,.57,1.08);
  block(root,colours.jade,0,pivotHeight*.51,0,.53,pivotHeight,.59);
  const hinge=pivot(root,0,pivotHeight,0);
  const hub=block(root,colours.navy,0,pivotHeight,0,.31,.31,.83,cylinder);hub.rotation.x=Math.PI/2;
  block(hinge,colours.red,0,0,0,5.25,.19,.46);
  for(const side of [-1,1]) {
    block(hinge,colours.yellow,side*seatDistance,.103,0,.66,.17,.86);
    for(const z of [-.26,.26]) rail(hinge,colours.navy,v(side*1.59,.06,z),v(side*1.59,.66,z),.06);
    rail(hinge,colours.blue,v(side*1.59,.66,-.34),v(side*1.59,.66,.34),.079);
    rail(hinge,colours.navy,v(side*1.64,-.37,-.29),v(side*1.64,-.37,.29),.057);
  }
  return hinge;
}
function makeSwings(root:T.Group) {
  plate(root,3.94,0xb6d4ad);
  for(const side of [-1,1]) {
    for(const z of [-1.18,1.18]) rail(root,colours.blue,v(side*2.79,0,z),v(side*2.69,suspensionTop,.03),.11);
    rail(root,colours.navy,v(side*2.74,1.04,-.83),v(side*2.74,1.04,.83),.067);
  }
  rail(root,colours.yellow,v(-2.89,suspensionTop,0),v(2.89,suspensionTop,0),.123);
  return ([0,1] as const).map((rider)=>{
    const frame=pivot(root,swingX(rider),suspensionTop,0);
    for(const side of [-1,1]) {
      rail(frame,colours.cream,v(side*.43,-.025,0),v(side*.43,-suspensionLength,0),.052);
      block(frame,0xeab355,side*.43,-suspensionLength+.78,.014,.15,.38,.15,cylinder);
    }
    block(frame,rider===0?colours.red:colours.jade,0,-suspensionLength,0,1.07,.15,.77);
    return frame;
  });
}

function bubbleTable(root:T.Group) {
  plate(root,3.42,0xcddcb0,0,-.28);
  for(const x of [-1.41,1.41]) {
    block(root,0x7166a7,x,.52,.37,.19,1.04,.78);
    block(root,0x8bbab5,x,.08,.37,.55,.16,.97);
  }
  block(root,0xb58fd2,0,1,.16,3.67,.27,1.15);
  for(const i of [0,1] as const) {
    const jar=bubbleJar(i),hue=i===0?0xf9cb61:0x7fc9e5;
    block(root,hue,jar.x,jar.y,jar.z,.19,.36,.19,cylinder);
    block(root,0x9ededa,jar.x,jar.y+.18,jar.z,.153,.026,.153,cylinder);
    block(root,0xffecc9,jar.x,jar.y+.20,jar.z,1,1,1,jarRim).rotation.x=Math.PI/2;
  }
  for(const [x,y,r] of [[-.36,.77,.13],[.03,.62,.20],[.41,.77,.105]]) {
    block(root,0xfdf1d9,x,y,.75,r*7,r*7,1,wandRing);
  }
}

function marker(color:number) {
  const group=new T.Group();
  const disc=new T.Mesh(new T.CircleGeometry(.29,24),new T.MeshBasicMaterial({color:0xfff3ce,side:T.DoubleSide}));
  const arrow=new T.BufferGeometry();
  arrow.setAttribute('position',new T.Float32BufferAttribute([-.083,.117,.009,-.083,-.117,.009,.134,0,.009],3));
  const glyph=new T.Mesh(arrow,new T.MeshBasicMaterial({color,side:T.DoubleSide}));
  group.add(disc,glyph);
  group.rotation.y=.16;
  return group;
}

export class PlaygroundWorld {
  readonly root=new T.Group();
  readonly terrain=surfaces();
  readonly cameraObstacles=new CameraObstacles();
  readonly collectibles=new Map<string,T.Group>();
  readonly language=()=>{};
  readonly play:PlaygroundPlay;
  readonly hits=new Map<Activity,T.Group>();
  readonly eye=new T.Vector3();
  readonly focus=new T.Vector3();
  private readonly butterflies=new AmbientButterflies(this.root,[point(-15,9),point(9,7),point(-6,-10),point(16,-6)],()=>0);
  private readonly flags=new Map<Activity,T.Group>();
  private readonly hinge:T.Group;
  private readonly swings:T.Group[];
  private readonly heroRig:PlaygroundRig;
  private readonly bubbleFx=new PlaygroundBubbles(this.root);
  private readonly wands:readonly T.Group[];
  private readonly bubbleForeground:T.Object3D[];
  private readonly cycles=[-1,-1];
  private readonly ring=new T.Vector3();
  private readonly axis=new T.Vector3();
  private readonly blow=new T.Vector3(.09,.26,1).normalize();
  private heroPosed=false;

  static async load(map:CollisionMap,hero:Character) {
    return new PlaygroundWorld(map,hero,await FootNoah.load());
  }

  constructor(map:CollisionMap,private readonly hero:Character,readonly noah:FootNoah) {
    this.play=new PlaygroundPlay(map);
    if(!hero.playgroundRig) throw new Error('Missing Nyet playground rig');
    this.heroRig=hero.playgroundRig;
    this.root.add(this.terrain,noah.root);
    const rig=(id:Activity,width:number,height:number,depth:number,y=0)=>{
      const spec=equipment[id],group=new T.Group();
      group.position.set(spec.x,0,spec.z);group.rotation.y=spec.yaw;
      const zone=new T.Mesh(new T.BoxGeometry(width,height,depth),new T.MeshBasicMaterial({visible:false}));
      zone.position.y=height*.5+y;
      group.add(zone);
      this.hits.set(id,group);
      const flag=marker(spec.colour);flag.position.set(0,height+.57,.18);group.add(flag);
      this.flags.set(id,flag);this.root.add(group);
      return group;
    };
    makeSlide(rig('slide',2.2,3.63,7.8));
    this.hinge=makeSeesaw(rig('seesaw',5.8,1.72,1.35,.14));
    this.swings=makeSwings(rig('swing',6.0,3.65,1.7));
    bubbleTable(rig('bubble_play',3.78,1.52,1.25));
    this.wands=[0xf7c34c,0x67c9e8].map(colour=>{
      const wand=new T.Group();
      block(wand,colour,0,.085,0,.039,.25,.039,cylinder);
      block(wand,colour,0,.313,0,1,1,1,wandRing);
      this.root.add(wand);
      return wand;
    });
    this.parkWands();
    this.scenery();
    this.bubbleForeground=[hero.root,...this.root.children.filter(child=>child!==this.bubbleFx.bubbles&&child!==this.bubbleFx.bursts)];
  }

  private scenery() {
    const props=new Batch(),random=rng(34016);
    for(const [i,tree] of playTrees.entries()) {
      const {x,z,size:s}=tree;
      const foliage=new FoliagePart();
      props.add(trunk,0x9e6c43,x,s*.82,z,.58*s*.55,s*1.64,.58*s*.55,i*.26,0,.07,foliage);
      for(let k=0;k<6;k++) {
        const a=k*1.05;
        props.add(sphere,k%2?0x78af59:0x5b9d51,x+Math.sin(a)*s*.39,s*(1.55+.35*Math.cos(a)),
          z+Math.cos(a)*s*.39,s*.64,s*.51,s*.62,a,0,.06,foliage);
      }
      this.cameraObstacles.addFoliage(foliage);
    }
    for(const p of playBenches) {
      props.add(rounded,0xdca675,p.x,.65,p.z,2.28,.14,.70);
      props.add(rounded,0xc68c59,p.x,1.08,p.z-.28,2.26,.48,.12);
      for(const x of [-.85,.85]) props.add(rounded,0x648073,p.x+x,.34,p.z,.18,.66,.55);
    }
    for(const x of [-playBounds.x-.22,playBounds.x+.22]) {
      for(let i=-8;i<=8;i++) props.add(rounded,0xf5e8bd,x,.63,i*2.4,.24,1.35,.26);
      props.add(cube,0x8da971,x,.55,0,.16,.16,39);
    }
    for(const z of [-playBounds.z-.22,playBounds.z+.22]) {
      for(let i=-10;i<=10;i++) props.add(rounded,0xf5e8bd,i*2.43,.63,z,.26,1.35,.24);
      props.add(cube,0x8da971,0,.55,z,50,.16,.16);
    }
    for(let i=0;i<148;i++) {
      const x=(random()-.5)*46,z=(random()-.5)*34;
      if((Math.abs(z)<7&&Math.abs(x)<17)||Math.abs(x)<2.5) continue;
      const s=.2+random()*.21,shade=[0xf4a1a6,0xf5cc69,0xa68cd9,0xfdf2b6][i%4];
      props.add(trunk,0x659852,x,s,z,.026,s*2,.026);
      for(let j=0;j<4;j++) {
        const a=j*Math.PI*.5;
        props.add(sphere,shade,x+Math.cos(a)*s*.35,s*1.9,z+Math.sin(a)*s*.35,s*.27,s*.18,s*.26);
      }
      props.add(sphere,0xffda76,x,s*2.03,z,s*.22,s*.18,s*.22);
    }
    for(let i=0;i<12;i++) {
      const angle=i*Math.PI/6;
      props.add(stone,i%2?0x9ec57c:0xaecb84,Math.sin(angle)*30,-.6,Math.cos(angle)*25,5,2.1,4.7,angle);
    }
    props.emit(this.root);
  }

  get cameraActive() {return this.play.onEquipment;}
  step(dt:number,player:PlayerMotion) {this.play.step(dt,player);}
  reset() {
    this.play.reset();
    this.bubbleFx.clear();
    this.cycles.fill(-1);
    this.parkWands();
    this.noah.place(this.play.companion.position,this.play.companion.facing,0,0);
    this.heroPosed=false;
  }

  renderRide(dt:number,low=false) {
    const play=this.play;
    this.hinge.rotation.z=play.selected==='seesaw'?play.angles[0]:0;
    this.swings.forEach((s,i)=>s.rotation.x=play.selected==='swing'?play.angles[i]:0);
    const monkey=play.poses[0],noah=play.poses[1];
    if(monkey?.cadence) {
      this.heroPosed=false;
      this.hero.story(monkey.position,monkey.position.y,monkey.yaw,'walk',undefined,dt,monkey.cadence/2.5);
    } else if(monkey) {
      if(!this.heroPosed) {this.hero.story(monkey.position,monkey.position.y,monkey.yaw,'stand',undefined,0);this.heroPosed=true;}
      this.heroRig.apply(monkey);
      this.hero.alignGroundShadow(0);
    } else this.heroPosed=false;

    const rem=play.companion;
    if(noah?.cadence) this.noah.place(noah.position,noah.yaw,noah.cadence,dt);
    else if(noah) this.noah.ride(noah,play.phase==='climb'?'Climb_Steps':
      play.selected==='slide'?'Slide_Seated':play.selected==='swing'?'Swing_Seated':play.selected==='bubble_play'?'Bubble_Wand':'Seesaw_Seated');
    else this.noah.place(rem.position,rem.facing,Math.hypot(rem.velocity.x,rem.velocity.z),dt,play.happy>0);
    this.bubbleFrame(dt,low);
    if(play.selected) {
      const spec=equipment[play.selected],eye=worldPlace(play.selected,spec.eye),look=worldPlace(play.selected,spec.look);
      this.eye.set(eye.x,eye.y,eye.z);this.focus.set(look.x,look.y,look.z);
    }
    return !!monkey;
  }

  private parkWands() {
    for(const i of [0,1] as const) {
      const jar=bubbleJar(i);
      const p=worldPlace('bubble_play',{...jar,y:jar.y+.46});
      this.wands[i].position.set(p.x,p.y,p.z);
      this.wands[i].rotation.set(0,0,Math.PI);
    }
  }

  private bubbleFrame(dt:number,low:boolean) {
    const playing=this.play.selected==='bubble_play'&&this.play.onEquipment;
    if(!playing) {
      this.parkWands();this.bubbleFx.clear();this.cycles.fill(-1);
      return;
    }
    for(const i of [0,1] as const) this.updateWand(i,dt,low);
    if(dt>0) this.bubbleFx.step(dt,low);
  }

  private updateWand(i:Rider,dt:number,low:boolean) {
    const prop=this.wands[i],pose=this.play.poses[i],wand=pose?.wand;
    if(!wand) return;
    const rig=i===0?this.heroRig:this.noah;
    rig.wandGrip(prop.position);
    const weight=pose.poseBlend??1;
    const jar=bubbleJar(i),parked=worldPlace('bubble_play',{...jar,y:jar.y+.46});
    prop.position.lerp(this.ring.set(parked.x,parked.y,parked.z),1-weight);
    const axis=this.axis.set(wand.axis.x,wand.axis.y,wand.axis.z).normalize();
    prop.quaternion.setFromUnitVectors(origin,axis);
    const clock=this.play.bubbleCycle(i);
    if(dt>0&&this.play.phase==='play'&&clock.blowing&&clock.cycle!==this.cycles[i]) {
      this.cycles[i]=clock.cycle;
      this.ring.copy(prop.position).addScaledVector(axis,.313);
      this.bubbleFx.emit(this.ring,this.blow,low);
    }
  }

  popBubble(x:number,y:number,view:View) {
    return this.play.selected==='bubble_play'&&this.play.phase==='play'&&
      this.bubbleFx.pop(x,y,view,this.bubbleForeground);
  }

  get bubbleStats() {
    return {...this.bubbleFx.stats,rings:this.wands.map((wand,i)=>{
      this.ring.set(0,.313,0).applyQuaternion(wand.quaternion).add(wand.position);
      return {x:this.ring.x,y:this.ring.y,z:this.ring.z,blowing:this.play.bubbleCycle(i as Rider).blowing};
    })};
  }

  update(time:number,p:Point,_collected:Set<string>,low:boolean) {
    this.butterflies.update(time,p,low);
    for(const [id,flag] of this.flags) {
      flag.visible=!this.play.onEquipment&&distance(p,equipment[id])<14;
      flag.rotation.y=.21+Math.sin(time*.81)*.19;
      flag.scale.setScalar(this.play.selected===id?1.21:1);
    }
  }

  dispose() {this.bubbleFx.dispose();this.noah.dispose();}
}
