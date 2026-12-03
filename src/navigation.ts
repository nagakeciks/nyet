import { bounds, distance, point } from './level';
import type { Point } from './level';

export function walkLine(a: Point, b: Point, valid: (p: Point)=>boolean) {
  const steps = Math.max(1,Math.ceil(distance(a,b)/.28));
  for (let i=0;i<=steps;i++) {
    if (!valid(point(a.x+(b.x-a.x)*i/steps,a.z+(b.z-a.z)*i/steps))) return false;
  }
  return true;
}

export class Navigation {
  private readonly width = bounds.x*2+1;
  private readonly size = this.width*(bounds.z*2+1);
  private readonly pass = new Uint8Array(this.size);
  private readonly links: number[][] = Array.from({length:this.size},()=>[]);

  constructor(private readonly valid: (p: Point)=>boolean) {
    for (let n=0; n<this.size; n++) this.pass[n]=Number(this.valid(this.position(n)));
  }
  private index(p: Point) { return (Math.round(p.z)+bounds.z)*this.width + Math.round(p.x)+bounds.x; }
  private position(n: number) { return point(n%this.width-bounds.x,Math.floor(n/this.width)-bounds.z); }

  private neighbours(n: number) {
    const cached = this.links[n];
    if (cached.length) return cached;
    const a = this.position(n);
    for (const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const b=point(a.x+x,a.z+z);
      if (Math.abs(b.x)>bounds.x || Math.abs(b.z)>bounds.z) continue;
      const next=this.index(b);
      if (this.pass[next] && walkLine(a,b,this.valid)) cached.push(next);
    }
    return cached;
  }

  private snap(p: Point) {
    for (let d=0;d<=2;d++) for(let x=-d;x<=d;x++) for(let z=-d;z<=d;z++) {
      const near=point(Math.round(p.x)+x,Math.round(p.z)+z);
      if (Math.abs(near.x)>bounds.x || Math.abs(near.z)>bounds.z) continue;
      const n=this.index(near);
      if (this.pass[n] && walkLine(p,near,this.valid)) return n;
    }
    return -1;
  }

  path<T extends Point>(start: Point, targets: T[]): { target: T; points: Point[] } | null {
    if(targets.length===1 && walkLine(start,targets[0],this.valid)) return {target:targets[0],points:[targets[0]]};
    const origin=this.snap(start);
    if (origin<0) return null;
    const goal = new Map<number,T>();
    for (const target of targets) {
      const n=this.snap(target);
      if(n>=0 && !goal.has(n)) goal.set(n,target);
    }
    const parents=new Int32Array(this.size).fill(-1);
    const queue=new Int32Array(this.size);
    queue[0]=origin;
    parents[origin]=origin;
    let end=1;
    for (let i=0;i<end;i++) {
      const here=queue[i];
      const target=goal.get(here);
      if (target) {
        const raw: Point[]=[target];
        for (let n=here;n!==origin;n=parents[n]) raw.push(this.position(n));
        raw.push(this.position(origin),start);
        raw.reverse();
        const points: Point[]=[];
        for (let j=0;j<raw.length-1;) {
          let next=raw.length-1;
          while(next>j+1 && !walkLine(raw[j],raw[next],this.valid)) next--;
          points.push(raw[next]);
          j=next;
        }
        return {target,points};
      }
      for (const n of this.neighbours(here)) {
        if (parents[n]!==-1) continue;
        parents[n]=here;
        queue[end++]=n;
      }
    }
    return null;
  }
}
