import { distance, point } from './level';
import type { Point, Zone } from './level';
import { CollisionMap } from './physics';

export const activities=['slide','seesaw','swing','bubble_play'] as const;
export type Activity=typeof activities[number];
export type Rider=0|1;
export interface Place extends Point { y:number }
export interface RidePose {
  position:Place;
  yaw:number;
  feet?:readonly [Place,Place];
  grips?:readonly [Place,Place];
  seated?:boolean;
  poseBlend?:number;
  cadence?:number;
  wand?:{hand:Place;axis:Place};
  headPitch?:number;
}
const at=(x:number,y:number,z:number):Place=>({x,y,z});
export const playSpawn=point(0,13);
export const noahSpawn=point(2.3,11.6);
export const playBounds=point(25,19);
export const playgroundZones:Zone[]=[{
  id:'playground',path:[playSpawn,point(0,6),point(0,0),point(0,-14)],detour:[point(-17,7),point(0,7),point(17,7)],
  checkpoint:playSpawn,mainBananas:0,bonusBananas:0,colour:'#91c97b'
}];
export const playgroundHeight=()=>0;

export const equipment:Record<Activity,{x:number;z:number;yaw:number;colour:number;approach:readonly [Point,Point];eye:Place;look:Place}> = {
  slide:{x:-10,z:-.7,yaw:0,colour:0xef8065,approach:[point(-.55,-5.55),point(2.72,-5.55)],
    eye:at(8.8,5.1,8.1),look:at(0,1.48,-.3)},
  seesaw:{x:0,z:-5.7,yaw:0,colour:0xf2b64c,approach:[point(-2.12,1.88),point(2.12,1.88)],
    eye:at(6.0,3.75,9.1),look:at(0,1.10,0)},
  swing:{x:10,z:-.1,yaw:0,colour:0x5bbac0,approach:[point(-1.28,-2.05),point(1.28,-2.05)],
    eye:at(5.1,3.6,9.5),look:at(0,1.8,.2)},
  bubble_play:{x:-10,z:8,yaw:0,colour:0x8c7ddd,approach:[point(-1.02,-1.11),point(1.02,-1.11)],
    eye:at(3.1,3.25,6.9),look:at(0,1.87,-.12)}
};

export function worldPlace(id:Activity,p:Place):Place {
  const spec=equipment[id],s=Math.sin(spec.yaw),c=Math.cos(spec.yaw);
  return at(spec.x+p.x*c+p.z*s,p.y,spec.z+p.z*c-p.x*s);
}
export function activityEntry(id:Activity,rider:Rider) {
  const p=equipment[id].approach[rider];
  return worldPlace(id,at(p.x,0,p.z));
}
export const slideExit=(rider:Rider)=>worldPlace('slide',at(rider===0?-2.2:2.2,0,4.14));
export const playTrees=[[-19,10],[-19,-9],[-6,-14],[7,-14],[19,-9],[19,9],[-10,15],[12,13],[-22,-1],[22,1]]
  .map(([x,z],i)=>({x,z,radius:.68,size:2.4+i%3*.33}));
export const playBenches=[point(-17,8),point(17,8),point(-5,-15),point(5,-15)];
export function makePlaygroundCollision() {
  const map=new CollisionMap(playBounds,playSpawn,playgroundHeight);
  for(const {x,z,radius} of playTrees) map.add({x,z,radius});
  for(const p of playBenches) map.add({...p,halfX:1.15,halfZ:.36});
  function block(id:Activity,x:number,z:number,halfX:number,halfZ:number) {
    const p=worldPlace(id,at(x,0,z)),yaw=equipment[id].yaw;
    const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw));
    map.add({x:p.x,z:p.z,halfX:halfX*c+halfZ*s,halfZ:halfX*s+halfZ*c});
  }
  block('slide',0,-.68,1.0,4.02);
  block('seesaw',0,0,2.75,.60);
  block('swing',0,0,2.98,1.28);
  block('bubble_play',0,.16,1.81,.55);
  return map;
}

export const slideTop=2.72;
export const stepCount=8;
export const stairStart=-4.72;
export const stairEnd=-2.26;
export const slideStart=-1.85;
export const slideEnd=3.18;
export const slideHeight=(t:number)=>.28+(slideTop-.28)*(1-t*t*(3-2*t));
export const smooth=(t:number)=>{const f=Math.min(1,Math.max(0,t));return f*f*(3-2*f);};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export const between=(a:Place,b:Place,t:number)=>at(mix(a.x,b.x,t),mix(a.y,b.y,t),mix(a.z,b.z,t));

export const pivotHeight=1.12;
export const seatDistance=2.11;
export const suspensionTop=3.45;
export const suspensionLength=2.51;
export const swingX=(rider:Rider)=>rider===0?-1.26:1.26;
export const tiltFor=(id:Activity,clock:number,amplitude=1):readonly [number,number]=>{
  if(id==='seesaw') {
    const angle=Math.sin(clock*2.10)*.215*amplitude;
    return [angle,angle];
  }
  return [Math.sin(clock*2.24)*.315*amplitude,Math.sin(clock*2.24+.20)*.315*amplitude];
};

export function seatPose(id:'swing'|'seesaw',rider:Rider,angle:number):RidePose {
  const s=Math.sin(angle),c=Math.cos(angle),side=rider===0?-1:1;
  const w=(x:number,y:number,z:number)=>worldPlace(id,at(x,y,z));
  if(id==='seesaw') {
    const beam=(x:number,y:number,z:number)=>w(x*c-y*s,pivotHeight+x*s+y*c,z);
    const position=beam(side*seatDistance,.11,0);
    return {position,yaw:equipment[id].yaw-side*Math.PI/2,seated:true,
      grips:[beam(side*1.59,.66,-side*.23),beam(side*1.59,.66,side*.23)],
      feet:[beam(side*1.64,-.33,-side*.23),beam(side*1.64,-.33,side*.23)]};
  }
  const x=swingX(rider);
  const chain=(lx:number,y:number,z:number)=>w(x+lx,suspensionTop+y*c-z*s,y*s+z*c);
  const position=chain(0,-suspensionLength+.08,0);
  return {position,yaw:equipment[id].yaw,seated:true,
    grips:[chain(.43,-suspensionLength+.76,.025),chain(-.43,-suspensionLength+.76,.025)],
    feet:[chain(.22,-suspensionLength-.39,.67),chain(-.22,-suspensionLength-.39,.67)]};
}

export const bubbleJar=(rider:Rider)=>at((rider===0?-1.02:1.02)-.38,1.18,-.21);

export const approachReady=(p:Point,to:Point)=>distance(p,to)<.49;
export const equipmentGlyph:Record<Activity,string>={
  slide:'M2 19h20m-17 0V6h5l8 9h3M5 11h4m-4 4h4',
  seesaw:'M3 15l18-7m-10 4 4 8H8zM4 12v3m14-7V5',
  swing:'M2 20 6 4h12l4 16M8 5v10m8-10v10M7 15h10',
  bubble_play:'M16 13a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm6-7a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM6 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z'
};
