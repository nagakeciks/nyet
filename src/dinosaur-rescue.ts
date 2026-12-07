import { DinosaurHerds } from './dinosaur-herds';
import { babies, dinosaurFamilies, families, familySpot } from './dinosaur-land';
import type { BabyId, BabySpec, DinosaurFamily } from './dinosaur-land';
import { distance, point } from './level';
import type { Point } from './level';
import { Navigation, walkLine } from './navigation';
import type { CollisionMap } from './physics';

type State='missing'|'discovering'|'following'|'waiting'|'catching-up'|'approaching-mother'|'reunion'|'reunited';
export type RescueEvent={kind:'found'|'reunited';baby:BabySpec}|{kind:'wrong-family';family:DinosaurFamily};
export type Footprint=Point & {radius:number};
export interface BabyActor {
  spec:BabySpec;
  position:Point;
  facing:number;
  speed:number;
  state:State;
  clock:number;
  stuck:number;
  bestGap:number;
  planIn:number;
  goal?:Point;
  reunionSpot?:Point;
  path:Point[];
}
const turn=(current:number,target:number,dt:number)=>current+
  Math.atan2(Math.sin(target-current),Math.cos(target-current))*Math.min(1,dt*8);
const speeds:Record<DinosaurFamily,number>={triceratops:5.0,brachiosaurus:4.65,stegosaurus:4.8,trex:5.35};
const following=(baby:BabyActor)=>baby.state!=='missing'&&baby.state!=='reunited';
const footprints=(p:Point,r:number,others:Footprint[])=>others.every(o=>distance(p,o)>=r+o.radius);

export class DinosaurRescue {
  readonly actors:BabyActor[]=babies.map(spec=>({
    spec,position:{...spec},facing:-.8+spec.slot*1.8,speed:0,state:'missing',clock:0,stuck:0,bestGap:Infinity,planIn:0,path:[]
  }));
  private readonly nav=new Map<DinosaurFamily,Navigation>();
  private readonly breadcrumbs:Point[]=[];
  private readonly parade:BabyActor[]=[];
  private wrong?:DinosaurFamily;
  private elapsed=0;
  private lastPlayer:Point;
  readonly herds:DinosaurHerds;

  constructor(private readonly map:CollisionMap,player:Point,discovered:readonly string[],reunited:readonly string[]) {
    this.lastPlayer={...player};
    this.herds=new DinosaurHerds(map);
    const placed:Footprint[]=[{...player,radius:1.05}];
    for(const id of new Set(discovered)) {
      const baby=this.actors.find(a=>a.spec.id===id);
      if(!baby||reunited.includes(id)) continue;
      const r=families[baby.spec.family].babyRadius;
      baby.position=this.safeNear(player,baby,placed);
      placed.push({...baby.position,radius:r});
      baby.state='waiting';this.parade.push(baby);
    }
    for(const baby of this.actors) if(reunited.includes(baby.spec.id)) {
      baby.position=familySpot(baby.spec.family,baby.spec.slot);
      const home=families[baby.spec.family].home;
      baby.facing=Math.atan2(home.x-baby.position.x,home.z-baby.position.z);
      baby.state='reunited';
    }
    this.herds.sync(this.actors);
  }

  get active() { return this.parade.filter(following); }
  get busy() { return this.actors.some(a=>a.state==='reunion'); }
  get discoveries():BabyId[] { return this.actors.filter(a=>a.state!=='missing').map(a=>a.spec.id); }
  transferPlayer(player:Point) {
    this.lastPlayer={...player};
    this.breadcrumbs.length=0;
    this.wrong=undefined;
    for(const baby of this.active) {
      if(baby.state==='approaching-mother') baby.state='waiting';
      baby.path=[];
      baby.goal=baby.reunionSpot=undefined;
      baby.planIn=baby.stuck=0;
      baby.bestGap=Infinity;
    }
  }
  get obstacles():Footprint[] {
    return [...this.actors.map(a=>({...a.position,radius:families[a.spec.family].babyRadius+.12})),...this.herds.movingFootprints];
  }

  private safeNear(center:Point,baby:BabyActor,others:Footprint[]) {
    const r=families[baby.spec.family].babyRadius;
    for(let radius=2;radius<=11;radius+=1.35) for(let i=0;i<12;i++) {
      const angle=(i+baby.spec.slot)*Math.PI/6;
      const p=point(center.x+Math.sin(angle)*radius,center.z+Math.cos(angle)*radius);
      if(this.map.valid(p,r)&&footprints(p,r,others)&&walkLine(center,p,q=>this.map.valid(q))) return p;
    }
    return {...baby.spec};
  }

