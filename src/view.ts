import * as T from 'three';
import { clay, leavesMaterial } from './art';
import type { Point } from './level';
import type { Quality } from './persistence';

type Preset=Exclude<Quality,'auto'>;
const presets = {
  low:{ dpr:.68, shadow:0 },
  medium:{ dpr:1.25, shadow:512 },
  high:{ dpr:1.75, shadow:1024 }
};
export class View {
  readonly scene=new T.Scene();
  readonly camera=new T.PerspectiveCamera(44,1,.15,156);
  readonly renderer:T.WebGLRenderer;
  private readonly focus=new T.Vector3();
  private readonly destination=new T.Vector3();
  private readonly target=new T.Vector3();
  private readonly sun=new T.DirectionalLight(0xffedca,2.13);
  private requested:Quality='auto';
  private selected:Preset='medium';
  private samples:number[]=[];
  private size={w:1,h:1};
  private first=true;
  private readonly cutOrigin=new T.Vector3();
  private readonly cutTarget=new T.Vector3();

  constructor(canvas:HTMLCanvasElement) {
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
    this.resize();
    window.addEventListener('resize',()=>this.resize());
    this.fadeScenery();
  }

  private fadeScenery() {
    const clearSightline:typeof clay.onBeforeCompile=shader=>{
      shader.uniforms.nyetEye={value:this.cutOrigin};
      shader.uniforms.nyetFocus={value:this.cutTarget};
      shader.vertexShader='varying vec3 nyetWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',
        `#include <project_vertex>
        vec4 nyetPosition=vec4(transformed,1.0);
        #ifdef USE_INSTANCING
          nyetPosition=instanceMatrix*nyetPosition;
        #endif
        nyetWorld=(modelMatrix*nyetPosition).xyz;`);
      shader.fragmentShader='uniform vec3 nyetEye;\nuniform vec3 nyetFocus;\nvarying vec3 nyetWorld;\n'+
        shader.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
        vec3 ray=nyetFocus-nyetEye;
        float d=dot(nyetWorld-nyetEye,ray)/max(dot(ray,ray),.001);
        float radial=length(nyetWorld-(nyetEye+ray*d));
        float radius=mix(2.7,1.02,clamp(d,0.0,1.0));
        float feather=smoothstep(radius-.13,radius,radial);
        if(d>-.07 && d<.925 && nyetWorld.y>1.45 && feather<fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)) discard;`);
    };
    clay.onBeforeCompile=clearSightline;
    leavesMaterial.onBeforeCompile=clearSightline;
  }

  private resize() {
    const rect=this.renderer.domElement.getBoundingClientRect();
    this.size={w:Math.max(1,rect.width),h:Math.max(1,rect.height)};
    this.camera.aspect=this.size.w/this.size.h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.size.w,this.size.h,false);
  }

  setQuality(quality:Quality) {
    this.requested=quality;
    this.samples=[];
    this.configure(quality==='auto' ? 'medium':quality);
  }

  private configure(level:Preset) {
    this.selected=level;
    const preset=presets[level];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,preset.dpr));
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
  snap() { this.first=true; }

  frame(p:Point & { y:number },floor:number,dt:number,menu:boolean) {
    const portrait=this.size.h>this.size.w;
    this.camera.fov=menu?(portrait?49:46):(portrait?49:43);
    if(menu) {
      this.destination.set(p.x+2.9,floor+(portrait?4.05:3.35),p.z+(portrait?9.1:7.8));
      this.target.set(p.x+(portrait?.16:-3.06),floor+(portrait?.31:1.25),p.z-2.7);
    } else {
      this.destination.set(p.x,floor+(portrait?13.2:10.2),p.z+(portrait?11.5:11.3));
      this.target.set(p.x,floor+.83,p.z-(portrait?2.4:2.8));
    }
    const blend=this.first?1:1-Math.exp(-dt*(menu?4.4:8));
    this.camera.position.lerp(this.destination,blend);
    this.focus.lerp(this.target,blend);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.focus);
    this.cutOrigin.copy(this.camera.position);
    this.cutTarget.set(p.x,p.y+1.2,p.z);
    this.first=false;
    this.sun.position.set(p.x-8,floor+14,p.z+6);
    this.sun.target.position.set(p.x,floor,p.z);
    this.renderer.render(this.scene,this.camera);
  }

  dispose() { this.renderer.dispose(); }
}
