import * as T from 'three';
import type { WorldId } from './adventures';
import { FollowHeading, settleBoom } from './camera';
import type { CameraMode } from './camera';
import type { CameraObstacles } from './camera-obstacles';
import type { Point } from './level';
import { ground } from './physics';
import type { CameraDistance, Quality } from './persistence';

type Preset=Exclude<Quality,'auto'>;
const presets = {
  low:{ dpr:.68, shadow:0 },
  medium:{ dpr:1.25, shadow:512 },
  high:{ dpr:1.75, shadow:1024 }
};
export class View {
  readonly scene=new T.Scene();
  readonly camera=new T.PerspectiveCamera(50,1,.08,156);
  readonly renderer:T.WebGLRenderer;
  private readonly focus=new T.Vector3();
  private readonly destination=new T.Vector3();
  private readonly target=new T.Vector3();
  private readonly sun=new T.DirectionalLight(0xffedca,2.13);
  private requested:Quality='auto';
  private selected:Preset='medium';
  private samples:number[]=[];
  private size={w:0,h:0};
  private pixelRatio=0;
  private viewportFrame=0;
  private readonly viewportEvents=new AbortController();
  private readonly viewportObserver:ResizeObserver;
  private readonly viewport:HTMLElement;
  private readonly bufferSize=new T.Vector2();
  private first=true;
  private readonly picker=new T.Raycaster();
  private readonly tap=new T.Vector2();
  private landscape:WorldId='jungle';
  private distance:CameraDistance='normal';
  private readonly heading=new FollowHeading();
  private readonly anchor=new T.Vector3();
  private readonly body=new T.Vector3();
  private readonly arm=new T.Vector3();
  private obstacles?:CameraObstacles;
  private boom=0;
  private ground=ground;
  private pitch=.43;
  private orbitOffset=0;
  private readonly cameraForward=new T.Vector3();
  private manual=false;
  get yaw() {
    this.camera.getWorldDirection(this.cameraForward);
    return Math.atan2(-this.cameraForward.x,-this.cameraForward.z);
  }

  manualControl(active:boolean) {
    if(active&&!this.manual) {
      this.heading.interrupt(this.yaw);
      this.orbitOffset=0;
    }
    this.manual=active;
  }

  drag(delta:number) {
    if(this.manual) return;
    // Pointer events can arrive several times before the scene renders this angle.
    this.heading.interrupt(this.heading.yaw+this.orbitOffset-delta*.008);
    this.orbitOffset=0;
  }
  get cameraStats() {
    return {yaw:this.yaw,headingYaw:this.heading.yaw,mode:this.heading.mode,eye:this.camera.position.toArray(),
      focus:this.focus.toArray(),boom:this.boom,faded:this.obstacles?.fadedCount??0,
      checked:this.obstacles?.checked??0,textures:this.renderer.info.memory.textures};
  }

  get viewportStats() {
    this.renderer.getDrawingBufferSize(this.bufferSize);
    return {width:this.size.w,height:this.size.h,aspect:this.camera.aspect,pixelRatio:this.pixelRatio,
      bufferWidth:this.bufferSize.x,bufferHeight:this.bufferSize.y};
  }

