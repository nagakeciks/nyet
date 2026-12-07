import { otherCharacter } from './character-id';
import type { CharacterId } from './character-id';
import type { Character } from './character';
import { Destination } from './destination';
import { distance, point } from './level';
import type { Point } from './level';
import { walkLine } from './navigation';
import { PlayerMotion } from './physics';
import type { CollisionMap } from './physics';
import type { Footprint } from './dinosaur-rescue';

export interface CompanionSave {
  id:CharacterId;
  position:Point;
  facing:number;
  cycling?:true;
}

const still=point(0,0);

export function companionSpot(map:CollisionMap,near:Point,avoid:readonly Footprint[]=[]) {
  for(const radius of [2.7,3.8,5.2]) for(let i=0;i<8;i++) {
    const angle=i*Math.PI/4;
    const place=point(near.x+radius*Math.sin(angle),near.z+radius*Math.cos(angle));
    if(map.valid(place)&&walkLine(near,place,p=>map.valid(p))&&avoid.every(o=>distance(place,o)>o.radius+.75)) return place;
  }
}

export class CharacterParty {
  private motions:Record<CharacterId,PlayerMotion>;
  private route:Destination;
  private planIn=0;
  private waiting=0;
  private lastGoal?:Point;
  selected:CharacterId='nyet';
  actors?:Record<CharacterId,Character>;

  constructor(private map:CollisionMap) {
    this.motions={nyet:new PlayerMotion(map),noah:new PlayerMotion(map)};
    this.route=new Destination(p=>map.valid(p));
  }

  get player() { return this.motions[this.selected]; }
  get buddy() { return this.motions[otherCharacter(this.selected)]; }
  get activeActor() { return this.actors?.[this.selected]; }
  get buddyActor() { return this.actors?.[otherCharacter(this.selected)]; }

  reset(map:CollisionMap,id:CharacterId,position:Point,saved?:CompanionSave,defaultBuddy?:Point) {
    if(this.map!==map) {
      this.map=map;
      this.motions={nyet:new PlayerMotion(map),noah:new PlayerMotion(map)};
      this.route=new Destination(p=>map.valid(p));
    }
    this.selected=id;
    this.player.setPosition(position);
    this.player.facing=Math.PI;
    const companion=saved?.id===otherCharacter(id)?saved:undefined;
    this.buddy.setPosition(companion?.position??defaultBuddy??companionSpot(map,this.player.position)??map.spawn);
    this.buddy.facing=companion?.facing??Math.PI;
    this.cancel();
  }

  switchToBuddy() {
    this.player.setPosition(this.player.safe);
    this.buddy.setPosition(this.buddy.safe);
    this.selected=otherCharacter(this.selected);
    this.cancel();
  }

  cancel() {
    this.route.cancel();
    this.planIn=this.waiting=0;
    this.lastGoal=undefined;
  }

  follow(dt:number,avoid:readonly Footprint[],visible:(p:Point)=>boolean) {
    const buddy=this.buddy,player=this.player.safe;
    const gap=distance(buddy.position,player),yielding=gap<1.36;
    this.planIn-=dt;
    if(!yielding&&gap<2.65&&(!this.route.target||distance(this.route.target,buddy.position)<.7)) this.route.cancel();
    else if(this.planIn<=0&&(!this.route.target||!this.lastGoal||distance(player,this.lastGoal)>3)) {
      this.planIn=1.12;
      const destination=companionSpot(this.map,player,avoid);
      if(destination&&this.route.start(buddy.position,destination)) this.lastGoal={...player};
    }
    const move=this.route.sample(buddy.position,dt);
    const pace=gap>12?.88:.57;
    let step=move?point(move.x*pace,move.z*pace):still;
    const next=point(buddy.position.x+step.x*.45,buddy.position.z+step.z*.45);
    if(distance(next,player)<Math.min(1.2,gap)||avoid.some(o=>distance(next,o)<o.radius+.68&&
      distance(next,o)<distance(buddy.position,o))) {
      step=still;
      if(this.planIn<=0&&move) {
        this.planIn=1.12;
        for(const direction of [1,-1]) {
          const side=point(buddy.position.x-direction*move.z*3.4,buddy.position.z+direction*move.x*3.4);
          if(avoid.every(o=>distance(side,o)>o.radius+.9)&&this.route.start(buddy.position,side)) break;
        }
      }
    }
    buddy.update(dt,step,false);
    this.waiting=gap>15&&step===still?this.waiting+dt:0;
    if(this.waiting>6) {
      this.waiting=0;
      const recovery=companionSpot(this.map,player,avoid);
      if(recovery&&!visible(buddy.position)&&!visible(recovery)) {
        buddy.setPosition(recovery);
        this.cancel();
      }
    }
  }
}
