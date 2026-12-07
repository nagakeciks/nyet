import * as T from 'three';
import { motion } from './physics';
import { characters } from './character-id';
import type { CharacterId } from './character-id';

export const supplied=characters.nyet.clips;
export const noahClips=characters.noah.clips;
export type StoryPose='stand'|'walk'|'sit'|'eat'|'work'|'cheer';
type Owner='locomotion'|'cinematic'|'playground';
export type Locomotion='idle'|'walking'|'running'|'jumping'|'celebrating';

export function selectLocomotion(previous:Locomotion,speed:number,jumping:boolean,celebrating:boolean,id:CharacterId='nyet'):Locomotion {
  if(jumping) return 'jumping';
  if(celebrating && speed<.16) return 'celebrating';
  if(speed<.16) return 'idle';
  const threshold=(previous==='running'?.45:.55)-(id==='noah'?.10:0);
  return speed>=motion.speed*threshold?'running':'walking';
}

export function strideRate(state:Locomotion,speed:number,id:CharacterId='nyet') {
  const reference=characters[id].stride[state==='running'?'running':'walking'];
  return T.MathUtils.clamp(speed/reference,.48,1.56);
}

const groundEnvelope=[
  [.30,0],[.40,-.015],[.50,.027],[.60,.175],[.70,.35],[.80,.48],
  [.90,.43],[1.0,.331],[1.1,.134],[1.2,-.068],[1.3,-.046],[1.4,-.021],[1.62,.019]
];
const jumpTimeline=[[.30,0],[.45,.087],[.80,.34],[1.18,.675],[1.62,.835]];

function interpolate(curve:number[][],value:number) {
  let i=1;
  while(i<curve.length-1 && value>curve[i][0]) i++;
  const [a,b]=[curve[i-1],curve[i]];
  return T.MathUtils.lerp(a[1],b[1],T.MathUtils.clamp((value-a[0])/(b[0]-a[0]),0,1));
}

export function gameplayJump(clip:T.AnimationClip,hip:T.Vector3) {
  const tracks=clip.tracks.map(original=>{
    const track=original.clone();
    const interpolateTrack=track.InterpolantFactoryMethodLinear();
    const times=[.30,...Array.from(track.times).filter(time=>time>.3001 && time<1.6199),1.62];
    const values:number[]=[];
    for(const time of times) {
      const pose=Array.from(interpolateTrack.evaluate(time) as Float32Array);
      if(track.name==='mixamorigHips.position') {
        pose[0]=hip.x;
        pose[1]-=interpolate(groundEnvelope,time);
        pose[2]=hip.z;
      }
      values.push(...pose);
    }
    track.times=new Float32Array(times.map(time=>interpolate(jumpTimeline,time)));
    track.values=new Float32Array(values);
    return track;
  });
  return new T.AnimationClip(supplied.jumping,.835,tracks);
}

export function noahJump(clip:T.AnimationClip,hip:T.Vector3) {
  const duration=.835;
  const tracks=clip.tracks.map(original=>{
    const track=original.clone();
    if(track.name==='mixamorigHips.position') {
      // Armature units are centimetres. Strip forward travel and the airborne
      // hip arc while retaining the slight crouch through the landing steps.
      const rise=[[0,0],[.10,7.91],[.20,17.12],[.30,22.03],[.34,22.68],
        [.40,21.81],[.50,15.20],[.60,4.34],[.667,0],[.867,0]];
      for(let i=0;i<track.times.length;i++) {
        track.values[i*3]=hip.x;
        track.values[i*3+1]+=hip.y-original.values[1]-interpolate(rise,track.times[i]);
        track.values[i*3+2]=hip.z;
      }
    }
    track.times=track.times.map(time=>time*duration/clip.duration);
    return track;
  });
  return new T.AnimationClip(clip.name,duration,tracks);
}

