import { babies, dinosaurFamilies, dinosaurPools, families } from './dinosaur-land';
import type { DinosaurFamily } from './dinosaur-land';
import { dinosaurSilhouette } from './dinosaur-icons';
import { activities, equipment, equipmentGlyph } from './playground-layout';
import type { Activity } from './playground-layout';
import { boardwalk, shoreline, tidePools } from './beach';
import { bridges, pond, waterfall } from './level';
import { bridgePools, islandLagoon, rainbowBridges, stripeById, stripes } from './island';
import { adventureText } from './locale';
import type { Point } from './level';
import type { WorldDefinition, WorldId } from './adventures';
import type { CollisionMap } from './physics';
import type { TextKey } from './locale';

const NS='http://www.w3.org/2000/svg';
type Labels=(key:TextKey,vars?:Record<string,string|number>)=>string;
const round=(value:number)=>Math.round(value*100)/100;
const translate=(p:Point)=>'translate('+round(p.x)+' '+round(p.z)+')';
const path=(points:readonly Point[])=>points.map(({x,z})=>round(x)+','+round(z)).join(' ');
const circle=(p:Point,r:number,style:string)=>'<circle class="'+style+'" cx="'+p.x+'" cy="'+p.z+'" r="'+r+'"/>';
const rect=(p:Point,hx:number,hz:number,style:string)=>'<rect class="'+style+'" x="'+(p.x-hx)+'" y="'+(p.z-hz)+'" width="'+2*hx+'" height="'+2*hz+'"/>';
const banana='<path d="M-2.4-1.55Q-.4 1.95 2.6-.9Q1.8 2.8-1 1.7Q-2.5.9-2.4-1.55Z"/>';
const coconut='<ellipse rx="2.2" ry="2.5" transform="rotate(25)"/><path d="M-.9-1.8Q0-2.5 1.05-1.45" fill="none" stroke="#ffdead"/><circle cx="-.45" cy="-.9" r=".28"/><circle cx=".7" cy="-.65" r=".26"/><circle cx=".03" cy="-.22" r=".23"/>';
const stripe='<path d="M-2.8 1.4A2.8 2.8 0 0 1 2.8 1.4L1.6 1.4A1.6 1.6 0 0 0-1.6 1.4Z"/>';
const islandLabels=['mapRed','mapOrange','mapYellow','mapGreen','mapBlue','mapIndigo','mapViolet'] as const;
const bike='<path d="M-3 1.4L-1-1.5L1.8 1.4H-3M1.8 1.4L.8-2H2.1M-1.7-1.5H-.4"/><circle cx="-3" cy="1.4" r="1.22"/><circle cx="2.6" cy="1.4" r="1.22"/>';
const friends='<path d="M-1 1.95V-2.25L2.35-1.45L-1-.5"/><circle cx="-2.15" cy="1.5" r=".65"/><circle cx=".9" cy="1.5" r=".71"/>';
const star='<path d="M0-2.6L.8-.85L2.65-.7L1.25.55L1.7 2.45L0 1.45L-1.7 2.45L-1.25.55L-2.65-.7L-.8-.85Z"/>';
const arrow='<path d="M0-4.5L3.35 3.1L0 1.65L-3.35 3.1Z"/>';
const isBeach=(world:WorldDefinition)=>world.id==='beach';

