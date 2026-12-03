import { distance, point } from './level';
import type { Point } from './level';
import { Navigation, walkLine } from './navigation';

export class Destination {
  private nav?:Navigation;
  private roomy?:Navigation;
  private stops:Point[]=[];
  private next=0;
  private previous?:Point;
  private stuck=0;
  private replans=0;
  target?:Point;

  constructor(private readonly valid:(p:Point)=>boolean) {}

  private find(from:Point,to:Point) {
    if(walkLine(from,to,this.valid)) return [to];
    this.nav??=new Navigation(this.valid);
    this.roomy??=new Navigation(p=>this.valid(p)&&[[.25,0],[-.25,0],[0,.25],[0,-.25]]
      .every(([x,z])=>this.valid(point(p.x+x,p.z+z))));
    return (this.roomy.path(from,[to])??this.nav.path(from,[to]))?.points;
  }
  start(from:Point,to:Point) {
    this.cancel();
    if(!this.valid(to)) return false;
    const stops=this.find(from,to);
    if(!stops?.length) return false;
    this.target={...to};
    this.stops=stops;
    this.previous={...from};
    return true;
  }
  cancel() {
    this.target=undefined;
    this.stops=[];
    this.next=this.stuck=this.replans=0;
    this.previous=undefined;
  }
  sample(from:Point,dt:number):Point|null {
    if(!this.target) return null;
    if(distance(from,this.target)<.30) {
      this.cancel();
      return null;
    }
    if(this.previous && distance(from,this.previous)<.015) this.stuck+=dt;
    else this.stuck=0;
    this.previous={...from};
    if(this.stuck>.55) {
      const replanned=this.replans<2?this.find(from,this.target):undefined;
      if(!replanned?.length) {
        this.cancel();
        return null;
      }
      this.replans++;
      this.stuck=this.next=0;
      this.stops=replanned;
    }
    while(this.next<this.stops.length-1 && distance(from,this.stops[this.next])<.62 &&
        walkLine(from,this.stops[this.next+1],this.valid)) this.next++;
    const arrival=this.stops[this.next];
    const d=distance(from,arrival);
    if(d<.05) return point(0,0);
    const strength=Math.min(1,Math.max(.17,d*1.17));
    return point((arrival.x-from.x)/d*strength,(arrival.z-from.z)/d*strength);
  }
}
