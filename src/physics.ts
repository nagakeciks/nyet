import { bounds as jungleBounds, bridges, distance, point, spawn as jungleSpawn } from './level';
import type { Point } from './level';

export const motion = {
  speed: 7.2, acceleration: 31, braking: 42, radius: 0.49,
  jumpSpeed: 6.9, gravity: 20, tick: 1/120, catchup: 0.25,
  jumpBuffer: .15, coyote: .09, collectionRadius: 1.48
};

type Circle = Point & { radius: number };
type Box = Point & { halfX: number; halfZ: number };
export type Obstacle = Circle | Box;

export function ground(p: Point) {
  let height = .24*Math.sin(p.x*.15)*Math.cos(p.z*.14) +
    .18*Math.cos(p.x*.22+p.z*.08) + .18;
  for (const b of bridges) {
    const along = Math.abs(p.x-b.x);
    const across = Math.abs(p.z-b.z);
    if (across <= b.halfWidth+.65 && along < b.halfLength+3) {
      const slope = Math.max(0, Math.min(1,(b.halfLength+3-along)/4));
      const shoulder = Math.max(0, Math.min(1,(b.halfWidth+.65-across)/.85));
      height += .46*slope*shoulder;
    }
  }
  return height;
}

export class CollisionMap {
  private cells = new Map<string, Obstacle[]>();
  private readonly cellSize = 7;
  private readonly blockers:Obstacle[]=[];
  get obstacles():readonly Obstacle[] { return this.blockers; }
  constructor(readonly bounds:Point={...jungleBounds},readonly spawn:Point={...jungleSpawn},readonly height=ground) {}
  private key(x: number, z: number) { return x+','+z; }

  add(obstacle: Obstacle) {
    this.blockers.push(obstacle);
    const width = 'radius' in obstacle ? obstacle.radius : obstacle.halfX;
    const depth = 'radius' in obstacle ? obstacle.radius : obstacle.halfZ;
    for (let x=Math.floor((obstacle.x-width-motion.radius)/this.cellSize);x<=Math.floor((obstacle.x+width+motion.radius)/this.cellSize);x++) {
      for (let z=Math.floor((obstacle.z-depth-motion.radius)/this.cellSize);z<=Math.floor((obstacle.z+depth+motion.radius)/this.cellSize);z++) {
        const key = this.key(x,z);
        const cell = this.cells.get(key) ?? [];
        cell.push(obstacle);
        this.cells.set(key,cell);
      }
    }
  }

  remove(obstacle:Obstacle) {
    const index=this.blockers.indexOf(obstacle);
    if(index<0) return;
    this.blockers.splice(index,1);
    for(const [key,cell] of this.cells) {
      const at=cell.indexOf(obstacle);
      if(at>=0) cell.splice(at,1);
      if(!cell.length) this.cells.delete(key);
    }
  }

  valid(p: Point,r=motion.radius) {
    if (!Number.isFinite(p.x)||!Number.isFinite(p.z)||Math.abs(p.x)>this.bounds.x-r||Math.abs(p.z)>this.bounds.z-r) return false;
    const extra=Math.max(0,r-motion.radius);
    for(let x=Math.floor((p.x-extra)/this.cellSize);x<=Math.floor((p.x+extra)/this.cellSize);x++) {
      for(let z=Math.floor((p.z-extra)/this.cellSize);z<=Math.floor((p.z+extra)/this.cellSize);z++) {
        const blocked=this.cells.get(this.key(x,z))?.some(o=>{
          if('radius' in o) return distance(p,o)<o.radius+r;
          const dx=Math.max(0,Math.abs(p.x-o.x)-o.halfX),dz=Math.max(0,Math.abs(p.z-o.z)-o.halfZ);
          return dx*dx+dz*dz<r*r;
        });
        if(blocked) return false;
      }
    }
    return true;
  }
}

export function normalized(x: number, z: number): Point {
  const divisor = Math.max(1,Math.hypot(x,z));
  return point(x/divisor,z/divisor);
}