  private reunionDestination(baby:BabyActor,others:Footprint[]) {
    const {family,slot}=baby.spec;
    const {home,babyRadius}=families[family];
    const assigned=familySpot(family,slot);
    const clear=(p:Point)=>this.map.valid(p,babyRadius)&&footprints(p,babyRadius,others);
    if(baby.reunionSpot&&clear(baby.reunionSpot)) return baby.reunionSpot;
    if(clear(assigned)) {
      baby.reunionSpot=assigned;
      return assigned;
    }

    const radius=distance(home,assigned);
    const heading=Math.atan2(assigned.x-home.x,assigned.z-home.z);
    const alternatives=[.4,-.4,.7,-.7,1,-1,1.5,-1.5,2.2,-2.2,Math.PI].map(offset=>
      point(home.x+Math.sin(heading+offset)*radius,home.z+Math.cos(heading+offset)*radius));
    baby.reunionSpot=alternatives.find(clear);
    return baby.reunionSpot;
  }

  private breadcrumb(distanceBack:number) {
    let last=this.lastPlayer;
    for(let i=this.breadcrumbs.length-1;i>=0;i--) {
      const p=this.breadcrumbs[i],gap=distance(p,last);
      if(gap>=distanceBack) {
        const t=distanceBack/gap;
        return point(last.x+(p.x-last.x)*t,last.z+(p.z-last.z)*t);
      }
      distanceBack-=gap;last=p;
    }
    return distance(last,this.lastPlayer)>1.4?last:undefined;
  }

  private route(baby:BabyActor,target:Point,r:number,time:number) {
    const valid=(p:Point)=>this.map.valid(p,r);
    if(!valid(target)) {
      const from=baby.position;
      const nearer=[.85,.65,.45,.25].map(t=>point(from.x+(target.x-from.x)*t,from.z+(target.z-from.z)*t));
      const alternative=nearer.find(valid);
      if(!alternative) return;
      target=alternative;
    }
    if(baby.goal&&distance(target,baby.goal)<.6&&baby.path.length) return;
    if(distance(baby.position,target)<.29) {baby.path=[];baby.goal=target;return;}
    if(walkLine(baby.position,target,valid)) {baby.goal=target;baby.path=[target];return;}
    if(time<baby.planIn) return;
    baby.planIn=time+.65+baby.spec.slot*.14;
    let nav=this.nav.get(baby.spec.family);
    if(!nav) {nav=new Navigation(valid);this.nav.set(baby.spec.family,nav);}
    const result=nav.path(baby.position,[target]);
    if(result) {baby.path=result.points;baby.goal=target;}
  }

  private move(baby:BabyActor,target:Point|undefined,dt:number,others:Footprint[]) {
    const r=families[baby.spec.family].babyRadius;
    if(target) this.route(baby,target,r,this.elapsed);
    else baby.path=[];
    while(baby.path.length>1&&distance(baby.path[0],baby.position)<.24) baby.path.shift();
    const waypoint=baby.path[0];
    const gap=waypoint?distance(waypoint,baby.position):0;
    const catchUp=!!target&&distance(baby.position,target)>7.5;
    const cruise=speeds[baby.spec.family]+(catchUp?2.25:0);
    const limit=baby.path.length>1?cruise:Math.min(cruise,Math.sqrt(15*Math.max(0,gap-.16)));
    baby.speed+=Math.max(-15*dt,Math.min(11*dt,limit-baby.speed));
    const stride=Math.min(gap,baby.speed*dt);
    if(target) {
      const remaining=distance(baby.position,target);
      const settled=baby.state!=='approaching-mother'&&remaining<.43;
      baby.stuck=settled||remaining<baby.bestGap-.17?0:baby.stuck+dt;
      if(!baby.stuck||remaining>baby.bestGap+1.4) baby.bestGap=remaining;
      if(baby.stuck>1.2&&baby.stuck-dt<=1.2&&waypoint) {
        const yaw=Math.atan2(waypoint.x-baby.position.x,waypoint.z-baby.position.z);
        const valid=(p:Point)=>this.map.valid(p,r)&&footprints(p,r,others);
        const next=[1.45,-1.45,1.8,-1.8,.95,-.95].map(a=>
          point(baby.position.x+Math.sin(yaw+a)*1.75,baby.position.z+Math.cos(yaw+a)*1.75))
          .filter(p=>walkLine(baby.position,p,q=>this.map.valid(q,r))&&valid(p))
          .sort((a,b)=>distance(a,target)-distance(b,target))[0];
        if(next) baby.path.unshift(next);
      }
      if(baby.stuck>6) {
        if(baby.state==='approaching-mother') {
          if(this.map.valid(target,r)&&footprints(target,r,others)) baby.position={...target};
        } else {
          const recovery=this.safeNear(target,baby,others);
          if(distance(recovery,baby.spec)>1||distance(target,baby.spec)<10) baby.position=recovery;
        }
        baby.path=[];baby.goal=undefined;baby.stuck=0;baby.bestGap=Infinity;baby.speed=0;
        return 'waiting';
      }
    }
    if(waypoint&&stride>.002) {
      const yaw=Math.atan2(waypoint.x-baby.position.x,waypoint.z-baby.position.z);
      // Side steps keep the parade moving through crossing paths. An existing overlap may only shrink.
      for(const arc of [0,.48,-.48,.94,-.94,1.32,-1.32]) {
        const a=yaw+arc;
        const next=point(baby.position.x+Math.sin(a)*stride,baby.position.z+Math.cos(a)*stride);
        if(!walkLine(baby.position,next,p=>this.map.valid(p,r))||others.some(o=>
          distance(next,o)<r+o.radius&&distance(next,o)<=distance(baby.position,o)+.005)) continue;
        baby.position=next;baby.facing=turn(baby.facing,a,dt);
        return catchUp?'catching-up':'following';
      }
    }
    baby.speed=0;
    return 'waiting';
  }

