import { Destination } from './destination';
import { distance, point } from './level';
import type { Point } from './level';
import { PlayerMotion } from './physics';
import type { CollisionMap } from './physics';
import { activityEntry, approachReady, between, bubbleJar, equipment, noahSpawn, seatPose, slideEnd, slideExit, slideHeight,
  slideStart, slideTop, smooth, stairEnd, stairStart, stepCount, tiltFor, worldPlace } from './playground-layout';
import type { Activity, Place, RidePose, Rider } from './playground-layout';

export type ActivityPhase='idle'|'approach'|'mount'|'play'|'settle'|'dismount'|'slideQueue'|'climb'|'slideSeat'|'sliding'|'slideExit';
const p3=(x:number,y:number,z:number):Place=>({x,y,z});
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const two=[0,1] as const;

export class PlaygroundPlay {
  companion:PlayerMotion;
  phase:ActivityPhase='idle';
  selected?:Activity;
  last?:Activity;
  elapsed=0;
  time=0;
  turn:Rider=0;
  readonly slides:Rider[]=[];
  readonly poses:[RidePose|undefined,RidePose|undefined]=[undefined,undefined];
  angles:readonly [number,number]=[0,0];
  happy=0;
  private readonly targets:readonly [Destination,Destination];
  private readonly wander:Destination;
  private readonly origins:[Place,Place]=[p3(0,0,0),p3(0,0,0)];
  private readonly entryYaw:[number,number]=[0,0];
  private queue?:Activity;
  private stopped=false;
  private stopAngles:readonly [number,number]=[0,0];
  private ambient=0;
  private wanderIndex=0;
  private approachPoint:Place=p3(0,0,0);
  private bubbleEnding?:[RidePose,RidePose];

  constructor(private readonly map:CollisionMap) {
    const valid=(p:Point)=>map.valid(p);
    this.targets=[new Destination(valid),new Destination(valid)];
    this.wander=new Destination(valid);
    this.companion=new PlayerMotion(map);
    this.reset();
  }

  get busy() {return this.phase!=='idle';}
  get onEquipment() {return this.busy&&this.phase!=='approach';}
  get noahPosition() {return this.poses[1]?.position??this.companion.position;}

  setCompanion(actor:PlayerMotion) {
    this.companion=actor;
    this.wander.cancel();
    this.ambient=0;
  }

  reset() {
    this.finish();
    this.selected=this.last=this.queue=undefined;
    this.wander.cancel();
    this.companion.setPosition(noahSpawn);
    this.companion.facing=Math.PI;
    this.happy=this.time=this.ambient=0;
    this.slides.length=0;
  }

  choose(id:Activity,player:PlayerMotion) {
    if(this.onEquipment) {
      if(this.selected!==id) {this.queue=id;this.stop();}
      return true;
    }
    if(this.phase==='approach'&&this.selected===id) return true;
    this.finish();
    const people=[player,this.companion];
    for(const i of two) if(!this.targets[i].start(people[i].position,activityEntry(id,i))) {
      this.finish();return false;
    }
    this.selected=id;this.last=undefined;
    this.happy=0;this.stopped=false;this.turn=0;
    this.slides.length=0;
    this.phase='approach';
    this.wander.cancel();
    return true;
  }

  stop() {
    if(this.phase==='approach') {this.finish();return;}
    if(this.onEquipment) this.stopped=true;
  }

  stopForManual() {this.queue=undefined;this.stop();}

  private switchTo(phase:ActivityPhase) {this.phase=phase;this.elapsed=0;}
  private finish() {
    this.switchTo('idle');
    this.selected=undefined;this.stopped=false;
    this.targets.forEach(route=>route.cancel());
    this.poses[0]=this.poses[1]=undefined;
    this.angles=[0,0];
    this.bubbleEnding=undefined;
  }

  private complete(player:PlayerMotion) {
    if(!this.stopped) {this.last=this.selected;this.happy=1.7;}
    this.finish();
    const pending=this.queue;
    this.queue=undefined;
    if(pending) this.choose(pending,player);
  }

  idle(dt:number,player:Point) {
    this.time+=dt;
    this.happy=Math.max(0,this.happy-dt);
    if(this.happy>0) {this.companion.stop();return;}
    this.ambient-=dt;
    const p=this.companion.position;
    if(this.ambient<=0&&(distance(p,player)>5||!this.wander.target&&this.wanderIndex%3===0)) {
      this.ambient=1.7;
      const heading=(this.wanderIndex++%8)*Math.PI/4;
      const choices=[heading,heading+1.7,heading-1.7,heading+Math.PI];
      for(const angle of choices) {
        const to=point(player.x+Math.sin(angle)*3.3,player.z+Math.cos(angle)*3.3);
        if(this.map.valid(to,.69)&&this.wander.start(p,to)) break;
      }
    } else if(this.ambient<=0) {this.ambient=2.25;this.wanderIndex++;}
    const movement=this.wander.sample(p,dt);
    const canWalk=movement&&distance(p,player)>1.8;
    if(movement&&!canWalk) this.wander.cancel();
    this.companion.update(dt,canWalk?point(movement.x*.49,movement.z*.49):point(0,0),false);
  }

