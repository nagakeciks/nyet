import { dinosaurFamilies, dinosaurStops, families, makeDinosaurCollision, setDinosaurHome } from './dinosaur-land';
import type { DinosaurFamily } from './dinosaur-land';
import type { BabyActor, Footprint } from './dinosaur-rescue';
import { distance, point } from './level';
import type { Point, ZoneId } from './level';
import { Navigation, walkLine } from './navigation';
import type { CollisionMap } from './physics';
import { rng } from './scenery-data';

interface Roamer {
  position:Point;
  facing:number;
  speed:number;
  path:Point[];
  stuck:number;
}
interface Juvenile extends Roamer { target?:Point; planIn:number; catching:boolean }
interface Herd extends Roamer {
  family:DinosaurFamily;
  active:boolean;
  waiting:boolean;
  glance:boolean;
  rest:number;
  target?:Stop;
  history:Stop[];
  trail:Point[];
  bestGap:number;
  waypoint?:Point;
  followers:readonly [Juvenile,Juvenile];
  random:()=>number;
  visits:ZoneId[];
  waits:number;
  recoveries:number;
  catches:number;
}
type Stop=Point & {zone:ZoneId};
const stops:Stop[]=dinosaurStops.map(([zone,x,z])=>({zone,x,z}));
const strideAngles=[0,.39,-.39,.76,-.76,1.12,-1.12,1.52,-1.52];
const motor=(p:Point,facing=0):Roamer=>({position:{...p},facing,speed:0,path:[],stuck:0});
const follower=():Juvenile=>({...motor(point(0,0)),planIn:0,catching:false});
const towards=(a:Point,b:Point)=>Math.atan2(b.x-a.x,b.z-a.z);
const twist=(a:number,b:number,t:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*Math.min(1,t);
const clear=(p:Point,r:number,others:readonly Footprint[])=>others.every(o=>distance(o,p)>=o.radius+r);

export class DinosaurHerds {
  private readonly terrain=makeDinosaurCollision(false);
  private readonly navigation=new Map<number,Navigation>();
  readonly mothers=dinosaurFamilies.map((family,i):Herd=>{
    const {home,facing}=families[family];
    return {...motor(home,facing),family,active:false,waiting:false,glance:false,
      rest:3.5+i*1.6,history:[],trail:[],bestGap:Infinity,followers:[follower(),follower()],
      random:rng(5813+i*244),visits:[],waits:0,recoveries:0,catches:0};
  });

  constructor(private readonly map:CollisionMap) {}

  sync(actors:readonly BabyActor[]) {
    let changed=false;
    for(const herd of this.mothers) {
      const children=actors.filter(a=>a.spec.family===herd.family&&a.state==='reunited');
      const active=children.length===2;
      setDinosaurHome(this.map,herd.family,!active);
      if(!active||herd.active) continue;
      changed=herd.active=true;
      for(const [i,child] of children.entries()) Object.assign(herd.followers[i],motor(child.position,child.facing));
    }
    return changed;
  }

  get movingFootprints():Footprint[] {
    return this.mothers.filter(m=>m.active).map(m=>({...m.position,radius:families[m.family].motherRadius}));
  }

  private route(from:Point,to:Point,r:number) {
    const valid=(p:Point)=>this.terrain.valid(p,r);
    if(walkLine(from,to,valid)) return [to];
    let nav=this.navigation.get(r);
    if(!nav) {nav=new Navigation(valid);this.navigation.set(r,nav);}
    return nav.path(from,[to])?.points;
  }

  private plan(herd:Herd,r:number,others:Footprint[]) {
    const recent=herd.history.slice(-5);
    const options=stops.filter(stop=>!recent.includes(stop)&&stop.zone!==recent.at(-1)?.zone&&
      distance(stop,herd.position)>15&&clear(stop,r+.65,others)&&
      !this.mothers.some(other=>other!==herd&&other.target===stop));
    while(options.length) {
      const [target]=options.splice(Math.floor(herd.random()*options.length),1);
      const path=this.route(herd.position,target,r);
      if(!path) continue;
      herd.target=target;herd.path=path;herd.waypoint=undefined;
      return;
    }
    herd.rest=2.4+herd.random()*2;
  }

  private stride(actor:Roamer,dt:number,limit:number,r:number,others:Footprint[]) {
    while(actor.path.length>1&&distance(actor.position,actor.path[0])<.30) actor.path.shift();
    const to=actor.path[0];
    const gap=to?distance(actor.position,to):0;
    const rate=Math.min(limit,actor.path.length>1?limit:Math.sqrt(12*Math.max(0,gap-.10)));
    const speed=actor.speed+Math.max(-8*dt,Math.min(6*dt,rate-actor.speed));
    actor.speed=0;
    if(!to||rate===0) return false;
    const angle=towards(actor.position,to);
    const length=Math.min(gap,speed*dt);
    for(const arc of strideAngles) {
      const heading=angle+arc;
      const next=point(actor.position.x+Math.sin(heading)*length,actor.position.z+Math.cos(heading)*length);
      if(!this.terrain.valid(next,r)||others.some(o=>distance(next,o)<r+o.radius&&
        distance(next,o)<=distance(actor.position,o)+.001)) continue;
      actor.position=next;actor.speed=speed;
      actor.facing=twist(actor.facing,heading,dt*5.4);
      return true;
    }
    return false;
  }

  private breadcrumb(herd:Herd,back:number) {
    let current=herd.position;
    for(let i=herd.trail.length-1;i>=0;i--) {
      const past=herd.trail[i],section=distance(current,past);
      if(section>=back) return point(current.x+(past.x-current.x)*back/section,current.z+(past.z-current.z)*back/section);
      back-=section;current=past;
    }
    return undefined;
  }

  private follow(herd:Herd,child:BabyActor,dt:number,others:Footprint[],player:Point) {
    const slot=child.spec.slot,next=herd.followers[slot],r=families[herd.family].babyRadius;
    const gap=distance(herd.position,next.position);
    const anchor=this.breadcrumb(herd,3.4+slot*2.1+(herd.family==='brachiosaurus'?.45:0));
    next.planIn-=dt;
    if(anchor&&next.planIn<=0&&(!next.target||distance(anchor,next.target)>.68||next.stuck>1.2)) {
      next.planIn=.57+slot*.15;
      const side=towards(anchor,herd.position)+Math.PI/2;
      const candidates=[anchor,...[1.5,-1.5,2.6,-2.6].map(offset=>
        point(anchor.x+Math.sin(side)*offset,anchor.z+Math.cos(side)*offset))];
      for(const to of candidates) {
        if(!clear(to,r+.13,others)||!this.terrain.valid(to,r)) continue;
        const route=this.route(next.position,to,r);
        if(!route) continue;
        next.path=route;next.target=to;
        break;
      }
    }
    const catching=gap>(next.catching?7.1:8.1);
    if(catching&&!next.catching) herd.catches++;
    next.catching=catching;
    const moved=this.stride(next,dt,catching?4.8:3.22,r,others);
    next.stuck=gap<7.7||moved?0:next.stuck+dt;
    if(next.stuck>7) {
      next.path=[];
      next.target=undefined;
      next.planIn=.2+slot*.3;
      next.stuck=0;
      if(anchor&&gap>10&&distance(player,next.position)>18&&distance(player,anchor)>18&&
        this.terrain.valid(anchor,r)&&clear(anchor,r+.22,others)) {
        next.position=anchor;
        herd.recoveries++;
      }
    }
    child.speed=next.speed;child.facing=next.facing;child.position=next.position;
  }

  step(dt:number,actors:readonly BabyActor[],player:Point,bike:readonly Footprint[]=[]) {
    if(!this.mothers.some(mother=>mother.active)) return;
    const playerBody={...player,radius:.78};
    for(const herd of this.mothers) {
      if(!herd.active) continue;
      const {motherRadius,babyRadius}=families[herd.family];
      const children=actors.filter(a=>a.spec.family===herd.family&&a.state==='reunited');
      const outsiders:Footprint[]=[playerBody,...this.mothers.filter(m=>m!==herd)
        .map(m=>({...m.position,radius:families[m.family].motherRadius+.16})),
        ...actors.filter(a=>!children.includes(a)).map(a=>({...a.position,radius:families[a.spec.family].babyRadius+.07}))];
      outsiders.push(...bike);
      const young=children.map(c=>({...c.position,radius:babyRadius+.16}));
      const gap=Math.max(...children.map(c=>distance(c.position,herd.position)));
      const waiting=gap>(herd.waiting?7.1:9.35);
      if(waiting&&!herd.waiting) herd.waits++;
      herd.waiting=waiting;
      herd.speed=waiting?0:herd.speed;
      herd.rest=Math.max(0,herd.rest-dt);
      herd.glance=herd.rest>1.2&&herd.rest<2.6;
      if(!waiting&&!herd.rest&&!herd.target) this.plan(herd,motherRadius+.30,outsiders);
      if(herd.target&&!waiting) {
        this.stride(herd,dt,gap>7.5?1.42:2.68,motherRadius,[...outsiders,...young]);
        const last=herd.trail.at(-1);
        if(!last||distance(last,herd.position)>.36) {
          herd.trail.push({...herd.position});
          if(herd.trail.length>64) herd.trail.shift();
        }
        const waypoint=herd.path[0]??herd.target;
        const remaining=distance(herd.position,waypoint);
        if(herd.waypoint!==waypoint||remaining<herd.bestGap-.13) {
          herd.waypoint=waypoint;herd.bestGap=remaining;herd.stuck=0;
        } else herd.stuck+=dt;
        const arrived=distance(herd.position,herd.target)<.39;
        if(arrived||herd.stuck>2.15) {
          const stop=herd.target;
          herd.target=undefined;herd.path=[];herd.stuck=0;herd.speed=0;
          herd.rest=arrived?2.4+herd.random()*3.8:.8+herd.random()*1.8;
          herd.history.push(stop);
          if(herd.history.length>6) herd.history.shift();
          if(arrived&&herd.visits.at(-1)!==stop.zone) {
            herd.visits.push(stop.zone);if(herd.visits.length>40) herd.visits.shift();
          }
        }
      }
      for(const child of children) {
        const sibling=children.find(peer=>peer!==child)!;
        this.follow(herd,child,dt,[...outsiders,{...herd.position,radius:motherRadius},
          {...sibling.position,radius:babyRadius+.10}],player);
      }
    }
  }
}
