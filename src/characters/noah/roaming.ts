import { angleDelta } from '../../camera';
import { distance, point } from '../../level';
import type { Point } from '../../level';
import type { WorldId } from '../../adventures';
import type { CollisionMap } from '../../physics';
import { cyclingGeometry } from './RuntimeCycling.mjs';

const turn=Math.PI*2;
const scale=1.8;
const rearAxleOffset=.352*scale;
const footprintRadius=.91;
const stations=[-.25,.38,1.12];
const frontSpeed=cyclingGeometry.frontRadius*turn/.8;
const cruiseSpeed=frontSpeed*scale;
const noTravel={speed:0,steer:0};
export const riderScale=scale;
export const routes:Record<WorldId,{x:number;z:number;rx:number;rz:number;start:number;direction:1|-1}>={
  jungle:{x:-76,z:45,rx:6.2,rz:4.3,start:4.78,direction:1},
  beach:{x:-66,z:13,rx:4.3,rz:6.2,start:1.36,direction:-1}
};

type Route=typeof routes[WorldId];
export type RoutePose=Point & {heading:number};

export function routePose(route:Route,phase:number):RoutePose {
  const sin=Math.sin(phase),cos=Math.cos(phase);
  return {x:route.x+route.rx*cos,z:route.z+route.rz*sin,heading:Math.atan2(-route.rx*sin*route.direction,route.rz*cos*route.direction)};
}

function ahead(p:RoutePose,units:number) {
  return point(p.x+Math.sin(p.heading)*units,p.z+Math.cos(p.heading)*units);
}

export function validBike(map:CollisionMap,p:RoutePose) {
  const floor=map.height(p);
  return stations.every(station=>{
    const position=ahead(p,station);
    return map.valid(position,footprintRadius)&&Math.abs(map.height(position)-floor)<.24;
  });
}

function rate(route:Route,phase:number) {
  return Math.hypot(route.rx*Math.sin(phase),route.rz*Math.cos(phase));
}

export class Roaming {
  pose:RoutePose;
  speed=0;
  state:'resuming'|'cycling'|'slowing'|'yielding'|'stopped'='resuming';
  readonly ready:boolean;
  private readonly route:Route;
  private phase:number;
  private delay=0;

  constructor(world:WorldId,private readonly map:CollisionMap) {
    this.route=routes[world];
    this.phase=this.route.start;
    this.pose=routePose(this.route,this.phase);
    this.ready=Array.from({length:240},(_,i)=>routePose(this.route,i/240*turn)).every(p=>validBike(map,p));
  }

  get rootPosition() { return ahead(this.pose,rearAxleOffset); }

  step(dt:number,player:Point) {
    if(!this.ready||dt<=0) return noTravel;
    const gap=distance(this.rootPosition,player);
    if(gap<2.45) this.delay=.45;
    else this.delay=Math.max(0,this.delay-dt);
    const rateHere=rate(this.route,this.phase);
    const curvature=this.route.rx*this.route.rz/rateHere**3;
    const bendSpeed=cruiseSpeed/(1+Math.max(0,curvature-.22)*1.8);
    const requested=this.delay>0?0:Math.min(bendSpeed,Math.max(0,(gap-2.28)*1.25));
    const old=this.speed;
    this.speed+=Math.max(-3.7*dt,Math.min(1.8*dt,requested-this.speed));
    const travel=(this.speed+old)*.5*dt;
    if(travel<1e-6) {this.state='stopped';return noTravel;}
    const delta=this.route.direction*travel/rate(this.route,this.phase+this.route.direction*travel/(2*rateHere));
    const next=routePose(this.route,this.phase+delta);
    const steer=Math.atan2(angleDelta(this.pose.heading,next.heading)*cyclingGeometry.wheelbase*scale,travel);
    if(!validBike(this.map,next)||Math.abs(steer)>cyclingGeometry.maxSteer||distance(ahead(next,rearAxleOffset),player)<1.95) {
      this.speed=0;this.state='stopped';return noTravel;
    }
    this.phase=(this.phase+delta+turn)%turn;
    this.pose=next;
    this.state=requested<bendSpeed-.02?'yielding':this.speed<requested-.02?'resuming':bendSpeed<cruiseSpeed-.11?'slowing':'cycling';
    return {speed:travel/(Math.cos(steer)*scale*dt),steer};
  }
}