function markup(world:WorldDefinition,map:CollisionMap) {
  const {x,z}=map.bounds;
  if(world.mode==='free-play') {
    const trails=world.zones.flatMap(zone=>[zone.path,zone.detour]).map(line=>'<polyline class="map-path" points="'+path(line)+'"/>').join('');
    const marks=activities.map(id=>'<g class="play-map-mark" data-activity="'+id+'" transform="'+translate(equipment[id])+
      '"><circle r="2.8"/><path transform="translate(-2.2 -2.2) scale(.19)" d="'+equipmentGlyph[id]+'"/></g>').join('');
    return rect({x:0,z:0},x,z,'map-land')+trails+marks+
      '<g class="map-objective" visibility="hidden"/><g class="map-rider play-noah" visibility="hidden"><circle r="1.62"/></g>'+
      '<g class="map-player">'+arrow+'</g>';
  }
  const beach=isBeach(world);
  const island=world.id==='island',dinosaur=world.id==='dinosaur';
  const pools=dinosaur?dinosaurPools:island?[islandLagoon,...bridgePools]:[pond,waterfall,...tidePools];
  const water=island||dinosaur?pools.map(p=>circle(p,p.radius+.32,'map-water')).join(''):beach
    ? rect({x:0,z:(shoreline-z)*.5},x,(shoreline+z)*.5,'map-water')+
      tidePools.map(p=>circle(p,p.radius+.55,'map-water')).join('')
    : circle(pond,pond.radius,'map-water')+circle(waterfall,waterfall.radius,'map-water');
  const obstacles=map.obstacles.filter(o=>'halfX' in o?o.halfX<30&&(o.halfX>1.4||o.halfZ>1.4):
    o.radius>=1.7&&!('radius' in o&&pools.some(p=>p.x===o.x&&p.z===o.z)));
  const blockers=obstacles.map(o=>'radius' in o?circle(o,o.radius,'map-blocker'):rect(o,o.halfX,o.halfZ,'map-blocker')).join('');
  const trails=world.zones.map(zone=>'<polyline class="map-path" points="'+path(zone.path)+'"/>'+
    '<polyline class="map-path map-detour" points="'+path(zone.detour)+'"/>').join('');
  const decks=dinosaur?'':island?rainbowBridges.map(deck=>rect(deck,deck.halfWidth,deck.halfLength,'map-bridge')).join(''):
    (beach?[boardwalk]:bridges).map(deck=>rect(deck,deck.halfLength,deck.halfWidth,'map-bridge')).join('');
  const shape=(family:typeof dinosaurFamilies[number])=>'<path transform="translate(-2.4 -2.4) scale(.2)" d="'+dinosaurSilhouette(family)+'"/>';
  const motherMarks=dinosaur?dinosaurFamilies.map(family=>'<g class="map-family" data-family="'+family+
    '" transform="'+translate(families[family].home)+'" style="--family:'+families[family].tint+'"><circle r="3.45"/>'+
    shape(family)+'<text x="1.9" y="-.5"></text></g>').join(''):'';
  const marks=dinosaur?babies.map(baby=>'<g class="map-item map-baby" data-item="'+baby.id+'" transform="'+translate(baby)+
    '" style="--family:'+families[baby.family].tint+'"><circle r="2.15"/><g transform="scale(.64)">'+shape(baby.family)+'</g></g>').join(''):
    world.items.map(p=>{
    const colour=stripeById.get(p.id)?.colour;
    const style=colour?' style="--stripe:'+colour+'"':'';
    return '<g class="map-item" data-item="'+p.id+'" transform="'+translate(p)+'"'+style+'>'+
      '<circle r="1.4"/><g>'+(island?stripe:beach?coconut:banana)+'</g></g>';
  }).join('');
  const checkpoints=world.zones.map(zone=>circle(zone.checkpoint,1.5,'map-checkpoint')).join('');
  const labels=island?stripes.map((item,i)=>'<text class="map-zone" data-zone="'+islandLabels[i]+'" x="'+
    Math.max(-38,Math.min(39,item.x))+'" y="'+(item.z+(i===3?-7:6.6))+'"></text>').join('')+
    '<text class="map-zone" data-zone="rainbowHill" x="0" y="-8"></text>':world.zones.map(zone=>{
    const p=zone.path[Math.floor(zone.path.length/2)];
    return '<text class="map-zone" data-zone="'+zone.id+'" x="'+Math.max(-x+22,Math.min(x-22,p.x))+'" y="'+(p.z-7)+'"></text>';
  }).join('');
  return rect({x:0,z:0},x,z,'map-land')+trails+blockers+water+decks+checkpoints+marks+motherMarks+
    '<g class="map-objective" transform="'+translate(world.destination)+'"><circle r="4.65"/>'+
    '<g class="map-friends">'+friends+'</g><g class="map-star">'+star+'</g></g>'+
    labels+'<g class="map-rider" visibility="hidden"><g class="map-bike">'+bike+'</g><circle class="map-buddy" r="1.62"/></g><g class="map-player">'+arrow+'</g>'+
    '<g class="map-compass" aria-hidden="true" transform="translate('+(-x+8)+' '+(-z+10)+')">'+
    '<path d="M0-5L2 0 0-1.3-2 0Z"/><path d="M0-.8L2.1.5 0 4-2.1.5Z" fill="#a8884d"/></g>';
}