  constructor(canvas:HTMLCanvasElement) {
    this.viewport=canvas.parentElement!;
    this.renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false});
    this.renderer.outputColorSpace=T.SRGBColorSpace;
    this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.09;
    this.renderer.shadowMap.type=T.PCFShadowMap;
    this.scene.background=new T.Color(0xbfdcc7);
    this.scene.fog=new T.FogExp2(0xc4ddaf,.015);
    this.scene.add(new T.HemisphereLight(0xfff4d9,0xa6af75,2.28),this.sun,this.sun.target);
    const bounce=new T.DirectionalLight(0xd4efff,.72);
    bounce.position.set(6,8,11);
    this.scene.add(bounce);
    this.sun.shadow.camera.left=-9;
    this.sun.shadow.camera.right=9;
    this.sun.shadow.camera.top=9;
    this.sun.shadow.camera.bottom=-9;
    this.sun.shadow.camera.far=43;
    this.sun.shadow.bias=-.00035;
    this.sun.shadow.normalBias=.035;
    this.configure('medium');
    this.viewportObserver=new ResizeObserver(this.resize);
    this.viewportObserver.observe(this.viewport);
    const options={signal:this.viewportEvents.signal};
    window.addEventListener('resize',this.scheduleResize,options);
    window.visualViewport?.addEventListener('resize',this.scheduleResize,options);
    screen.orientation?.addEventListener('change',this.scheduleResize,options);
    document.addEventListener('fullscreenchange',this.scheduleResize,options);
  }

  private scheduleResize=()=>{
    if(!this.viewportFrame) this.viewportFrame=requestAnimationFrame(()=>{
      this.viewportFrame=0;
      this.resize();
    });
  };

  private resize=()=>{
    const w=this.viewport.clientWidth,h=this.viewport.clientHeight;
    if(w<=0||h<=0) return;
    const ratio=Math.min(window.devicePixelRatio||1,presets[this.selected].dpr);
    if(w!==this.size.w||h!==this.size.h) {
      this.size={w,h};
      this.camera.aspect=w/h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w,h,false);
    }
    if(ratio!==this.pixelRatio) {
      this.renderer.setPixelRatio(ratio);
      this.pixelRatio=ratio;
    }
  };

  setQuality(quality:Quality) {
    this.requested=quality;
    this.samples=[];
    this.configure(quality==='auto' ? 'medium':quality);
  }

  private configure(level:Preset) {
    this.selected=level;
    const preset=presets[level];
    this.resize();
    this.renderer.shadowMap.enabled=preset.shadow>0;
    this.sun.castShadow=preset.shadow>0;
    if (preset.shadow>0) {
      this.sun.shadow.mapSize.set(preset.shadow,preset.shadow);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map=null;
      this.sun.shadow.needsUpdate=true;
    }
  }

  measure(dt:number) {
    if(this.requested!=='auto' || dt<=0 || dt>.35) return;
    this.samples.push(dt);
    if(this.samples.length%80!==0) return;
    const average=this.samples.slice(-80).reduce((total,sample)=>total+sample,0)/80;
    if(average>.039 && this.selected!=='low') this.configure('low');
    else if(average<.021 && this.selected==='medium' && this.size.w>=1100 && this.samples.length===80) this.configure('high');
    if(this.samples.length>=400) this.samples.splice(0,320);
  }

  get low() { return this.selected==='low'; }
  snap() {
    this.first=true;
    this.pitch=.43;
    this.orbitOffset=0;
    this.heading.reset();
    this.manual=false;
  }

  resumeAt(yaw:number) { this.snap();this.heading.interrupt(yaw); }
  private transferFrom?:Point & {y:number};
  private transferTime=0;
  transfer(from:Point & {y:number}) { this.transferFrom=from;this.transferTime=0; }
  setObstructions(obstacles:CameraObstacles) { this.obstacles=obstacles; }
  setMode(mode:CameraMode) { this.heading.mode=mode; }
  recenter() { if(!this.manual) { this.heading.interrupt(this.yaw); this.orbitOffset=0; this.heading.recenter(); } }

  setLandscape(world:WorldId,height:(point:Point)=>number) {
    this.ground=height;
    this.landscape=world;
    const palette={jungle:[0xbfdcc7,0xc4ddaf,.015],beach:[0x9edce4,0xbce7e2,.010],island:[0xaedfef,0xc8e8df,.009],dinosaur:[0xb7e3dc,0xd7e7bc,.009],playground:[0xa9dfe3,0xd4e9cb,.010]};
    const [sky,fog,density]=palette[world];
    this.scene.background=new T.Color(sky);
    this.scene.fog=new T.FogExp2(fog,density);
  }

  setDistance(distance:CameraDistance) { this.distance=distance; }

  private pointRay(clientX:number,clientY:number) {
    const box=this.renderer.domElement.getBoundingClientRect();
    if(!box.width||!box.height) return;
    this.tap.set((clientX-box.left)/box.width*2-1,1-(clientY-box.top)/box.height*2);
    this.picker.setFromCamera(this.tap,this.camera);
    return true;
  }

  clearTap(x:number,y:number,depth:number,objects:T.Object3D[]) {
    if(!this.pointRay(x,y)) return false;
    const opaque=(material:T.Material)=>material.visible&&(!material.transparent||material.opacity>.96);
    return !this.picker.intersectObjects(objects,true).some(hit=>hit.distance<depth&&hit.object.visible&&
      hit.object instanceof T.Mesh&&(Array.isArray(hit.object.material)?hit.object.material.some(opaque):opaque(hit.object.material)));
  }

  pickGroup(clientX:number,clientY:number,terrain:T.Mesh,groups:T.Group[]) {
    if(!this.pointRay(clientX,clientY)) return;
    const floor=this.picker.intersectObject(terrain,false)[0];
    const hit=this.picker.intersectObjects(groups,true)[0];
    if(!hit||floor&&hit.distance>floor.distance) return;
    let node:T.Object3D|null=hit.object;
    while(node&&!groups.includes(node as T.Group)) node=node.parent;
    return node as T.Group|null;
  }

  pick(clientX:number,clientY:number,terrain:T.Mesh,collectibles:T.Group[]) {
    if(!this.pointRay(clientX,clientY)) return;
    const ground=this.picker.intersectObject(terrain,false)[0];
    const collectible=this.picker.intersectObjects(collectibles,true)[0];
    if(collectible && (!ground || collectible.distance<ground.distance)) {
      const targets=new Set<T.Object3D>(collectibles);
      let item:T.Object3D|null=collectible.object;
      while(item && !targets.has(item)) item=item.parent;
      return item?.position??collectible.point;
    }
    return ground?.point;
  }

  project(x:number,y:number,z:number) {
    const box=this.renderer.domElement.getBoundingClientRect();
    const p=new T.Vector3(x,y,z).project(this.camera);
    return { x:box.left+(p.x+1)*box.width/2, y:box.top+(1-p.y)*box.height/2, visible:Math.abs(p.x)<1&&Math.abs(p.y)<1&&Math.abs(p.z)<1 };
  }

  private orbit(yaw:number,pitch:number,distance:number,height:number) {
    const horizontal=Math.cos(pitch)*distance;
    this.destination.set(this.anchor.x+Math.sin(yaw)*horizontal,
      this.anchor.y+height*.76+Math.sin(pitch)*distance,
      this.anchor.z+Math.cos(yaw)*horizontal);
    this.destination.y=Math.max(this.destination.y,this.ground(this.destination)+.33);
  }

  private follow(p:Point & {y:number},floor:number,dt:number,portrait:boolean,height:number,facing:number,travelling:boolean) {
    if(!this.manual) this.heading.update(facing,travelling,dt);
    const yaw=this.heading.yaw;
    const blend=this.first?1:1-Math.exp(-dt*11);
    this.anchor.x+=(p.x-this.anchor.x)*blend;
    this.anchor.z+=(p.z-this.anchor.z)*blend;
    this.anchor.y+=(floor+Math.max(0,p.y-floor)*.23-this.anchor.y)*(this.first?1:1-Math.exp(-dt*5.5));
    this.body.set(p.x,p.y+height*.59,p.z);
    const nominal=height*({close:3.10,normal:3.57,wide:4.24}[this.distance]+(portrait?-.14:0)+(this.landscape==='dinosaur'?.49:0));
    const normalPitch=.43;
    this.orbit(yaw,normalPitch,nominal,height);
    const nominalClear=this.obstacles?.clearance(this.body,this.destination)??this.body.distanceTo(this.destination);
    let preferred=normalPitch;
    let offset=this.orbitOffset;
    if(!this.manual&&(travelling||this.first)) offset=0;
    if(!this.manual&&(travelling||this.first)&&this.obstacles&&nominalClear<height*2.46) {
      let best=nominalClear;
      const side=this.orbitOffset<0?-1:1;
      for(const angle of [.42*side,-.42*side,.69*side,-.69*side]) {
        this.orbit(yaw+angle,normalPitch,nominal,height);
        const available=this.obstacles.clearance(this.body,this.destination);
        if(available>best+.36) { best=available; offset=angle; }
        if(best>=height*2.75) break;
      }
      if(best<height*2.14) {
        const raisedPitch=.86;
        this.orbit(yaw+offset,raisedPitch,nominal,height);
        if(this.obstacles.clearance(this.body,this.destination)>best+.28) preferred=raisedPitch;
      }
    }
    const shift=this.first?1:1-Math.exp(-dt*6);
    if(!this.manual) this.pitch+=(preferred-this.pitch)*shift;
    this.orbitOffset+=(offset-this.orbitOffset)*shift;
    this.orbit(yaw+this.orbitOffset,this.pitch,nominal,height);
    this.arm.subVectors(this.destination,this.body);
    const length=this.arm.length();
    let clear=this.pitch===normalPitch&&this.orbitOffset===0?nominalClear:
      this.obstacles?.clearance(this.body,this.destination)??length;
    const foliage=this.obstacles?.firstFoliage(this.body,this.destination)??length;
    // Keep the framing when a nearby crown is too close to move inside comfortably.
    if(foliage+.12<length&&foliage>height*2.05) clear=Math.min(clear,foliage-.29);
    clear=Math.max(.13,clear);
    this.boom=settleBoom(this.boom,clear,dt,this.first);
    this.camera.position.copy(this.body).addScaledVector(this.arm,this.boom/Math.max(length,.01));
    this.obstacles?.updateFading(this.body,this.camera.position,height*.19,dt);
    const comfort=Math.max(0,Math.min(1,(this.boom/height-1.28)/1.39));
    const ahead=height*(portrait?.48:.79)*comfort;
    const gaze=yaw+this.orbitOffset;
    const lookDistance=Math.max(1,this.boom*Math.cos(this.pitch)+ahead);
    this.target.set(this.camera.position.x-Math.sin(gaze)*lookDistance,
      this.anchor.y+height*(.59+.19*comfort),this.camera.position.z-Math.cos(gaze)*lookDistance);
    return 12*(1-comfort);
  }

  frame(p:Point & { y:number },floor:number,dt:number,menu:boolean,height=2.27,facing=Math.PI,travelling=false) {
    if(this.first||menu) this.transferFrom=undefined;
    if(this.transferFrom) {
      this.transferTime+=dt;
      const mix=T.MathUtils.smoothstep(this.transferTime,0,.36);
      const from=this.transferFrom;
      p={x:T.MathUtils.lerp(from.x,p.x,mix),y:T.MathUtils.lerp(from.y,p.y,mix),z:T.MathUtils.lerp(from.z,p.z,mix)};
      floor=T.MathUtils.lerp(this.ground(from),floor,mix);
      if(mix===1) this.transferFrom=undefined;
    }
    const portrait=this.size.h>this.size.w;
    let fov=menu?(portrait?49:46):(portrait?53:50);
    if(menu) {
      this.destination.set(p.x+2.9,floor+(portrait?4.05:3.35),p.z+(portrait?9.1:7.8));
      this.body.set(p.x,p.y+height*.59,p.z);
      this.arm.subVectors(this.destination,this.body);
      const distance=this.arm.length();
      const solid=this.obstacles?.clearance(this.body,this.destination)??distance;
      const foliage=this.obstacles?.firstFoliage(this.body,this.destination)??distance;
      const clear=foliage>height*1.9&&foliage<distance?Math.min(solid,foliage-.31):solid;
      const scale=Math.max(.2,clear/distance);
      this.destination.copy(this.body).addScaledVector(this.arm,scale);
      this.target.set(p.x+(portrait?.16:-3.06)*scale,floor+(portrait?.31:1.25),p.z-2.7*scale);
      this.camera.position.lerp(this.destination,this.first?1:1-Math.exp(-dt*4.4));
      this.obstacles?.updateFading(this.body,this.camera.position,height*.19,dt);
    } else fov+=this.follow(p,floor,dt,portrait,height,facing,travelling);
    if(this.camera.fov!==fov) {
      this.camera.fov=fov;
      this.camera.updateProjectionMatrix();
    }
    this.focus.lerp(this.target,this.first?1:1-Math.exp(-dt*8));
    if(!menu) {
      this.focus.x=this.target.x;
      this.focus.z=this.target.z;
    }
    this.camera.lookAt(this.focus);
    this.first=false;
    this.sun.position.set(p.x-8,floor+14,p.z+6);
    this.sun.target.position.set(p.x,floor,p.z);
    this.renderer.render(this.scene,this.camera);
  }

  cinematic(eye:T.Vector3,focus:T.Vector3,dt:number,cut:boolean) {
    const distance=focus.distanceTo(eye);
    const clear=this.obstacles?.clearance(focus,eye)??distance;
    this.destination.copy(focus).lerp(eye,Math.max(.27,clear/Math.max(.01,distance)));
    this.camera.position.lerp(this.destination,cut?1:1-Math.exp(-dt*3.8));
    this.focus.lerp(focus,cut?1:1-Math.exp(-dt*6));
    if(this.camera.fov!==48) { this.camera.fov=48;this.camera.updateProjectionMatrix(); }
    this.camera.lookAt(this.focus);
    this.obstacles?.updateFading(this.focus,this.camera.position,1,dt);
    this.sun.position.set(focus.x-8,focus.y+14,focus.z+6);
    this.sun.target.position.copy(focus);
    this.renderer.render(this.scene,this.camera);
  }

  dispose() {
    this.viewportObserver.disconnect();
    this.viewportEvents.abort();
    cancelAnimationFrame(this.viewportFrame);
    this.renderer.dispose();
  }
}
