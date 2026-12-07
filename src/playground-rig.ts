import * as T from 'three';
import type { Place, RidePose } from './playground-layout';

const up=new T.Vector3(0,1,0);
const xyz=(p:Place)=>new T.Vector3(p.x,p.y,p.z);
const clean=(name:string)=>name.replace(/[^a-z0-9]/gi,'').toLowerCase();
type Chain=readonly [T.Bone,T.Bone,T.Bone];
interface Rest {
  bone:T.Bone;
  rotation:T.Quaternion;
  position:T.Vector3;
  scale:T.Vector3;
}

export class PlaygroundRig {
  private readonly rest:Rest[];
  private readonly hips:T.Bone;
  private readonly head:T.Bone;
  private readonly pitch=new T.Quaternion();
  private readonly arms:readonly [Chain,Chain];
  private readonly legs:readonly [Chain,Chain];
  private readonly footRotation:readonly [T.Quaternion,T.Quaternion];
  private readonly hipOffset:T.Vector3;
  private readonly shoulder=new T.Vector3();
  private readonly middle=new T.Vector3();
  private readonly tip=new T.Vector3();
  private readonly axis=new T.Vector3();
  private readonly side=new T.Vector3();
  private readonly bend=new T.Vector3();
  private readonly end=new T.Vector3();
  private readonly normal=new T.Vector3();
  private readonly aim=new T.Vector3();
  private readonly turn=new T.Quaternion();
  private readonly base=new T.Quaternion();
  private readonly parent=new T.Quaternion();
  private readonly yaw=new T.Quaternion();

  constructor(private readonly root:T.Group,private readonly visual:T.Group) {
    let rig:T.Skeleton|undefined;
    visual.traverse(node=>{if(node instanceof T.SkinnedMesh) rig??=node.skeleton;});
    if(!rig) throw new Error('Playground needs a skinned character');
    const skeleton=rig;
    const bones=new Map(skeleton.bones.map(bone=>[clean(bone.name),bone]));
    const bone=(name:string)=>{
      const found=bones.get('mixamorig'+name.toLowerCase());
      if(!found) throw new Error('Missing playground bone '+name);
      return found;
    };
    const chain=(side:string,a:string,b:string,c:string):Chain=>[bone(side+a),bone(side+b),bone(side+c)];
    this.hips=bone('Hips');
    this.head=bone('Head');
    this.arms=[chain('Left','Arm','ForeArm','Hand'),chain('Right','Arm','ForeArm','Hand')];
    this.legs=[chain('Left','UpLeg','Leg','Foot'),chain('Right','UpLeg','Leg','Foot')];
    root.updateWorldMatrix(true,true);
    this.rest=skeleton.bones.map(bone=>({bone,rotation:bone.quaternion.clone(),position:bone.position.clone(),scale:bone.scale.clone()}));
    this.hipOffset=root.worldToLocal(this.hips.getWorldPosition(new T.Vector3()));
    this.footRotation=[this.legs[0][2].getWorldQuaternion(new T.Quaternion()),this.legs[1][2].getWorldQuaternion(new T.Quaternion())];
  }

  restore() {
    for(const {bone,rotation,position,scale} of this.rest) {
      bone.quaternion.copy(rotation);bone.position.copy(position);bone.scale.copy(scale);
    }
  }

  apply(pose:RidePose) {
    const weight=pose.poseBlend??1;
    const hipWeight=pose.seated?weight:0;
    this.yaw.setFromAxisAngle(up,pose.yaw);
    this.visual.rotation.y=pose.yaw;
    const offset=this.hipOffset.clone().applyQuaternion(this.yaw).multiplyScalar(hipWeight);
    this.root.position.set(pose.position.x-offset.x,pose.position.y+(pose.seated?.16*hipWeight:0)-offset.y,pose.position.z-offset.z);
    this.restore();
    this.root.updateMatrixWorld(true);
    if(pose.headPitch) {
      this.head.parent!.getWorldQuaternion(this.parent).invert();
      this.axis.set(1,0,0).applyQuaternion(this.yaw).applyQuaternion(this.parent);
      this.head.quaternion.premultiply(this.pitch.setFromAxisAngle(this.axis,pose.headPitch*weight));
    }
    if(pose.wand) {
      const wand=pose.wand;
      this.solve(this.arms[1],xyz(wand.hand),this.aim.set(-.82,-.62,.22).applyQuaternion(this.yaw),weight);
      this.aim.set(.35,.73,.14).applyQuaternion(this.yaw).add(this.root.position);
      this.solve(this.arms[0],this.aim.clone(),this.end.set(.64,-1,0).applyQuaternion(this.yaw),weight);
    }
    if(pose.feet) for(const i of [0,1] as const) {
      const leg=this.legs[i],foot=xyz(pose.feet[i]);
      foot.y=Math.max(.13,foot.y);
      this.solve(leg,foot,this.aim.set(i===0?.16:-.16,0,1).applyQuaternion(this.yaw),weight);
      const end=leg[2],neutral=this.turn.copy(this.yaw).multiply(this.footRotation[i]);
      end.parent!.getWorldQuaternion(this.parent).invert();
      end.quaternion.slerp(this.parent.multiply(neutral),weight);
      end.updateWorldMatrix(false,true);
    }
    if(pose.grips) for(const i of [0,1] as const) {
      const palm=xyz(pose.grips[i]);
      this.solve(this.arms[i],palm,this.aim.set(i===0?.55:-.55,-1,.02).applyQuaternion(this.yaw),weight);
    }
  }

  wandGrip(target:T.Vector3) {
    const hand=this.arms[1][2];
    return hand.getWorldPosition(target);
  }

  private solve(chain:Chain,target:T.Vector3,pole:T.Vector3,weight:number) {
    const [upper,lower,tip]=chain;
    upper.getWorldPosition(this.shoulder);lower.getWorldPosition(this.middle);tip.getWorldPosition(this.tip);
    const a=this.shoulder.distanceTo(this.middle),b=this.middle.distanceTo(this.tip);
    this.axis.copy(target).sub(this.shoulder);
    const dist=T.MathUtils.clamp(this.axis.length(),Math.abs(a-b)+.002,a+b-.002);
    this.axis.normalize();
    const reach=(a*a+dist*dist-b*b)/(2*dist);
    this.side.copy(pole).addScaledVector(this.axis,-pole.dot(this.axis)).normalize();
    this.bend.copy(this.shoulder).addScaledVector(this.axis,reach).addScaledVector(this.side,Math.sqrt(Math.max(0,a*a-reach*reach)));
    this.end.copy(this.shoulder).addScaledVector(this.axis,dist);
    this.aimBone(upper,this.axis.copy(this.middle).sub(this.shoulder),this.normal.copy(this.bend).sub(this.shoulder),weight);
    lower.getWorldPosition(this.middle);tip.getWorldPosition(this.tip);
    this.aimBone(lower,this.axis.copy(this.tip).sub(this.middle),this.normal.copy(this.end).sub(this.middle),weight);
  }

  private aimBone(bone:T.Bone,from:T.Vector3,to:T.Vector3,weight:number) {
    this.turn.setFromUnitVectors(from.normalize(),to.normalize());
    bone.getWorldQuaternion(this.base);
    bone.parent!.getWorldQuaternion(this.parent).invert();
    bone.quaternion.slerp(this.parent.multiply(this.turn).multiply(this.base),weight);
    bone.updateWorldMatrix(false,true);
  }
}