  step(dt:number,player:PlayerMotion) {
    const id=this.selected;
    if(!id) return;
    this.time+=dt;this.elapsed+=dt;
    const people=[player,this.companion] as const;
    if(this.phase==='approach') {
      let arrived=true;
      for(const i of two) {
        const actor=people[i],entry=activityEntry(id,i);
        const at=actor.grounded&&approachReady(actor.position,entry);
        arrived&&=at;
        if(!at) {
          const move=this.targets[i].sample(actor.position,dt);
          if(!move) {this.finish();return;}
          const scale=i===0?.66:.56;
          actor.update(dt,point(move.x*scale,move.z*scale),false);
        } else actor.stop();
      }
      if(!arrived) return;
      for(const i of two) {this.origins[i]={...people[i].position};this.entryYaw[i]=people[i].facing;}
      if(id==='slide') this.beginTurn(0,people);
      else this.switchTo('mount');
      return;
    }
    if(id==='slide') this.slide(player,people);
    else if(id==='bubble_play') this.bubble(player,people);
    else this.ride(id,player,people);
  }

  bubbleCycle(rider:Rider) {
    const period=rider===0?3.9:4.62;
    const time=this.elapsed-(rider===0?0:.58);
    const cycle=Math.floor(time/period),age=time<0?period:time%period;
    return {cycle,age,blowing:time>=0&&age>=1.27&&age<1.77};
  }

  private bubblePose(i:Rider):RidePose {
    const entry=activityEntry('bubble_play',i),jar=bubbleJar(i),clock=this.bubbleCycle(i);
    const w=(x:number,y:number,z:number)=>worldPlace('bubble_play',p3(x,y,z));
    const holding=w(jar.x,1.18,-.76);
    const dip=w(jar.x,1.58,jar.z-.12);
    const mouth=w(jar.x,1.57+i*.10,-.65);
    const down=p3(0,-.93,.35),up=p3(.74,.68,.02),idle=p3(.22,1,.11);
    const age=clock.age;
    let hand=holding,axis=idle,headPitch=0;
    if(age<.38) {
      const t=smooth(age/.38);hand=between(holding,dip,t);axis=between(idle,down,t);headPitch=t*.15;
    } else if(age<.72) {hand=dip;axis=down;headPitch=.15;}
    else if(age<1.25) {
      const t=smooth((age-.72)/.53);hand=between(dip,mouth,t);axis=between(down,up,t);headPitch=.15*(1-t);
    } else if(age<1.87) {hand=mouth;axis=up;headPitch=.085;}
    else if(age<2.5) {
      const t=smooth((age-1.87)/.63);hand=between(mouth,holding,t);axis=between(up,idle,t);headPitch=.085*(1-t);
    }
    return {position:entry,yaw:0,wand:{hand,axis},headPitch};
  }

  private bubble(player:PlayerMotion,people:readonly [PlayerMotion,PlayerMotion]) {
    if(this.phase==='play'&&this.stopped) {
      this.bubbleEnding=[this.bubblePose(0),this.bubblePose(1)];
      this.switchTo('dismount');
    }
    for(const i of two) {
      const pose=this.bubblePose(i),jar=bubbleJar(i);
      const parked=worldPlace('bubble_play',p3(jar.x,1.47,jar.z));
      if(this.phase==='mount') {
        const blend=smooth(this.elapsed/.78);
        pose.position=between(this.origins[i],pose.position,blend);
        pose.yaw=mixedYaw(this.entryYaw[i],0,blend);
        pose.wand={hand:between(parked,pose.wand!.hand,blend),axis:between(p3(0,-1,0),pose.wand!.axis,blend)};
        pose.poseBlend=blend;
      } else if(this.phase==='dismount') {
        const from=this.bubbleEnding?.[i]??pose,blend=smooth(this.elapsed/.72);
        pose.wand={hand:between(from.wand!.hand,parked,blend),axis:between(from.wand!.axis,p3(0,-1,0),blend)};
        pose.poseBlend=1-blend;
      }
      this.poses[i]=pose;
    }
    if(this.phase==='mount'&&this.elapsed>=.78) this.switchTo(this.stopped?'dismount':'play');
    if(this.phase==='dismount'&&this.elapsed>=.72) {
      for(const i of two) {people[i].setPosition(activityEntry('bubble_play',i));people[i].facing=0;}
      this.complete(player);
    }
  }