function approach(current: number, target: number, amount: number) {
  return current + Math.max(-amount,Math.min(amount,target-current));
}

export class PlayerMotion {
  position = { ...jungleSpawn, y: ground(jungleSpawn) };
  safe = { ...jungleSpawn };
  velocity = point(0,0);
  vertical = 0;
  grounded = true;
  facing = Math.PI;
  jumpTime = 0;
  landed = 0;
  private buffer = 0;
  private grace = motion.coyote;
  private accumulator = 0;

  constructor(readonly map: CollisionMap) { this.setPosition(map.spawn); }

  setPosition(p: Point) {
    const target = this.map.valid(p) ? p : this.map.spawn;
    this.position = { ...target, y:this.map.height(target) };
    this.safe = { ...target };
    this.velocity = point(0,0);
    this.vertical = 0;
    this.grounded = true;
    this.accumulator = this.buffer = this.jumpTime = this.landed = 0;
    this.grace = motion.coyote;
  }

  stop() { this.velocity=point(0,0); }

  update(elapsed: number, input: Point, jump: boolean) {
    if (jump) this.buffer = motion.jumpBuffer;
    if (!this.map.valid(this.position) || !Number.isFinite(this.position.y) ||
        this.position.y < this.map.height(this.position)-.4 || this.position.y > this.map.height(this.position)+4) {
      this.setPosition(this.safe);
    }
    this.accumulator += Math.min(Math.max(elapsed,0),motion.catchup);
    let jumped = false;
    let landed = false;
    while (this.accumulator >= motion.tick) {
      const outcome = this.step(motion.tick, input);
      jumped ||= outcome.jumped;
      landed ||= outcome.landed;
      this.accumulator -= motion.tick;
    }
    return { jumped, landed };
  }

  private step(dt: number, input: Point) {
    const p = this.position;
    const direction = normalized(input.x,input.z);
    const rate = Math.hypot(direction.x,direction.z)>0 ? motion.acceleration : motion.braking;
    this.velocity.x = approach(this.velocity.x,direction.x*motion.speed,rate*dt);
    this.velocity.z = approach(this.velocity.z,direction.z*motion.speed,rate*dt);
    this.velocity = (() => {
      const v = normalized(this.velocity.x/motion.speed,this.velocity.z/motion.speed);
      return point(v.x*motion.speed,v.z*motion.speed);
    })();
    const nextX = p.x+this.velocity.x*dt;
    const nextZ = p.z+this.velocity.z*dt;
    if (this.map.valid(point(nextX,nextZ))) { p.x=nextX; p.z=nextZ; }
    else {
      if (this.map.valid(point(nextX,p.z))) p.x=nextX; else this.velocity.x=0;
      if (this.map.valid(point(p.x,nextZ))) p.z=nextZ; else this.velocity.z=0;
    }
    this.buffer = Math.max(0,this.buffer-dt);
    this.grace = this.grounded ? motion.coyote : Math.max(0,this.grace-dt);
    const jumped = this.buffer>0 && this.grace>0;
    if (jumped) {
      this.vertical = motion.jumpSpeed;
      this.buffer = this.grace = 0;
      this.grounded = false;
    }
    const floor = this.map.height(p);
    let landed = false;
    if (this.grounded) p.y = floor;
    else {
      this.vertical -= motion.gravity*dt;
      p.y += this.vertical*dt;
      if (p.y<=floor && this.vertical<0) {
        p.y=floor; this.vertical=0; this.grounded=true; landed=true;
      }
    }
    if (this.grounded) this.safe = point(p.x,p.z);
    this.jumpTime = this.grounded ? 0 : this.jumpTime+dt;
    this.landed = landed ? .19 : Math.max(0,this.landed-dt);
    if (Math.hypot(this.velocity.x,this.velocity.z)>.2) {
      const angle = Math.atan2(this.velocity.x,this.velocity.z);
      const turn = Math.atan2(Math.sin(angle-this.facing),Math.cos(angle-this.facing));
      this.facing += turn*Math.min(1,12*dt);
    }
    return { jumped, landed };
  }
}
