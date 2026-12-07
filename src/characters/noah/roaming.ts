import { dinosaurBikeStart, dinosaurStops } from '../../dinosaur-land';
import type { Footprint } from '../../dinosaur-rescue';
import { adventures } from '../../adventures';
import type { AdventureWorldId } from '../../adventures';
import { islandBikeStart, islandStops } from '../../island';
import { distance } from '../../level';
import type { Point,ZoneId } from '../../level';
import type { CollisionMap } from '../../physics';
import { rng } from '../../scenery-data';
import { cyclingGeometry } from './RuntimeCycling.mjs';
import { advanceBike,ahead,bikeFootprints,BikeSearch,rearAxleOffset,riderScale,validBike } from './bike-path';
import type { BikeLeg,BikePose } from './bike-path';

type Waypoint=Point & {id:string;zone:ZoneId};
const waypoints=(points:[ZoneId,number,number][]):Waypoint[]=>points.map(([zone,x,z],i)=>({id:zone+'-'+i,zone,x,z}));
const destinations:Record<AdventureWorldId,Waypoint[]>={
  jungle:waypoints([['home',-61,46],['forest',-14,38],['forest',29,44],['mushroom',26,18],['mushroom',-15,19],
    ['garden',-68,-15],['garden',-44,-43],['village',29,-31],['village',60,-38]]),
  beach:waypoints([['arrival',-56,13],['cove',-48,-25],['cove',-24,-22],['coconut',-15,6],['coconut',5,11],
    ['crab',28,-17],['crab',45,-20],['sandcastle',62,-7],['sandcastle',69,0]]),
  island:waypoints(islandStops),dinosaur:waypoints(dinosaurStops)
};
const start:Record<AdventureWorldId,BikePose>={
  jungle:{x:-75.58,z:40.72,heading:1.52},
  beach:{x:-65.1,z:19.05,heading:1.85},
  island:islandBikeStart,dinosaur:dinosaurBikeStart
};
const cruise=cyclingGeometry.frontRadius*Math.PI*2/.8*riderScale;
const brake=3.7;
const stopped={speed:0,steer:0};
type State='planning'|'riding'|'approaching'|'yielding'|'resting';

export class Roaming {
  pose:BikePose;
  speed=0;
  state:State='planning';
  readonly ready:boolean;
  private readonly random:()=>number;
  private readonly options:Waypoint[];
  private readonly goal:Point;
  private readonly visits:Waypoint[]=[];
  private readonly failed=new Set<string>();
  private target?:Waypoint;
  private search?:BikeSearch;
  private path:BikeLeg[]=[];
  private leg=0;
  private legLeft=0;
  private remaining=0;
  private pause=0;
  private blocked=0;
  private detour=false;
  private steer=0;
  private exhausted=false;
  private waitForPlayer?:Point;
  private waitForWildlife=false;

  constructor(world:AdventureWorldId,private readonly map:CollisionMap,seed=Math.floor(Math.random()*0x100000000)) {
    this.pose={...start[world]};
    this.goal=adventures[world].destination;
    this.options=destinations[world];
    this.random=rng(seed);
    this.ready=this.safe(this.pose);
  }

  get rootPosition() { return ahead(this.pose,rearAxleOffset); }
  get targetZone() { return this.target?.zone??null; }
  get visitedZones() { return [...new Set(this.visits.map(p=>p.zone))]; }

  private safe=(p:BikePose)=>distance(p,this.goal)>9&&validBike(this.map,p);

  mount(position:Point,facing:number,player:Point,animals:readonly Footprint[]) {
    for(const offset of [0,.65,-.65,1.35,-1.35,Math.PI]) {
      const heading=facing+offset;
      const pose={...ahead({...position,heading},-rearAxleOffset),heading};
      if(!this.safe(pose)||bikeFootprints(pose).some(p=>distance(p,player)<p.radius+.8||
        animals.some(animal=>distance(p,animal)<p.radius+animal.radius))) continue;
      this.pose=pose;
      this.speed=this.steer=this.pause=0;
      this.path=[];this.target=this.search=undefined;
      this.failed.clear();this.exhausted=this.detour=false;
      this.state='planning';
      return true;
    }
    return false;
  }

