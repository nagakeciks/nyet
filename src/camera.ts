import type { Point } from './level';

export type CameraMode='smart'|'fixed';
const deadZone=Math.PI/9;
const turnDelay=.5;
const turnRate=Math.PI*.31;
const smoothing=.58;
export const angleDelta=(from:number,to:number)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));

export function settleBoom(previous:number,clearance:number,dt:number,snap=false) {
  if(snap||clearance<previous) return clearance;
  return previous+(clearance-previous)*(1-Math.exp(-dt*3.5));
}

export class FollowHeading {
  yaw=0;
  mode:CameraMode='smart';
  private candidate?:number;
  private sustained=0;
  private recentering=false;

  reset() {
    this.yaw=0;
    this.candidate=undefined;
    this.sustained=0;
    this.recentering=false;
  }

  recenter() { this.recentering=true; }

  interrupt(yaw=this.yaw) {
    this.yaw=angleDelta(0,yaw);
    this.recentering=false;
    this.candidate=undefined;
    this.sustained=0;
  }

  update(facing:number,travelling:boolean,dt:number) {
    const desired=facing-Math.PI;
    const error=angleDelta(this.yaw,desired);
    if(this.recentering) {
      this.turn(error,dt);
      if(Math.abs(error)<.005) this.recentering=false;
      return;
    }
    if(this.mode==='fixed'||!travelling) {
      this.candidate=undefined;
      this.sustained=0;
      return;
    }
    if(this.candidate===undefined||Math.abs(angleDelta(this.candidate,desired))>deadZone) {
      this.candidate=Math.abs(error)>deadZone?desired:undefined;
      this.sustained=0;
    }
    if(this.candidate===undefined) return;
    this.sustained+=dt;
    if(this.sustained>=turnDelay) this.turn(error,dt);
  }

  private turn(error:number,dt:number) {
    const step=error*(1-Math.exp(-dt/smoothing));
    this.yaw+=Math.max(-turnRate*dt,Math.min(turnRate*dt,step));
    this.yaw=angleDelta(0,this.yaw);
  }
}

export class MovementReference {
  private yaw?:number;

  reset() { this.yaw=undefined; }

  world(move:Point,cameraYaw:number):Point {
    if(Math.hypot(move.x,move.z)<.005) {
      this.reset();
      return move;
    }
    this.yaw??=cameraYaw;
    const cos=Math.cos(this.yaw),sin=Math.sin(this.yaw);
    return {x:move.x*cos+move.z*sin,z:move.z*cos-move.x*sin};
  }
}