interface WorldMapArt {
  art:SVGSVGElement;
  items:Map<string,SVGGElement>;
  families:Map<DinosaurFamily,SVGGElement>;
  objective:SVGGElement;
  player:SVGGElement;
  rider:SVGGElement;
}

export class AdventureMap {
  readonly button:HTMLButtonElement;
  readonly dialog:HTMLElement;
  private readonly close:HTMLButtonElement;
  private readonly sheet:HTMLElement;
  private readonly small:HTMLElement;
  private readonly title:HTMLElement;
  private readonly total:HTMLElement;
  private readonly destination:HTMLElement;
  private readonly maps=new Map<WorldId,WorldMapArt>();
  private active?:WorldMapArt;
  private world?:WorldDefinition;
  private opened=false;
  private trailText:HTMLElement;
  private riderText:HTMLElement;
  private lastPlayer='';
  private lastRider='';
  private cycling=false;
  private hintMarker?:SVGGElement;

  highlight(id?:string) {
    this.hintMarker?.removeAttribute('data-hint');
    this.hintMarker=id?this.active?.items.get(id):undefined;
    this.hintMarker?.setAttribute('data-hint','');
  }

  constructor(root:HTMLElement,private readonly t:Labels) {
    root.insertAdjacentHTML('beforeend',
      '<button type="button" id="minimap" data-act="adventureMap" aria-haspopup="dialog" aria-expanded="false" aria-controls="adventure-map">'+
      '<span id="mini-art"></span><span class="minimap-expand" aria-hidden="true">⤢</span></button>'+
      '<section id="adventure-map" role="dialog" aria-modal="true" aria-labelledby="adventure-map-title" hidden>'+
      '<div class="adventure-map-card"><header><div><h2 id="adventure-map-title"></h2><p id="map-remaining"></p></div>'+
      '<button type="button" class="action secondary" data-act="closeAdventureMap" id="close-adventure-map"></button></header>'+
      '<div id="map-sheet"></div><footer><span id="map-trail"></span><span id="map-goal"></span><span id="map-rider-key"></span></footer></div></section>');
    this.button=root.querySelector('#minimap')!;
    this.dialog=root.querySelector('#adventure-map')!;
    this.small=root.querySelector('#mini-art')!;
    this.sheet=root.querySelector('#map-sheet')!;
    this.close=root.querySelector('#close-adventure-map')!;
    this.title=root.querySelector('#adventure-map-title')!;
    this.total=root.querySelector('#map-remaining')!;
    this.destination=root.querySelector('#map-goal')!;
    this.trailText=root.querySelector('#map-trail')!;
    this.riderText=root.querySelector('#map-rider-key')!;
    for(const element of [this.button,this.dialog]) {
      element.addEventListener('pointerdown',event=>event.stopPropagation());
      element.addEventListener('contextmenu',event=>event.preventDefault());
    }
    this.dialog.addEventListener('keydown',event=>{
      if(event.key==='Tab'){event.preventDefault();this.close.focus();}
    });
    this.labels();
  }

  setWorld(world:WorldDefinition,map:CollisionMap) {
    if(this.world===world) return;
    let entry=this.maps.get(world.id);
    if(!entry) {
      const art=document.createElementNS(NS,'svg');
      const {x,z}=map.bounds;
      art.setAttribute('viewBox',[-x,-z,x*2,z*2].join(' '));
      art.setAttribute('preserveAspectRatio','xMidYMid meet');
      art.setAttribute('aria-hidden','true');
      art.dataset.world=world.id;
      art.innerHTML=markup(world,map);
      entry={art,items:new Map(Array.from(art.querySelectorAll<SVGGElement>('[data-item]'),g=>[g.dataset.item!,g])),
        families:new Map(Array.from(art.querySelectorAll<SVGGElement>('[data-family]'),g=>[g.dataset.family as DinosaurFamily,g])),
        objective:art.querySelector('.map-objective')!,player:art.querySelector('.map-player')!,rider:art.querySelector('.map-rider')!};
      this.maps.set(world.id,entry);
    }
    this.highlight();
    this.active=entry;
    this.world=world;
    this.lastPlayer=this.lastRider='';
    (this.opened?this.sheet:this.small).replaceChildren(entry.art);
    this.labels();
  }