  private ride(id:'swing'|'seesaw',player:PlayerMotion,people:readonly [PlayerMotion,PlayerMotion]) {
    const phase=this.phase;
    const t=this.elapsed;
    if(phase==='play') {
      this.angles=tiltFor(id,t,smooth(t/.8));
      if(this.stopped||t>8.6) {
        this.stopAngles=this.angles;
        this.switchTo('settle');
      }
    } else if(phase==='settle') {
      const remaining=1-smooth(t/.96);
      this.angles=[this.stopAngles[0]*remaining,this.stopAngles[1]*remaining];
    }

    for(const i of two) {
      const moving=seatPose(id,i,this.angles[i]);
      if(phase==='mount'||phase==='dismount') {
        const f=smooth(t/(phase==='mount'?.97:1.08));
        const amount=phase==='mount'?f:1-f;
        const out=this.exitYaw(i,moving.position);
        moving.yaw=phase==='mount'?mixedYaw(this.entryYaw[i],moving.yaw,amount):mixedYaw(out,moving.yaw,amount);
        moving.position=between(this.origins[i],moving.position,amount);
        moving.poseBlend=amount;
      }
      this.poses[i]=moving;
    }
    if(phase==='mount'&&t>=.97) this.switchTo(this.stopped?'dismount':'play');
    if(phase==='settle'&&t>=.96) {this.angles=[0,0];this.switchTo('dismount');}
    if(phase==='dismount'&&t>=1.08) {
      for(const i of two) {
        people[i].setPosition(this.origins[i]);
        people[i].facing=this.exitYaw(i,seatPose(id,i,0).position);
      }
      this.complete(player);
    }
  }

  private exitYaw(rider:Rider,seat:Place) {
    const exit=this.origins[rider];
    return Math.atan2(exit.x-seat.x,exit.z-seat.z);
  }

  private beginTurn(rider:Rider,people:readonly [PlayerMotion,PlayerMotion]) {
    this.turn=rider;
    this.approachPoint={...people[rider].position};
    this.switchTo('slideQueue');
  }

  private slide(player:PlayerMotion,people:readonly [PlayerMotion,PlayerMotion]) {
    const i=this.turn,t=this.elapsed,yaw=equipment.slide.yaw;
    const w=(x:number,y:number,z:number)=>worldPlace('slide',p3(x,y,z));
    const ankles=(y:number,z:number)=>[w(.235,y,z),w(-.235,y,z)] as const;
    let pose:RidePose;
    switch(this.phase) {
      case 'slideQueue': {
        const f=smooth(t/(i===0?.63:1.05));
        const feet=w(0,0,stairStart-.24);
        const walking=Math.atan2(feet.x-this.approachPoint.x,feet.z-this.approachPoint.z);
        pose={position:between(this.approachPoint,feet,f),yaw:mixedYaw(walking,yaw,smooth((f-.55)/.45)),cadence:2.5};
        if(f>=1) this.switchTo('climb');
        break;
      }
      case 'climb': {
        const f=Math.min(1,t/2.63),cycle=f*stepCount;
        const z=mix(stairStart-.24,stairEnd, f);
        const tread=(index:number,side:number)=>{
          const k=Math.max(0,Math.min(stepCount,index));
          return w(side*.23,slideTop*k/stepCount+.117,mix(stairStart-.18,stairEnd,k/stepCount));
        };
        const n=Math.floor(cycle),q=cycle-n,side=n%2===0?1:-1;
        const plant=tread(n,side),lift=between(tread(n-1,-side),tread(n+1,-side),smooth(q));
        lift.y+=Math.sin(q*Math.PI)*.17;
        pose={position:w(0,slideTop*f,z),yaw,feet:side>0?[plant,lift]:[lift,plant],
          grips:[w(.77,slideTop*f+.97,z+.34),w(-.77,slideTop*f+.97,z+.34)],poseBlend:.8};
        if(f>=1) this.switchTo('slideSeat');
        break;
      }
      case 'slideSeat': {
        const f=smooth(t/.63),z=mix(stairEnd,slideStart,f);
        pose={position:w(0,slideTop,z),yaw,seated:true,poseBlend:f,
          feet:ankles(slideTop+.13,z+.46),grips:[w(.64,slideTop+.37,z+.32),w(-.64,slideTop+.37,z+.32)]};
        if(f>=1) this.switchTo('sliding');
        break;
      }
      case 'sliding': {
        const f=Math.min(1,t/1.37),z=mix(slideStart,slideEnd,f),y=slideHeight(f);
        const next=Math.min(1,f+.102),ankle=Math.max(.15,slideHeight(next)+.20);
        pose={position:w(0,y+.025,z),yaw,seated:true,
          feet:ankles(ankle,z+.57),grips:[w(.62,y+.24,z+.20),w(-.62,y+.24,z+.20)]};
        if(f>=1) this.switchTo('slideExit');
        break;
      }
      default: {
        const f=smooth(t/1.12);
        const forward=w(0,0,3.93),exit=slideExit(i);
        const position=f<.52?between(w(0,.305,slideEnd),forward,f/.52):between(forward,exit,(f-.52)/.48);
        pose={position,yaw:mixedYaw(yaw,yaw+(i===0?-1:1)*1.15,smooth((f-.48)/.52)),
          seated:f<.68,poseBlend:Math.max(0,1-f*1.58),feet:ankles(.15,position.z-equipment.slide.z+.37)};
        if(f>=1) {
          people[i].setPosition(exit);people[i].facing=yaw;this.poses[i]=undefined;
          this.slides.push(i);
          if(i===0&&!this.stopped) this.beginTurn(1,people);
          else this.complete(player);
          return;
        }
      }
    }
    this.poses[i]=pose;
  }
}
const mixedYaw=(a:number,b:number,t:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