  step(dt:number,player:Point,bike:readonly Footprint[]=[]):RescueEvent[] {
    this.elapsed+=dt;
    if(!this.breadcrumbs.length) this.breadcrumbs.push(this.lastPlayer);
    if(distance(player,this.breadcrumbs[this.breadcrumbs.length-1])>.65) {
      this.breadcrumbs.push({...player});
      if(this.breadcrumbs.length>95) this.breadcrumbs.shift();
    }
    this.lastPlayer={...player};
    const events:RescueEvent[]=[];
    for(const baby of this.actors) {
      const {spec}=baby;
      baby.clock+=dt;
      if(baby.state==='missing'&&distance(player,baby.position)<2.55&&walkLine(player,baby.position,p=>this.map.valid(p))) {
        baby.state='discovering';baby.clock=0;this.parade.push(baby);events.push({kind:'found',baby:spec});
      }
      if(baby.state==='discovering') {
        baby.facing=turn(baby.facing,Math.atan2(player.x-baby.position.x,player.z-baby.position.z),dt);
        if(baby.clock>.6) baby.state='waiting';
      }
    }
    const nearby=dinosaurFamilies.find(f=>distance(player,families[f].home)<4.8);
    const active=this.active;
    if(nearby&&nearby!==this.wrong&&active.length&&active.every(a=>a.spec.family!==nearby)) events.push({kind:'wrong-family',family:nearby});
    this.wrong=nearby;
    let trailing=1.25;
    for(const baby of active) {
      const {spec}=baby;
      const mother=families[spec.family];
      trailing+=mother.babyRadius+.12;
      const target=this.breadcrumb(trailing+(nearby&&nearby!==spec.family?2.25:0));
      trailing+=mother.babyRadius+.32;
      if(baby.state==='discovering') continue;
      if(baby.state==='reunion') {
        if(baby.clock>=1.4) {
          baby.state='reunited';baby.clock=0;
          events.push({kind:'reunited',baby:spec});
        }
        continue;
      }
      const others:Footprint[]=[{...player,radius:.62},
        ...this.actors.filter(o=>o!==baby).map(o=>({...o.position,radius:families[o.spec.family].babyRadius*.96})),...this.herds.movingFootprints];
      others.push(...bike);
      if(baby.state==='approaching-mother'||nearby===spec.family) {
        if(baby.state!=='approaching-mother') {
          baby.stuck=0;baby.bestGap=Infinity;
        }
        baby.state='approaching-mother';
        const homeGap=distance(baby.position,mother.home);
        if(homeGap<=mother.motherRadius+mother.babyRadius+1.05&&footprints(baby.position,mother.babyRadius,others)) {
          baby.speed=0;baby.state='reunion';baby.clock=0;
          baby.facing=Math.atan2(mother.home.x-baby.position.x,mother.home.z-baby.position.z);
        } else this.move(baby,this.reunionDestination(baby,others),dt,others);
      } else baby.state=this.move(baby,target,dt,others);
    }
    for(let i=this.parade.length-1;i>=0;i--) if(this.parade[i].state==='reunited') this.parade.splice(i,1);
    if(events.some(event=>event.kind==='reunited')&&this.herds.sync(this.actors)) this.nav.clear();
    this.herds.step(dt,this.actors,player,bike);
    return events;
  }
}