  labels(remaining?:number) {
    this.button.setAttribute('aria-label',this.t('adventureMap'));
    this.close.textContent=this.t('closeMap');
    if(!this.world) return;
    this.title.textContent=this.t(this.world.title);
    this.trailText.textContent=this.t(this.world.id==='dinosaur'?'dinoLegend':'mapTrail');
    this.destination.textContent=this.t(adventureText[this.world.id].goal);
    this.destination.hidden=this.world.mode==='free-play'||this.world.id==='dinosaur'&&Number(this.total.dataset.remaining??this.world.items.length)>0;
    this.riderText.textContent=this.t(this.cycling?'mapRider':'adventureBuddy');
    this.active?.art.querySelectorAll<SVGTextElement>('[data-zone]').forEach(label=>{
      label.textContent=this.t(label.dataset.zone as TextKey);
    });
    this.setRemaining(remaining??Number(this.total.dataset.remaining??this.world.items.length));
  }

  setRemaining(count:number) {
    if(!this.world) return;
    if(this.world.mode==='free-play') {
      this.total.textContent=this.t('chooseActivity');
      this.destination.hidden=true;
      return;
    }
    this.total.dataset.remaining=String(count);
    this.total.textContent=this.t(this.world.id==='dinosaur'&&count===0?'dinoAchievement':adventureText[this.world.id].remaining,{count});
    this.destination.hidden=this.world.id==='dinosaur'&&count>0;
    this.active?.objective.classList.toggle('ready',count===0);
  }

  sync(items:ReadonlySet<string>) {
    this.highlight();
    this.active?.items.forEach((g,id)=>g.toggleAttribute('data-collected',items.has(id)));
    this.setRemaining((this.world?.items.length??0)-items.size);
  }

  collect(id:string,remaining:number) {
    const marker=this.active?.items.get(id);
    if(marker===this.hintMarker) this.highlight();
    marker?.setAttribute('data-collected','');
    this.setRemaining(remaining);
  }

  rescue(discovered:ReadonlySet<string>,reunited:ReadonlySet<string>) {
    if(this.world?.id!=='dinosaur'||!this.active) return;
    for(const [id,marker] of this.active.items) marker.toggleAttribute('data-discovered',discovered.has(id));
    for(const family of dinosaurFamilies) {
      const ids=[family+'-1',family+'-2'];
      const marker=this.active.families.get(family)!;
      const count=ids.filter(id=>reunited.has(id)).length;
      marker.toggleAttribute('data-complete',count===2);
      if(count<2) marker.setAttribute('transform',translate(families[family].home));
      marker.toggleAttribute('data-target',ids.some(id=>discovered.has(id)&&!reunited.has(id)));
      marker.querySelector('text')!.textContent=count>0?String(count):'';
    }
  }

  familyPositions(mothers:readonly {family:DinosaurFamily;position:Point;active:boolean}[]) {
    if(this.world?.id!=='dinosaur'||!this.active) return;
    for(const mother of mothers) {
      if(!mother.active) continue;
      const marker=this.active.families.get(mother.family)!;
      const position=translate(mother.position);
      if(marker.getAttribute('transform')!==position) marker.setAttribute('transform',position);
    }
  }

  activity(selected?:Activity) {
    this.active?.art.querySelectorAll<SVGGElement>('[data-activity]').forEach(marker=>
      marker.toggleAttribute('data-selected',marker.dataset.activity===selected));
  }

  update(position:Point,yaw:number,buddy?:Point,cycling=false) {
    if(!this.active) return;
    const player=translate(position)+' rotate('+round(180-yaw*180/Math.PI)+')';
    if(player!==this.lastPlayer) {
      this.active.player.setAttribute('transform',player);
      this.lastPlayer=player;
    }
    if(this.cycling!==cycling||!this.lastRider) {
      this.cycling=cycling;
      this.active.rider.toggleAttribute('data-cycling',cycling);
      this.riderText.textContent=this.t(cycling?'mapRider':'adventureBuddy');
    }
    const rider=buddy?translate(buddy):'';
    if(rider!==this.lastRider) {
      this.active.rider.setAttribute('visibility',rider?'visible':'hidden');
      if(rider) this.active.rider.setAttribute('transform',rider);
      this.lastRider=rider;
    }
  }

  show(open:boolean) {
    this.opened=open;
    this.dialog.hidden=!open;
    this.button.setAttribute('aria-expanded',String(open));
    if(this.active) (open?this.sheet:this.small).append(this.active.art);
  }

  focus(open:boolean) { (open?this.close:this.button).focus({preventScroll:true}); }
}
