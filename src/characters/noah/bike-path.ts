import { distance } from '../../level';
import type { Point } from '../../level';
import type { CollisionMap } from '../../physics';
import { cyclingGeometry } from './RuntimeCycling.mjs';

export const riderScale=1.8;
export const wheelbase=cyclingGeometry.wheelbase*riderScale;
export const rearAxleOffset=.352*riderScale;
export type BikePose=Point & {heading:number};
export type BikeLeg={steer:number;length:number};

export function advanceBike(p:BikePose,length:number,steer:number):BikePose {
  const bend=Math.tan(steer)/wheelbase;
  const heading=p.heading+length*bend;
  if(Math.abs(bend)<1e-7) return {x:p.x+Math.sin(p.heading)*length,z:p.z+Math.cos(p.heading)*length,heading};
  return {x:p.x+(Math.cos(p.heading)-Math.cos(heading))/bend,
    z:p.z+(Math.sin(heading)-Math.sin(p.heading))/bend,heading};
}

export function ahead(p:BikePose,units:number):Point {
  return {x:p.x+Math.sin(p.heading)*units,z:p.z+Math.cos(p.heading)*units};
}

export const bikeFootprints=(pose:BikePose)=>[-.25,.38,1.12].map(offset=>({...ahead(pose,offset),radius:.91}));

export function validBike(map:CollisionMap,p:BikePose,radius=.91) {
  const floor=map.height(p);
  const alongX=Math.sin(p.heading),alongZ=Math.cos(p.heading);
  for(const offset of [-.25,.38,1.12]) {
    const sample={x:p.x+alongX*offset,z:p.z+alongZ*offset};
    if(!map.valid(sample,radius)||Math.abs(map.height(sample)-floor)>=.24) return false;
  }
  return true;
}

type Node={pose:BikePose;cost:number;score:number;from?:Node;steer:number};
class Frontier {
  private readonly nodes:Node[]=[];
  push(node:Node) {
    let i=this.nodes.length;
    this.nodes.push(node);
    while(i>0) {
      const parent=(i-1)>>1;
      if(this.nodes[parent].score<=node.score) break;
      this.nodes[i]=this.nodes[parent];i=parent;
    }
    this.nodes[i]=node;
  }
  pop() {
    const first=this.nodes[0],last=this.nodes.pop();
    if(!first||!last||!this.nodes.length) return first;
    let i=0;
    while(2*i+1<this.nodes.length) {
      const left=2*i+1,right=left+1;
      const child=right<this.nodes.length&&this.nodes[right].score<this.nodes[left].score?right:left;
      if(this.nodes[child].score>=last.score) break;
      this.nodes[i]=this.nodes[child];i=child;
    }
    this.nodes[i]=last;
    return first;
  }
}

const step=2.6;
const steering=[0,-.17,.17,-.365,.365];
const TAU=Math.PI*2;

function ramps(from:number,to:number):BikeLeg[] {
  if(Math.abs(from-to)<.01) return [{steer:to,length:step}];
  const lead=Array.from({length:6},(_,i)=>({steer:from+(to-from)*(i+.5)/6,length:.13}));
  lead.push({steer:to,length:step-.78});
  return lead;
}

export class BikeSearch {
  private readonly open=new Frontier();
  private readonly best=new Map<number,number>();
  private expanded=0;
  constructor(start:BikePose,headingSteer:number,private readonly goal:Point,private readonly safe:(p:BikePose)=>boolean,private readonly canRest:(p:BikePose)=>boolean) {
    this.open.push({pose:start,cost:0,score:1.5*distance(start,goal),steer:headingSteer});
    this.best.set(this.key(start),0);
  }

  private key(p:BikePose) {
    const h=(Math.round(p.heading/TAU*24)%24+24)%24;
    return (Math.round(p.x/1.25)*180+Math.round(p.z/1.25))*24+h;
  }

  private trace(start:BikePose,previous:number,steer:number) {
    let p=start;
    for(const segment of ramps(previous,steer)) {
      const count=Math.ceil(segment.length/.26);
      for(let i=0;i<count;i++) {
        p=advanceBike(p,segment.length/count,segment.steer);
        if(!this.safe(p)) return;
      }
    }
    return p;
  }

  // Return undefined while the finite search still has work.
  advance(budget=96):BikeLeg[]|null|undefined {
    for(let i=0;i<budget;i++) {
      const here=this.open.pop();
      if(!here||this.expanded>=12500) return null;
      if(here.cost>(this.best.get(this.key(here.pose))??Infinity)) continue;
      this.expanded++;
      if(here.from&&distance(here.pose,this.goal)<3.15&&this.canRest(here.pose)&&steering.some(a=>this.trace(here.pose,here.steer,a))) {
        const result:BikeLeg[][]=[];
        for(let node:Node|undefined=here;node?.from;node=node.from) result.push(ramps(node.from.steer,node.steer));
        return result.reverse().flat();
      }
      for(const steer of steering) {
        const pose=this.trace(here.pose,here.steer,steer);
        if(!pose) continue;
        const key=this.key(pose);
        const cost=here.cost+step*(1+Math.abs(steer)*.24)+Math.abs(here.steer-steer)*.25;
        if(cost>=(this.best.get(key)??Infinity)) continue;
        this.best.set(key,cost);
        this.open.push({pose,cost,score:cost+1.5*distance(pose,this.goal),from:here,steer});
      }
    }
    return undefined;
  }
}
