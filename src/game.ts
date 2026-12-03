import * as T from 'three';
import { Audio } from './audio';
import { Character, loadMonkey } from './character';
import { Input, onWorldTap } from './input';
import { Destination } from './destination';
import { SpokenMotion } from './voice';
import { VoiceCommandManager } from './voice/manager';
import type { VoiceState } from './voice/manager';
import type { VoiceCommand } from './voice';
import { PickupEffects } from './effects';
import { bananas, chest, distance, point, spawn, totalBananas, zoneAt, zones } from './level';
import type { BananaSpec, Point } from './level';
import { Navigation } from './navigation';
import { Adventure, defaults, newProgress, SaveSystem } from './persistence';
import type { Progress, Settings } from './persistence';
import { ground, PlayerMotion } from './physics';
import { makeCollision } from './scenery-data';
import { UI, voiceProblems } from './ui';
import type { Screen } from './ui';
import { View } from './view';
import { World } from './world';

const chestReach=2.5;
function storage() {
  try {return window.localStorage;} catch { return null; }
}
export class Game {
  private map=makeCollision();
  private readonly destination=new Destination(p=>this.map.valid(p));
  private readonly spokenMotion=new SpokenMotion();
  private readonly speech:VoiceCommandManager;
  private speechPhase:VoiceState['phase']='idle';
  private destinationRing?:T.Mesh;
  private voiceJump=false;
  private voiceMoving=false;
  private save=new SaveSystem(storage(),p=>this.map.valid(p));
  private settings=this.save.settings();
  private player=new PlayerMotion(this.map);
  private adventure=new Adventure(newProgress());
  private state:Screen='loading';
  private panelReturn:Screen='menu';
  private screenBeforeConfirm:Screen='menu';
  private view?:View;
  private world?:World;
  private character?:Character;
  private readonly ui:UI;
  private readonly audio:Audio;
  private readonly input:Input;
  private nav?:Navigation;
  private hint?:{ target:Point; points:Point[] };
  private arrow?:T.Group;
  private readonly effects=new PickupEffects();
  private chestTutorialUntil=0;
  private time=0;
  private activeTime=0;
  private moved=0;
  private chestNearby=false;
  private chestTutored=false;
  private celebrationUntil=0;
  private frameStamp=0;
  private frames=0;
  private seconds=0;
  private loop=0;
  private soundRestore={music:true,effects:true};