  private plan(player:Point,animals:readonly Footprint[]) {
    const last=this.visits[this.visits.length-1];
    const recent=this.visits.slice(-4);
    const choices=this.options.filter(p=>!this.failed.has(p.id)&&distance(this.pose,p)>7&&p.id!==last?.id);
    if(!choices.length) {
      this.exhausted=true;
      this.waitForPlayer=this.detour?{...player}:undefined;
      this.waitForWildlife=this.detour&&animals.some(a=>distance(this.rootPosition,a)<a.radius+2.9);
      this.state='resting';
      return;
    }
    const score=(p:Waypoint)=> {
      const gap=distance(this.pose,p);
      const nearby=this.visits.length===0&&!this.detour;
      return (nearby?gap:Math.abs(gap-42))+(recent.some(a=>a.zone===p.zone)?27:0)+
        (last?.zone===p.zone?30:0)+(this.visits.some(a=>a.zone===p.zone)?11:0)+this.random()*10;
    };
    this.target=choices.map(p=>({p,cost:score(p)})).sort((a,b)=>a.cost-b.cost)[0].p;
    const avoid=this.detour?{...player}:undefined;
    const clearance=this.detour?animals.filter(a=>distance(this.rootPosition,a)<a.radius+8):[];
    const avoidsWildlife=(p:BikePose)=>clearance.every(a=>
      distance(ahead(p,rearAxleOffset),a)>=Math.min(a.radius+1.35,distance(this.rootPosition,a)-.02));
    this.search=new BikeSearch(this.pose,this.steer,this.target,
      p=>distance(p,this.goal)>9.2&&validBike(this.map,p,1.03)&&(!avoid||distance(ahead(p,rearAxleOffset),avoid)>2.25)&&avoidsWildlife(p),
      p=>this.map.valid(p,2.2));
    this.state='planning';
  }

  private abandon() {
    if(this.target) this.failed.add(this.target.id);
    this.search=undefined;this.target=undefined;this.path=[];this.speed=0;this.pause=.3;
    this.state='planning';
  }

  step(dt:number,player:Point,animals:readonly Footprint[]=[]) {
    if(!this.ready||dt<=0) return stopped;
    if(this.exhausted) {
      const wildlifeClear=this.waitForWildlife&&animals.every(a=>distance(this.rootPosition,a)>a.radius+2.9);
      if(!wildlifeClear&&(!this.waitForPlayer||distance(player,this.waitForPlayer)<3.2)) return stopped;
      this.exhausted=false;
      this.failed.clear();
    }
    if(this.pause>0) {this.pause-=dt;return stopped;}
    if(!this.path.length) {
      // Bound each slice, so route searches can span several game frames.
      if(!this.search) this.plan(player,animals);
      const result=this.search?.advance();
      if(result===null) this.abandon();
      if(result?.length) {
        this.path=result;this.search=undefined;this.leg=0;this.legLeft=result[0].length;
        this.remaining=result.reduce((sum,leg)=>sum+leg.length,0);
        this.blocked=0;this.detour=false;
      }
      return stopped;
    }
    const segment=this.path[this.leg];
    const gap=distance(this.rootPosition,player);
    const cruiseForBend=cruise*(1-.27*Math.abs(segment.steer)/cyclingGeometry.maxSteer);
    const bike=this.rootPosition;
    const animalGap=animals.reduce((closest,a)=>Math.min(closest,distance(bike,a)-a.radius),Infinity);
    const targetSpeed=Math.min(Math.max(0,(animalGap-1.7)*1.7),cruiseForBend,Math.sqrt(2*brake*this.remaining),Math.max(0,(gap-2.3)*1.1));
    const blocked=targetSpeed<.09&&(gap<2.5||animalGap<1.8)&&this.remaining>.3;
    if(blocked) this.blocked+=dt;
    else this.blocked=0;
    if(this.blocked>3.4&&gap>1.6) {this.detour=true;this.abandon();return stopped;}
    const old=this.speed;
    this.speed+=Math.max(-brake*dt,Math.min(1.8*dt,targetSpeed-this.speed));
    const travel=Math.min(this.legLeft,Math.max(.025,this.speed+old)*.5*dt);
    if((blocked||animalGap<1.72)&&this.speed===0) {this.state='yielding';return stopped;}
    const next=advanceBike(this.pose,travel,segment.steer);
    if(!this.safe(next)) {this.abandon();return stopped;}
    if(distance(ahead(next,rearAxleOffset),player)<1.88||animals.some(a=>
      [next,ahead(next,rearAxleOffset),ahead(next,cyclingGeometry.wheelbase*riderScale)]
        .some(p=>distance(p,a)<a.radius+.94&&distance(p,a)<=distance(bike,a)+.15))) {
      this.speed=0;this.state='yielding';return stopped;
    }
    this.pose=next;
    this.remaining-=travel;
    this.legLeft-=travel;
    this.steer=segment.steer;
    this.state=gap<4.3?'yielding':this.remaining<3?'approaching':'riding';
    if(this.legLeft<=1e-7) {
      this.leg++;
      if(this.leg<this.path.length) this.legLeft=this.path[this.leg].length;
      else {
        if(this.target) {
          this.visits.push(this.target);
          if(this.visits.length>50) this.visits.shift();
        }
        this.failed.clear();this.path=[];this.target=undefined;this.speed=0;
        this.pause=.55+this.random()*.55;this.state='resting';
      }
    }
    return {speed:travel/(riderScale*dt*Math.cos(this.steer)),steer:this.steer};
  }
}