function idleClip(root:T.Object3D) {
  const times=[0,.9,1.8,2.7,3.6];
  const tracks:T.KeyframeTrack[]=[];
  const head=root.getObjectByName('mixamorigHead');
  const spine=root.getObjectByName('mixamorigSpine2');
  for(const [bone,angles] of [[head,[0,.028,.003,-.022,0]],[spine,[0,-.018,0,.013,0]]] as const) {
    if(!bone) continue;
    const values=angles.flatMap(angle=>bone.quaternion.clone()
      .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),angle)).toArray());
    tracks.push(new T.QuaternionKeyframeTrack(bone.name+'.quaternion',times,values));
  }
  if(spine) {
    const values=[1,1.012,1.018,1.008,1].flatMap(size=>[spine.scale.x,spine.scale.y*size,spine.scale.z]);
    tracks.push(new T.VectorKeyframeTrack(spine.name+'.scale',times,values));
  }
  return new T.AnimationClip('Idle',3.6,tracks);
}

function workClip(root:T.Object3D) {
  const times=[0,.24,.56,.84,1.2];
  const tracks:T.KeyframeTrack[]=[];
  for(const [name,axis,angles] of [
    ['mixamorigSpine2',new T.Vector3(1,0,0),[0,.17,.26,.11,0]],
    ['mixamorigHead',new T.Vector3(1,0,0),[0,.10,.19,.07,0]],
    ['mixamorigRightArm',new T.Vector3(1,0,0),[.24,.54,.78,.43,.24]],
    ['mixamorigRightForeArm',new T.Vector3(1,0,0),[.32,.62,.84,.51,.32]]
  ] as const) {
    const bone=root.getObjectByName(name);
    if(!bone) continue;
    const values=angles.flatMap(angle=>bone.quaternion.clone()
      .multiply(new T.Quaternion().setFromAxisAngle(axis,angle)).toArray());
    tracks.push(new T.QuaternionKeyframeTrack(bone.name+'.quaternion',times,values));
  }
  return new T.AnimationClip('Sandcastle_Gesture',1.2,tracks);
}

export class RigAnimation {
  private readonly mixer:T.AnimationMixer;
  private readonly actions=new Map<Locomotion,T.AnimationAction>();
  private readonly storyActions=new Map<StoryPose,T.AnimationAction>();
  private readonly root:T.Object3D;
  private readonly neutral:{bone:T.Bone;rotation:T.Quaternion;position:T.Vector3;scale:T.Vector3}[]=[];
  private owner:Owner='locomotion';
  private current?:T.AnimationAction;
  private outgoing?:T.AnimationAction;
  private blendLeft=0;
  state:Locomotion='idle';
  get clip() { return this.current?.getClip().name ?? 'Neutral'; }
  get time() { return this.current?.time??0; }
  get rate() { return this.current?.getEffectiveTimeScale() ?? 0; }

  constructor(root:T.Object3D,clips:T.AnimationClip[],private readonly character:CharacterId='nyet') {
    this.root=root;
    root.traverse(bone=>{
      if(bone instanceof T.Bone) this.neutral.push({bone,rotation:bone.quaternion.clone(),position:bone.position.clone(),scale:bone.scale.clone()});
    });
    this.mixer=new T.AnimationMixer(root);
    const hip=root.getObjectByName('mixamorigHips');
    const byName=new Map(clips.map(clip=>[clip.name,clip]));
    const idle=byName.get('Idle')??idleClip(root);
    const names=characters[character].clips;
    const jump=character==='noah'?noahJump:gameplayJump;
    this.actions.set('idle',this.mixer.clipAction(idle));
    for(const state of ['walking','running','jumping'] as const) {
      const clip=byName.get(names[state]);
      if(!clip) continue;
      const action=this.mixer.clipAction(state==='jumping'&&hip?jump(clip,hip.position):clip);
      if(state==='jumping') {
        action.setLoop(T.LoopOnce,1);
        action.clampWhenFinished=true;
      }
      this.actions.set(state,action);
    }
    const celebration=byName.get('Celebrate');
    if(celebration) {
      const action=this.mixer.clipAction(celebration);
      this.actions.set('celebrating',action);
      this.storyActions.set('cheer',action);
    }
    this.storyActions.set('stand',this.actions.get('idle')!);
    if(character==='nyet') this.storyActions.set('work',this.mixer.clipAction(workClip(root)));
    this.storyActions.set('walk',this.actions.get('walking')??this.actions.get('idle')!);
    const eating=byName.get('eating');
    if(eating) {
      const hold=new T.AnimationClip('Sit_Idle',1,eating.tracks.map(track=>{
        const first=Array.from(track.values.slice(0,track.getValueSize()));
        const copy=track.clone();
        copy.times=new Float32Array([0,1]);
        copy.values=new Float32Array([...first,...first]);
        return copy;
      }));
      this.storyActions.set('sit',this.mixer.clipAction(hold));
      const action=this.mixer.clipAction(eating).setLoop(T.LoopOnce,1);
      action.clampWhenFinished=true;
      this.storyActions.set('eat',action);
    }
  }