  constructor(root:HTMLElement) {
    this.ui=new UI(root,()=>this.settings,a=>this.command(a),(key,value)=>this.change(key,value));
    this.audio=new Audio(()=>this.settings,()=>!this.speech?.busy&&(this.state==='menu'||this.state==='game'||this.state==='victory'));
    this.input=new Input(this.ui.joystick,this.ui.knob,this.ui.controlRoot,()=>this.state==='game',a=>this.command(a));
    this.input.deadZone=this.settings.deadZone;
    this.speech=new VoiceCommandManager(status=>this.speechStatus(status),command=>this.spoken(command));
    onWorldTap(this.ui.canvas,()=>this.state==='game',(x,y)=>this.selectDestination(x,y));
    window.addEventListener('blur',()=>this.cancelAutomation(true));
    screen.orientation?.addEventListener('change',()=>this.cancelAutomation(true));
    window.addEventListener('orientationchange',()=>this.cancelAutomation(true));
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){this.cancelAutomation(true);this.persist();this.audio.suspend();}
      else {this.frameStamp=0; if(this.state==='game'||this.state==='menu') this.audio.resume();}
    });
    window.addEventListener('pagehide',event=>{
      this.cancelAutomation(true);
      this.persist();
      if(!event.persisted) {
        cancelAnimationFrame(this.loop);
        this.view?.dispose();
      }
    });
    this.ui.canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault(); this.persist(); this.fail('contextError');
    });
    if(new URLSearchParams(location.search).has('qa')) Object.assign(window,{
      nyetProject:(x:number,z:number,offset=0)=>this.view?.project(x,ground(point(x,z))+offset,z),
      nyetQA:()=>({
      position:{...this.player.position}, velocity:{...this.player.velocity}, grounded:this.player.grounded,
      screen:this.state, collected:[...this.adventure.ids], checkpoints:[...this.adventure.progress.visited],
      actualMonkey:!!this.character, victory:this.adventure.progress.victory,
      fps:this.seconds?this.frames/this.seconds:0, drawCalls:this.view?.renderer.info.render.calls,
      triangles:this.view?.renderer.info.render.triangles, quality:this.view?.low?'low':'standard',
      hint:this.hint?.points.map(p=>({...p}))??[],
      destination:this.destination.target?{...this.destination.target}:null,
      voiceMoving:this.voiceMoving, listening:this.speech.busy,
      clips:this.character?.clips??[], clip:this.character?.animation.clip,
      playbackRate:this.character?.animation.rate, limbPose:this.character?.limbPose,
      projectedHeight:this.character&&this.view?
        this.view.project(this.player.position.x,this.player.position.y,this.player.position.z).y-
        this.view.project(this.player.position.x,this.player.position.y+this.character.height,this.player.position.z).y:0
    })});
  }

  async start() {
    this.show('loading');
    try { this.view ??=new View(this.ui.canvas); }
    catch { this.fail('webglError'); return; }
    try {
      const gltf=await loadMonkey(value=>{ if(this.state==='loading') this.ui.loading(value); });
      if(this.state!=='loading') return;
      this.ui.loading(.9);
      await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
      this.character=new Character(gltf);
      this.world=new World();
      this.arrow=this.makeArrow();
      this.destinationRing=this.makeDestinationRing();
      this.view.scene.add(this.world.root,this.character.root,this.arrow,this.effects.mesh,this.destinationRing);
      this.view.setDistance(this.settings.camera);
      this.view.setQuality(this.settings.quality);
      this.world.language(this.settings.language);
      this.player.setPosition(spawn);
      const floor=ground(spawn);
      this.character.update(this.player,floor,0,true,false);
      this.world.update(0,spawn,this.adventure.ids,false,this.view.low);
      this.view.frame(this.player.position,floor,0,true);
      this.ui.loading(1);
      this.show('menu');
      this.loop=requestAnimationFrame(this.frame);
    } catch(error) {
      console.warn('NYET could not load the jungle',error);
      this.fail('loadError');
    }
  }

  private fail(key:'loadError'|'webglError'|'contextError') {
    cancelAnimationFrame(this.loop);
    this.cancelAutomation(true);
    this.state='error';
    this.input.reset();
    this.ui.failure(key);
  }
  private show(screen:Screen) {
    this.cancelAutomation(true);
    this.state=screen;
    this.input.reset();
    this.ui.show(screen,!!this.save.read());
  }
  private persist() {
    if(!['game','pause','victory'].includes(this.state) && this.panelReturn!=='pause' && this.screenBeforeConfirm!=='pause') return;
    if(!this.adventure.progress.checkpoint && this.adventure.ids.size===0) return;
    this.adventure.progress.position={...this.player.safe};
    this.save.write(this.adventure.progress);
  }
  private launch(progress:Progress) {
    this.adventure=new Adventure(progress);
    this.player.setPosition(progress.position);
    this.player.facing=Math.PI;
    this.view?.snap();
    this.frames=this.seconds=this.activeTime=this.moved=this.celebrationUntil=0;
    this.chestNearby=false;
    this.chestTutorialUntil=0;
    this.chestTutored=progress.victory;
    this.hint=undefined;
    this.panelReturn='menu';
    this.screenBeforeConfirm='menu';
    this.ui.clearToast();
    this.ui.teach(undefined);
    this.show('game');
  }
  private command(action:string) {
    if(action==='retry') { location.reload(); return; }
    this.audio.start();
    if(action!=='voiceListen') this.audio.cue('click');
    switch(action) {
      case 'pause':
        if(this.state==='game') { this.persist(); this.show('pause'); }
        else if(this.state==='pause') this.show('game');
        else if(['settings','how','confirm'].includes(this.state)) this.command('back');
        break;
      case 'resume': case 'explore': this.ui.clearToast(); this.show('game'); break;
      case 'menu':
        this.persist();
        this.player.setPosition(spawn);
        this.view?.snap();
        this.panelReturn='menu';
        this.screenBeforeConfirm='menu';
        this.show('menu');
        break;
      case 'continue': this.launch(this.save.read()??newProgress()); break;
      case 'new': case 'again': case 'restart':
        if (this.state==='game') { this.persist(); this.screenBeforeConfirm='pause'; }
        else this.screenBeforeConfirm=this.state;
        if(this.save.read()) this.show('confirm'); else this.launch(newProgress());
        break;
      case 'confirm': this.save.clear(); this.launch(newProgress()); break;
      case 'settings': case 'how':
        this.panelReturn=this.state;
        this.show(action);
        if(action==='settings') void this.speech.refresh();
        break;
      case 'back': this.show(this.state==='confirm'?this.screenBeforeConfirm:this.panelReturn); break;
      case 'hint': this.showHint(); break;
      case 'stopMotion': this.cancelAutomation(); this.player.stop(); break;
      case 'voiceListen':
        if(this.settings.voice && this.state==='game') {
          if(this.speech.busy) this.speech.cancel();
          else void this.speech.start(this.settings.speechLanguage,this.settings.voiceEngine);
        }
        break;
      case 'voiceDownload':
        if(this.settings.voice&&this.settings.voiceEngine!=='browser') void this.speech.download();
        break;
      case 'voiceBrowserPack':
        if(this.settings.voice) void this.speech.installBrowser(this.settings.speechLanguage);
        break;
      case 'voiceCancel':
        this.speech.cancel();
        this.speech.cancelDownload();
        this.speech.dismiss();
        break;
      case 'voiceRemove': void this.speech.remove(); break;
      case 'sound': {
        const enabled=this.settings.music||this.settings.effects;
        if(enabled) {
          this.soundRestore={music:this.settings.music,effects:this.settings.effects};
          this.settings={...this.settings,music:false,effects:false};
        } else this.settings={...this.settings,...this.soundRestore};
        this.save.writeSettings(this.settings);
        this.ui.settingsChanged(false);
        break;
      }
      case 'fullscreen':
        if(document.fullscreenElement) void document.exitFullscreen().catch(()=>{});
        else void document.documentElement.requestFullscreen?.().catch(()=>{});
        break;
    }
  }

  private change(key:keyof Settings,value:string) {
    switch(key) {
      case 'music': case 'effects': case 'leftHanded': case 'tapMove': case 'voice':
        this.settings[key]=value==='true';
        if(!this.settings[key]&&(key==='tapMove'||key==='voice')) this.cancelAutomation(true);
        if(key==='voice') {
          if(!this.settings.voice) {
            this.speech.cancelDownload();
            this.speech.dismiss();
          } else void this.speech.refresh();
        }
        break;
      case 'camera':
        this.settings.camera=value==='close'||value==='wide'?value:'normal';
        this.view?.setDistance(this.settings.camera);
        break;
      case 'voiceEngine':
        this.settings.voiceEngine=value==='browser'||value==='whisper'?value:'auto';
        this.cancelAutomation(true);
        if(this.settings.voiceEngine==='browser') this.speech.cancelDownload();
        this.speech.dismiss();
        void this.speech.refresh();
        break;
      case 'speechLanguage':
        this.settings.speechLanguage=value==='en-US'?'en-US':'ms-MY';
        this.cancelAutomation(true);
        break;
      case 'opacity': this.settings.opacity=Number(value)||defaults.opacity; break;
      case 'deadZone': this.settings.deadZone=Number(value)||defaults.deadZone; this.input.deadZone=this.settings.deadZone; break;
      case 'language': this.settings.language=value==='ms'?'ms':'en'; break;
      case 'controls': this.settings.controls=value==='buttons'?'buttons':'joystick'; break;
      case 'size': this.settings.size=value==='small'||value==='large'?value:'medium'; break;
      case 'quality': this.settings.quality=value==='low'||value==='medium'||value==='high'?value:'auto'; break;
    }
    this.save.writeSettings(this.settings);
    if(key==='quality') this.view?.setQuality(this.settings.quality);
    if(key==='language') this.world?.language(this.settings.language);
    this.ui.settingsChanged(key==='language');
  }

  private cancelAutomation(resetVoice=false) {
    this.destination.cancel();
    if(resetVoice) {
      this.spokenMotion.reset();
      this.player.stop();
    }
    else this.spokenMotion.stop();
    this.speech.cancel();
    this.voiceJump=this.voiceMoving=false;
    this.ui.automatic(false);
  }

  private selectDestination(x:number,y:number) {
    if(!this.settings.tapMove||!this.world||!this.view) return;
    const items=[...this.world.collectibles.values()].filter(item=>item.visible);
    const selected=this.view.pick(x,y,this.world.terrain,items);
    this.cancelAutomation();
    if(!selected || !this.destination.start(this.player.position,point(selected.x,selected.z))) {
      this.ui.toast('blockedDestination',undefined,1750);
      return;
    }
    this.ui.automatic(true);
  }

  private speechStatus(state:VoiceState) {
    const phase=state.phase;
    const previous=this.speechPhase;
    this.speechPhase=phase;
    this.ui.voiceState(state);
    this.ui.listening(phase==='listening');
    if(this.state!=='game'||phase===previous) return;
    if(phase==='idle'&&(previous==='listening'||previous==='processing')) this.ui.clearToast();
    if(phase==='listening') this.ui.toast('voiceListening',undefined,3600);
    if(phase==='processing') this.ui.toast('voiceProcessing',undefined,16000);
    if(phase==='ready') this.ui.toast('voiceReady',undefined,2600);
    if(phase==='problem'&&state.problem) this.ui.toast(voiceProblems[state.problem],undefined,3200);
  }

  private spoken(command:VoiceCommand|null) {
    if(this.state!=='game'||!this.settings.voice||document.hidden) return;
    if(!command) {this.ui.toast('voiceUnknown',undefined,2500);return;}
    this.cancelAutomation();
    this.ui.toast('voiceAccepted',undefined,1600);
    switch(command) {
      case 'help': this.showHint(); break;
      case 'jump': this.voiceJump=true; break;
      case 'stop': this.player.stop(); break;
      case 'turn': this.player.stop(); this.player.facing+=Math.PI; break;
      default: this.spokenMotion.start(command,performance.now()); this.ui.automatic(true); break;
    }
  }

  private makeDestinationRing() {
    const ring=new T.Mesh(new T.RingGeometry(.35,.53,32),new T.MeshBasicMaterial({
      color:0xffe480,transparent:true,opacity:.88,side:T.DoubleSide,depthWrite:false
    }));
    ring.rotation.x=-Math.PI/2;
    ring.visible=false;
    return ring;
  }

  private showHint() {
    if(this.state!=='game') return;
    if(this.adventure.progress.victory) { this.ui.toast('hintDone'); return; }
    this.nav??=new Navigation(p=>this.map.valid(p));
    const targets=bananas.filter(b=>!this.adventure.ids.has(b.id));
    const route=this.nav.path<Point>(this.player.position,targets.length?targets:[chest]);
    if(!route){ this.ui.toast('hintUnavailable');return; }
    this.hint=route;
    if(!targets.length) this.ui.toast('hintChest');
    else this.ui.toast('hintZone',{zone:this.ui.t((route.target as BananaSpec).zone)});
  }

  private makeArrow() {
    const shape=new T.Shape();
    shape.moveTo(-.25,-.55);shape.lineTo(.25,-.55);shape.lineTo(.25,.05);
    shape.lineTo(.56,.05);shape.lineTo(0,.66);shape.lineTo(-.56,.05);shape.lineTo(-.25,.05);shape.closePath();
    const symbol=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshBasicMaterial({color:0xfff0a0,side:T.DoubleSide,depthTest:false}));
    symbol.rotation.x=Math.PI/2;
    symbol.renderOrder=6;
    const marker=new T.Group();
    marker.add(symbol);
    marker.visible=false;
    return marker;
  }

  private step(dt:number) {
    this.activeTime+=dt;
    const input=this.input.sample();
    if(input.manual) this.cancelAutomation();
    const voice=this.spokenMotion.sample(performance.now());
    if(this.voiceMoving && !voice && !input.manual) this.player.stop();
    this.voiceMoving=!!voice;
    const move=input.manual?input.move:voice??this.destination.sample(this.player.position,dt)??input.move;
    const jump=input.jump||this.voiceJump;
    this.voiceJump=false;
    this.ui.automatic(!!this.destination.target||this.voiceMoving);
    this.moved+=Math.hypot(move.x,move.z)*dt;
    const effect=this.player.update(dt,move,jump);
    if(effect.jumped) this.audio.cue('jump');
    if(effect.landed) this.audio.cue('land');
    const p=this.player.position;
    const zone=zoneAt(p);
    for(const collect of this.adventure.collectNear(p)) {
      if(this.hint?.target===collect) this.hint=undefined;
      this.audio.cue('collect');
      this.effects.pickup(collect,this.view?.low??false);
      const region=zones.find(item=>item.id===collect.zone)!;
      if(this.adventure.zoneCount(collect.zone)===region.mainBananas+region.bonusBananas) {
        this.audio.cue('zone');
        this.ui.toast('zoneDone',{zone:this.ui.t(collect.zone)});
        this.celebrationUntil=this.time+1.12;
      }
      this.persist();
    }
    for(const item of zones) {
      if(distance(p,item.checkpoint)<3.7 && this.adventure.checkpoint(item.id)) {
        this.persist();
        this.audio.cue('checkpoint');
        this.ui.toast('checkpoint',undefined,2000);
      }
    }
    const count=totalBananas-this.adventure.remaining;
    this.ui.location(zone.id,count,this.adventure.zoneCount(zone.id),zone.mainBananas+zone.bonusBananas);
    if(this.activeTime<23 && !this.adventure.progress.victory) {
      this.ui.teach(this.moved<.7?'tutorialMove':count===0?'tutorialCollect':
        this.activeTime<12?'tutorialJump':'tutorialPath');
    } else if(zone.id==='village' && !this.chestTutored) {
      this.chestTutorialUntil=this.activeTime+5.5;
      this.chestTutored=true;
      this.ui.teach('tutorialChest');
    }
    else this.ui.teach(this.activeTime<this.chestTutorialUntil?'tutorialChest':undefined);
    const nearby=distance(p,chest)<chestReach;
    if(nearby && this.adventure.win()) {
      this.hint=undefined;
      this.celebrationUntil=this.time+3.4;
      this.audio.cue('open');
      this.audio.cue('victory');
      this.persist();
      this.ui.burst();
      this.show('victory');
    } else if(nearby && !this.chestNearby && this.adventure.remaining>0) {
      this.ui.toast('locked',{count:this.adventure.remaining},5800);
    }
    this.chestNearby=nearby;
    if(this.hint && this.hint.points.length>1 && distance(p,this.hint.points[0])<.92) this.hint.points.shift();
  }

  private frame=(stamp:number)=>{
    this.loop=requestAnimationFrame(this.frame);
    if(document.hidden || !this.character || !this.view || !this.world) { this.frameStamp=0; return; }
    const delta=this.frameStamp?(stamp-this.frameStamp)/1000:1/60;
    const dt=Math.min(.25,delta);
    this.frameStamp=stamp;
    this.time+=Math.min(.08,dt);
    if(this.state==='game') {
      this.frames++;
      this.seconds+=delta;
      this.view.measure(delta);
      this.step(dt);
    }
    const p=this.player.position;
    const floor=ground(p);
    const menu=this.state==='menu'||(this.state==='how'||this.state==='settings')&&this.panelReturn==='menu';
    this.character.update(this.player,floor,dt,menu,this.time<this.celebrationUntil);
    const destination=this.destination.target;
    if(this.destinationRing) {
      this.destinationRing.visible=!!destination && this.state==='game';
      if(destination) {
        this.destinationRing.position.set(destination.x,ground(destination)+.085,destination.z);
        this.destinationRing.scale.setScalar(1+Math.sin(this.time*5)*.13);
      }
    }
    this.world.update(this.time,p,this.adventure.ids,this.adventure.progress.victory,this.view.low);
    if(this.arrow) {
      const target=this.hint?.points[0];
      this.arrow.visible=!!target && this.state==='game';
      if(target) {
        const angle=Math.atan2(target.x-p.x,target.z-p.z);
        const offset=Math.min(distance(p,target),2.7);
        this.arrow.position.set(p.x+Math.sin(angle)*offset,floor+.57+Math.sin(this.time*5)*.1,p.z+Math.cos(angle)*offset);
        this.arrow.rotation.y=angle;
      }
    }
    this.effects.update(dt,this.view.camera.quaternion);
    this.view.frame(p,floor,dt,menu,this.character.height,this.player.velocity);
  };

  offlineReady() { this.ui.setOffline(); }
}