  private resetPose() {
    this.mixer.stopAllAction();
    this.current=this.outgoing=undefined;
    this.blendLeft=0;
    this.state='idle';
    // The sparse Idle only animates the head and spine. Its untracked joints
    // must start from the imported pose before any action saves a baseline.
    for(const {bone,rotation,position,scale} of this.neutral) {
      bone.quaternion.copy(rotation);
      bone.position.copy(position);
      bone.scale.copy(scale);
    }
  }

  private claim(owner:Owner) {
    if(this.owner===owner) return;
    this.resetPose();
    this.owner=owner;
  }

  playground(dt:number,pace?:number) {
    this.claim('playground');
    if(pace!==undefined) this.playStory('walk',dt,pace);
    else if(this.current) this.resetPose();
  }

  releasePlayground() {
    if(this.owner==='playground') this.claim('locomotion');
  }

  story(pose:StoryPose,dt:number,pace:number) {
    this.claim('cinematic');
    this.playStory(pose,dt,pace);
  }

  private playStory(pose:StoryPose,dt:number,pace:number) {
    const action=this.storyActions.get(pose)??this.storyActions.get('stand')!;
    if(this.current!==action) {
      this.outgoing?.stop();
      this.current?.stop();
      this.outgoing=undefined;
      this.current=action.reset().play();
    }
    action.setEffectiveTimeScale(pace);
    this.mixer.update(dt);
  }

  dispose() { this.mixer.stopAllAction();this.mixer.uncacheRoot(this.root); }

  get diagnostics() {
    const joint=/^mixamorig(?:Hips|(?:Left|Right)(?:Arm|ForeArm|Hand|UpLeg|Leg|Foot))$/;
    const actions=[this.current,this.outgoing].flatMap(action=>action?[{
      clip:action.getClip().name,weight:action.getEffectiveWeight(),running:action.isRunning(),
      enabled:action.enabled,paused:action.paused,loop:action.loop,clampWhenFinished:action.clampWhenFinished
    }]:[]);
    const bones=this.neutral.filter(({bone})=>joint.test(bone.name)).map(({bone,rotation,position,scale})=>({
      name:bone.name,rotation:bone.quaternion.toArray(),position:bone.position.toArray(),
      angle:bone.quaternion.angleTo(rotation),offset:bone.position.distanceTo(position),scaleDelta:bone.scale.distanceTo(scale)
    }));
    return {owner:this.owner,state:this.state,actions,bones};
  }

  update(speed:number,jumping:boolean,celebrating:boolean,dt:number) {
    this.claim('locomotion');
    const next=selectLocomotion(this.state,speed,jumping,celebrating&&this.actions.has('celebrating'),this.character);
    const action=this.actions.get(next)??this.actions.get('idle')!;
    if(this.current!==action) {
      this.outgoing?.stop();
      this.outgoing=this.current;
      this.blendLeft=next==='jumping'?.085:.19;
      this.outgoing?.fadeOut(this.blendLeft);
      action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();
      if(this.outgoing) action.fadeIn(this.blendLeft);
      this.current=action;
    }
    this.state=next;
    if(next==='running'||next==='walking') action.setEffectiveTimeScale(strideRate(next,speed,this.character));
    this.mixer.update(dt);
    if(this.outgoing) {
      this.blendLeft-=dt;
      if(this.blendLeft<=0) {
        this.outgoing.stop();
        this.outgoing=undefined;
      }
    }
  }
}
