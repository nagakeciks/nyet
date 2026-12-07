import * as T from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { adventures, adventureZone, isWorld, released, worldIds } from './adventures';
import { activities } from './playground-layout';
import type { Activity } from './playground-layout';
import type { PlaygroundWorld } from './playground-world';
import type { WorldId } from './adventures';
import { Audio } from './audio';
import { Character, loadMonkey, loadPlayableNoah } from './character';
import { CharacterParty } from './character-party';
import { otherCharacter } from './character-id';
import type { CharacterId } from './character-id';
import type { Noah } from './characters/noah/noah';
import { MovementReference } from './camera';
import { Cinematic } from './cinematic';
import { babies, familySpot } from './dinosaur-land';
import { DinosaurRescue } from './dinosaur-rescue';
import type { DinosaurWorld } from './dinosaur-world';
import { Destination } from './destination';
import { PickupEffects } from './effects';
import { disposeScenery } from './environment';
import { stripeById } from './island';
import { adventureText } from './locale';
import type { Environment } from './environment';
import { Input, onWorldTap } from './input';
import type { MovementSource } from './input';
import { distance, point } from './level';
import type { BananaSpec, Point } from './level';
import { Navigation, walkLine } from './navigation';
import { LandscapeGate } from './orientation';
import { Adventure, defaults, newProgress, SaveSystem } from './persistence';
import type { Progress, Settings } from './persistence';
import { noahSpawn } from './playground-layout';
import { StoryScene } from './story-scene';
import { UI } from './ui';
import type { Screen } from './ui';
import { View } from './view';
import { retainUpdateView } from './pwa';
import type { AppStatus, Pwa, UpdateRestore } from './pwa';

function storage() { try {return window.localStorage;} catch {return null;} }
export class Game {
  private readonly maps={jungle:adventures.jungle.collision(),beach:adventures.beach.collision(),island:adventures.island.collision(),dinosaur:adventures.dinosaur.collision(),playground:adventures.playground.collision()};
  private worldId:WorldId='jungle';
  private get definition() { return adventures[this.worldId]; }
  private get map() { return this.maps[this.worldId]; }
  private readonly save=new SaveSystem(storage(),(p,id)=>this.maps[id].valid(p));
  private settings=this.save.settings();
  private readonly party=new CharacterParty(this.map);
  private get player() { return this.party.player; }
  private get character() { return this.party.activeActor; }
  private readonly destination=new Destination(p=>this.map.valid(p));
  private readonly movementFrame=new MovementReference();
  private readonly effects=new PickupEffects();
  private adventure=new Adventure(newProgress());
  private state:Screen='loading';
  private panelReturn:Screen='menu';
  private mapReturn:Screen='menu';
  private screenBeforeConfirm:Screen='menu';
  private restartWorld:WorldId='jungle';
  private view?:View;
  private world?:Environment;
  private dinosaur?:DinosaurWorld;
  private playground?:PlaygroundWorld;
  private playCamera=false;
  private rescue?:DinosaurRescue;
  private model?:GLTF;
  private settingWorld=false;
  private choosingWorld?:WorldId;
  private transferring=false;
  private cycling=false;
  private mountRetry=0;
  private storyScene?:StoryScene;
  private cinematic?:Cinematic;
  private gameplayYaw=0;
  private readonly ui:UI;
  private readonly audio:Audio;
  private readonly input:Input;
  private readonly landscape:LandscapeGate;
  private readonly resetWorldPointer:()=>void;
  private mapOpen=false;
  private noah?:Noah;
  private noahOwner?:Environment;
  private orientationBlocked=false;
  private nav?:Navigation;
  private hint?:{target:Point;points:Point[]};
  private destinationRing?:T.Mesh;
  private time=0;
  private activeTime=0;
  private moved=0;
  private endingNearby=false;
  private celebrationUntil=0;
  private frameStamp=0;
  private frames=0;
  private seconds=0;
  private loop=0;
  private cameraTravel=false;
  private movementSource:MovementSource='none';
  private pwa?:Pwa;
  private updateHeld=false;
  private settingsDirty=false;
  private installReturn:Screen='menu';
  private soundRestore={music:true,effects:true};

  constructor(private root:HTMLElement) {
    this.ui=new UI(root,()=>this.settings,a=>this.command(a),(key,value)=>this.change(key,value));
    this.audio=new Audio(()=>this.settings,()=>!this.orientationBlocked&&!this.mapOpen&&['menu','game','story','victory'].includes(this.state));
    this.input=new Input(this.ui.joystick,this.ui.knob,this.ui.controlRoot,()=>this.canMove(),a=>this.command(a));
    this.input.deadZone=this.settings.deadZone;
    this.landscape=new LandscapeGate(()=>this.syncOrientation());
    this.resetWorldPointer=onWorldTap(this.ui.canvas,()=>this.canMove(),(x,y)=>this.selectDestination(x,y),delta=>{
      if(!this.playground?.cameraActive&&this.settings.cameraDrag&&this.movementSource==='none'&&!this.destination.target&&this.player.grounded&&
        Math.hypot(this.player.velocity.x,this.player.velocity.z)<.18) this.view?.drag(delta);
    });
    this.syncOrientation();
    window.addEventListener('blur',()=>{
      this.resetWorldPointer();
      if(this.state==='game') this.cancelAutomation(true);
    });
    document.addEventListener('visibilitychange',()=>{
      this.frameStamp=0;
      if(document.hidden) {this.input.reset();this.resetWorldPointer();this.cancelAutomation(true);this.persist();this.audio.suspend();}
      else if(!this.orientationBlocked&&!this.mapOpen) this.audio.resume();
    });
    window.addEventListener('pagehide',event=>{
      this.cancelAutomation(true);
      this.persist();
      if(!event.persisted) {
        this.noahOwner=undefined;this.noah?.dispose();this.dinosaur?.dispose();this.playground?.dispose();
        this.storyScene?.dispose();Object.values(this.party.actors??{}).forEach(actor=>actor.dispose());
        cancelAnimationFrame(this.loop);this.view?.dispose();
      }
    });
    this.ui.canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault();this.persist();this.fail('contextError');
    });
    if(new URLSearchParams(location.search).has('qa')) Object.assign(window,{
      nyetProject:(x:number,z:number,offset=0)=>this.view?.project(x,this.map.height(point(x,z))+offset,z),
      nyetQA:()=>({
        world:this.worldId,position:{...this.player.position},velocity:{...this.player.velocity},grounded:this.player.grounded,
        activeCharacter:this.party.selected,transferring:this.transferring,landed:this.player.landed,
        buddyPosition:this.buddyPosition,buddyAnimation:this.party.buddyActor?.animationStatus,
        avatars:this.party.actors&&Object.fromEntries(Object.entries(this.party.actors).map(([id,actor])=>[id,actor.root.visible])),
        screen:this.state,collected:[...this.adventure.ids],checkpoints:[...this.adventure.progress.visited],
        dinosaurs:this.rescue?.actors.map(baby=>({id:baby.spec.id,family:baby.spec.family,position:point(baby.position.x,baby.position.z),
          state:baby.state,speed:baby.speed}))??[],dinosaurModels:this.dinosaur?.models.clips??[],
        herds:this.rescue?.herds.mothers.map(({family,position,facing,active,waiting,target,visits,waits,catches,recoveries})=>
          ({family,position,facing,active,waiting,target,visits,waits,catches,recoveries}))??[],
        playground:this.playground?{activity:this.playground.play.selected??null,phase:this.playground.play.phase,time:this.playground.play.time,
          elapsed:this.playground.play.elapsed,angles:this.playground.play.angles,poses:this.playground.play.poses,
          slides:[...this.playground.play.slides],noah:this.playground.play.noahPosition,clip:this.playground.noah.clip,
          clips:this.playground.noah.clips,bubbles:this.playground.bubbleStats}:null,
        actualMonkey:!!this.party.actors?.nyet,victory:this.adventure.progress.storyComplete===true,
        orientationBlocked:this.orientationBlocked,mapOpen:this.mapOpen,noah:this.noah?.stats,story:this.cinematic?.beat??null,storyTime:this.cinematic?.elapsed??0,
        cast:this.storyScene?.clips??[],props:this.storyScene?.heldProps??[],available:worldIds.filter(released),updateHeld:this.updateHeld,
        fps:this.seconds?this.frames/this.seconds:0,drawCalls:this.view?.renderer.info.render.calls,triangles:this.view?.renderer.info.render.triangles,
        viewport:this.view?.viewportStats,camera:this.view?.cameraStats,movementSource:this.movementSource,facing:this.player.facing,quality:this.view?.low?'low':'standard',
        destinationMarker:this.destinationRing?.visible??false,hint:this.hint?.points.map(p=>({...p}))??[],destination:this.destination.target?{...this.destination.target}:null,
        clips:this.character?.clips??[],clip:this.character?.animation.clip,playbackRate:this.character?.animation.rate,
        limbPose:this.character?.limbPose,animation:this.character?.animationStatus,
        projectedHeight:this.character&&this.view?this.view.project(this.player.position.x,this.player.position.y,this.player.position.z).y-
          this.view.project(this.player.position.x,this.player.position.y+this.character.height,this.player.position.z).y:0
      })
    });
  }

  private canMove() { return this.state==='game'&&!this.orientationBlocked&&!this.mapOpen&&!this.updateHeld&&!this.transferring&&!document.hidden; }
  private syncOrientation() {
    const blocked=this.landscape.blocked;
    this.ui.rotate(blocked);
    if(blocked===this.orientationBlocked) return;
    this.orientationBlocked=blocked;
    this.input.reset();this.resetWorldPointer();this.cancelAutomation(true);this.frameStamp=0;
    if(blocked) {this.persist();this.audio.suspend();}
    else {
      if(!document.hidden&&!this.mapOpen&&!this.updateHeld) this.audio.resume();
      this.pwa?.safePoint();
    }
  }

  async start(pwa:Pwa,restore?:UpdateRestore) {
    this.pwa=pwa;
    this.refreshWorlds();
    this.show('menu');
    this.loop=requestAnimationFrame(this.frame);
    if(!restore||restore.screen==='menu') return;
    if(restore.fromAdventure) {
      if(!await this.openWorld(restore.world)) return;
      this.show(restore.screen==='victory'&&this.adventure.progress.storyComplete?'victory':'pause');
    }
    if(restore.screen==='worlds') {
      this.mapReturn=this.state;
      this.show('worlds');
    }
  }

  appStatus(status:AppStatus) { this.ui.appStatus(status); }
  atUpdatePoint() {
    return !this.updateHeld&&!this.settingWorld&&!this.transferring&&!this.mapOpen&&!this.orientationBlocked&&!this.rescue?.busy&&!this.playground?.play.busy&&
      ['menu','worlds','pause','victory'].includes(this.state);
  }
  async prepareForUpdate(build:string) {
    if(!this.atUpdatePoint()) return false;
    this.updateHeld=true;
    this.input.reset();this.resetWorldPointer();this.cancelAutomation(true);
    this.audio.suspend();
    const screen=this.state as UpdateRestore['screen'];
    const fromAdventure=screen==='pause'||screen==='victory'||screen==='worlds'&&this.mapReturn!=='menu';
    const save=()=>this.updateHeld&&(!fromAdventure||this.persist(true))&&
      this.save.writeSettings(this.settingsDirty?this.settings:this.save.settings())&&
      retainUpdateView({screen,world:this.worldId,fromAdventure},build);
    return navigator.locks?await navigator.locks.request('nyet-save',save):save();
  }
  releaseUpdate() {
    if(!this.updateHeld) return;
    this.updateHeld=false;
    if(!this.orientationBlocked&&!this.mapOpen&&!document.hidden) this.audio.resume();
  }

  private async openWorld(id:WorldId,selected=this.settings.activeCharacterId) {
    if(this.settingWorld||!released(id)||this.updateHeld) return false;
    const previous=this.state;
    this.settingWorld=true;
    try {
      this.show('loading');
      await this.landscape.waitForLandscape();
      if(this.pwa&&!await this.pwa.prepare(id)) {
        this.show(previous);
        this.ui.toast('offlineMissing',undefined,5700);
        return false;
      }
      await this.landscape.waitForLandscape();
      if(!this.view) {
        try { this.view=new View(this.ui.canvas); }
        catch { this.fail('webglError');return false; }
      }
      if(!this.model||!this.party.actors) {
        const [monkey,noah]=await Promise.all([loadMonkey(value=>{if(this.state==='loading') this.ui.loading(value);}),loadPlayableNoah()]);
        await this.landscape.waitForLandscape();
        this.model=monkey;
        this.party.actors={nyet:new Character(monkey),noah:new Character(noah,undefined,'noah')};
        this.destinationRing=this.makeDestinationRing();
        this.view.scene.add(this.party.actors.nyet.root,this.party.actors.noah.root,this.effects.mesh,this.destinationRing);
        this.view.setDistance(this.settings.camera);
        this.view.setMode(this.settings.cameraMode);
        this.view.setQuality(this.settings.quality);
      }
      this.ui.loading(.92);
      if(!this.world||this.worldId!==id) {
        const dinosaur=id==='dinosaur'?await (await import('./dinosaur-world')).DinosaurWorld.load():undefined;
        const {nyet,noah}=this.party.actors;
        const playground=id==='playground'?await (await import('./playground-world')).PlaygroundWorld.load(this.maps.playground,nyet,noah):undefined;
        const next=playground??dinosaur??(id==='island'?new (await import('./island-world')).IslandWorld():
          id==='beach'?new (await import('./beach-world')).BeachWorld():new (await import('./world')).World());
        this.dinosaur?.dispose();
        this.dinosaur=dinosaur;
        this.playground?.dispose();this.playground=playground;this.playCamera=false;
        this.rescue=undefined;
        this.storyScene?.dispose();
        this.noah?.dispose();
        this.noah=undefined;
        this.noahOwner=undefined;
        if(this.world) disposeScenery(this.world.root);
        this.worldId=id;
        this.world=next;
        this.ui.adventureMap.setWorld(this.definition,this.map);
        this.nav=undefined;
        this.storyScene=this.definition.mode==='adventure'?
          new StoryScene(this.definition,this.model,nyet,this.map.height,p=>this.map.valid(p),noah):undefined;
        this.view.scene.add(next.root);
        if(this.storyScene) this.view.scene.add(this.storyScene.root);
        this.view.setObstructions(next.cameraObstacles);
        this.view.setLandscape(id,this.map.height);
      }
      await this.landscape.waitForLandscape();
      this.world.language(this.settings.language);
      this.root.setAttribute('data-world-live','');
      this.setActivePreference(selected);
      this.launch(this.save.enter(id));
      this.refreshWorlds();
      return true;
    } catch(error) {
      console.warn('NYET could not load the world',error);
      this.show(previous);
      this.ui.toast(navigator.onLine?'loadError':'offlineMissing',undefined,5700);
      return false;
    } finally { this.settingWorld=false;this.pwa?.safePoint(); }
  }

  private setupNoah() {
    const owner=this.world,id=this.worldId,map=this.map;
    if(!owner||id==='playground'||this.noahOwner===owner) return;
    this.noahOwner=owner;
    void import('./characters/noah/noah').then(async ({loadNoah,Noah})=>{
      const model=await loadNoah();
      if(this.noahOwner!==owner||this.state==='error') return;
      this.noah=new Noah(model,id,map);
      owner.root.add(this.noah.scene);
      if(this.cycling&&this.adventure.progress.companion?.cycling) this.cycling=this.restoreBike();
    }).catch((error:unknown)=>{
      if(this.noahOwner===owner) this.cycling=false;
      console.warn('NYET could not load Noah’s tricycle',error);
    });
  }

  private get buddyPosition() {
    if(this.playground) return this.playground.play.noahPosition;
    if(this.cycling) return this.noah?.position;
    return this.party.buddy.position;
  }

  private restoreBike() {
    const buddy=this.party.buddy;
    return this.noah?.mount(buddy.position,buddy.facing,this.player.position,this.rescue?.obstacles)??false;
  }

  private setActivePreference(id:CharacterId) {
    if(this.settings.activeCharacterId!==id) {
      this.settings={...this.settings,activeCharacterId:id};
      this.settingsDirty=!this.save.writeSettings(this.settings);
      if(this.settingsDirty) this.ui.toast('saveProblem');
    }
    this.ui.activeCharacter(id);
  }

  private updateMapMarkers() {
    this.ui.adventureMap.update(this.player.position,this.player.facing,this.buddyPosition,this.cycling);
  }

  private switchCharacter() {
    if(!this.canMove()) return;
    if(!this.player.grounded||this.player.landed>0||this.rescue?.busy||this.playground?.play.busy) {
      this.ui.toast('switchBusy');return;
    }
    const rider=this.cycling?this.noah:undefined;
    const bike=rider?.position;
    const target=bike??this.party.buddy.safe;
    const obstacles=this.rescue?.obstacles??[];
    if(!this.map.valid(target)||obstacles.some(o=>distance(target,o)<o.radius+.58)) {
      this.ui.toast('switchBusy');return;
    }
    const from={...this.player.position};
    const far=distance(from,target)>7||!walkLine(from,target,p=>this.map.valid(p));
    this.input.reset();this.resetWorldPointer();this.cancelAutomation(true);
    this.transferring=true;this.cameraTravel=false;this.movementSource='none';
    this.view?.manualControl(false);this.frameStamp=0;
    if(far) this.root.setAttribute('data-character-transfer','');
    const commit=()=>{
      if(bike&&rider) {
        this.party.buddy.setPosition(bike);
        this.party.buddy.facing=rider.roaming.pose.heading;
      }
      this.noah?.park();
      this.cycling=false;
      this.party.switchToBuddy();
      this.playground?.play.setCompanion(this.party.buddy);
      this.setActivePreference(this.party.selected);
      this.rescue?.transferPlayer(this.player.position);
      this.hint=undefined;this.ui.adventureMap.highlight();
      this.endingNearby=distance(this.player.position,this.definition.destination)<2.55;
      const copy=adventureText[this.worldId];
      this.ui.setInteraction(this.endingNearby&&this.adventure.remaining===0?
        this.adventure.progress.storyComplete?'replayStory':copy.interact:undefined);
      this.updateLocation();this.updateMapMarkers();this.persist(true);
      this.mountRetry=.9;
      if(far) this.view?.resumeAt(this.view.yaw);
      else this.view?.transfer(from);
      this.transferring=false;
      this.ui.canvas.focus({preventScroll:true});
      if(far&&this.canMove()) {
        this.frameGameplayEntry();
        this.frameStamp=0;
      }
      this.root.removeAttribute('data-character-transfer');
      this.pwa?.safePoint();
    };
    if(far) window.setTimeout(commit,150);
    else commit();
  }

  private refreshWorlds() {
    this.ui.setWorld(this.worldId,worldIds.map(id=>({
      id,collected:this.save.read(id)?.collected.length??0,completed:this.save.completed(id),available:released(id),saved:!!this.save.read(id)
    })));
  }
  private fail(key:'loadError'|'webglError'|'contextError') {
    cancelAnimationFrame(this.loop);
    this.resetWorldPointer();this.cancelAutomation(true);this.state='error';this.input.reset();this.ui.failure(key);
  }
  private show(screen:Screen) {
    if(this.mapOpen) this.toggleAdventureMap(false);
    this.resetWorldPointer();
    this.cancelAutomation(true);
    this.state=screen;
    this.input.reset();this.movementFrame.reset();this.movementSource='none';
    this.view?.manualControl(false);
    this.ui.show(screen,!!this.save.read(screen==='menu'?this.save.last():this.worldId));
    this.syncOrientation();
    this.pwa?.safePoint();
  }
  private persist(force=false) {
    if(!this.world) return true;
    if(!force&&!['game','pause','story','victory'].includes(this.state)&&this.panelReturn!=='pause'&&
      this.screenBeforeConfirm!=='pause'&&!(this.state==='worlds'&&this.mapReturn!=='menu')) return true;
    this.adventure.progress.position={...this.player.safe};
    this.adventure.progress.character=this.party.selected;
    const buddy=this.buddyPosition;
    if(buddy&&this.map.valid(buddy)) this.adventure.progress.companion={id:otherCharacter(this.party.selected),
      position:point(buddy.x,buddy.z),facing:this.cycling?this.noah?.roaming.pose.heading??Math.PI:this.party.buddy.facing,
      ...(this.cycling?{cycling:true}:{})};
    return this.save.write(this.adventure.progress,this.worldId);
  }
  private launch(progress:Progress) {
    this.cinematic=undefined;this.storyScene?.restore();
    this.adventure=new Adventure(progress,this.definition);
    this.ui.adventureMap.sync(this.adventure.ids);
    this.syncRainbow();
    const id=this.settings.activeCharacterId;
    const saved=progress.companion;
    const cross=progress.character&&progress.character!==id&&saved?.id===id;
    this.playground?.reset();this.playCamera=false;
    this.party.reset(this.map,id,cross?saved.position:progress.position,cross?
      {id:otherCharacter(id),position:progress.position,facing:Math.PI}:saved,this.playground&&noahSpawn);
    this.playground?.play.setCompanion(this.party.buddy);
    this.cycling=!this.playground&&id==='nyet'&&(!saved||saved.cycling===true)&&!cross;
    this.mountRetry=0;
    this.syncPlayground();
    if(this.dinosaur) {
      this.rescue=new DinosaurRescue(this.map,this.player.position,progress.discoveredBabies??[],progress.collected);
      this.syncRescue();
      this.dinosaur.models.frame(this.rescue,this.player.position,this.map.height,0,false);
    }
    this.player.facing=Math.PI;
    this.view?.snap();
    this.frames=this.seconds=this.activeTime=this.moved=this.celebrationUntil=0;
    this.endingNearby=false;this.hint=undefined;this.effects.clear();this.ui.clearConfetti();
    this.panelReturn='menu';this.screenBeforeConfirm='menu';
    this.ui.clearToast();this.ui.teach(undefined);this.ui.setInteraction();
    this.updateLocation();this.show('game');this.frameGameplayEntry();
    if(this.cycling&&this.noah&&saved?.cycling) this.cycling=this.restoreBike();
    this.setupNoah();
  }

  private frameGameplayEntry() {
    if(!this.canMove()||document.hidden||!this.character||!this.view) return;
    const p=this.player.position,floor=this.map.height(p);
    this.frameActors(0,false);
    this.updateMapMarkers();
    this.view.frame(p,floor,0,false,this.character.height,this.player.facing);
  }

  private toggleAdventureMap(open:boolean) {
    if(open===this.mapOpen||open&&!this.canMove()) return;
    this.mapOpen=open;
    this.frameStamp=0;
    this.input.reset();
    this.resetWorldPointer();
    this.cancelAutomation(true);
    this.movementSource='none';
    this.cameraTravel=false;
    this.view?.manualControl(false);
    this.ui.showAdventureMap(open);
    if(open) {this.persist();this.audio.suspend();}
    else if(!this.orientationBlocked&&!document.hidden&&this.state==='game') this.audio.resume();
  }

  private command(action:string) {
    if(this.updateHeld||this.settingWorld||this.transferring) return;
    if(action==='retry') {this.show('menu');return;}
    if(this.orientationBlocked) return;
    if(this.mapOpen) {
      if(action==='closeAdventureMap'||action==='pause') this.toggleAdventureMap(false);
      return;
    }
    if(action==='adventureMap') {this.toggleAdventureMap(true);return;}
    if(action==='install') {
      if(this.pwa?.install()) {this.installReturn=this.state;this.show('install');}
      return;
    }
    if(action==='checkUpdate') {void this.pwa?.check(true);return;}
    if(action.startsWith('download:')) {
      const id=action.slice('download:'.length);
      if(isWorld(id)&&released(id)) {
        if(navigator.onLine) void this.pwa?.download(id);
        else this.ui.toast('offlineMissing');
      }
      return;
    }
    this.audio.start();this.audio.cue('click');
    if(action.startsWith('select:')) {
      const id=action.slice('select:'.length);
      if(this.state==='worlds'&&isWorld(id)&&released(id)) {
        this.choosingWorld=id;this.ui.characterWorld(id);this.show('characters');
      }
      return;
    }
    if(action==='play:nyet'||action==='play:noah') {
      if(this.state==='characters'&&this.choosingWorld) {
        this.landscape.request();void this.openWorld(this.choosingWorld,action==='play:nyet'?'nyet':'noah');
      }
      return;
    }
    switch(action) {
      case 'pause':
        if(this.state==='game') {this.persist();this.show('pause');}
        else if(this.state==='pause') this.show('game');
        else if(['settings','how','confirm','worlds','characters'].includes(this.state)) this.command('back');
        break;
      case 'resume': this.ui.clearToast();this.show('game');break;
      case 'explore':
        this.cinematic=undefined;this.storyScene?.restore();this.view?.resumeAt(this.gameplayYaw);
        this.ui.clearToast();this.show('game');this.frameGameplayEntry();break;
      case 'menu':
        this.persist();this.playground?.reset();this.playCamera=false;this.cinematic=undefined;this.storyScene?.restore();
        this.player.setPosition(this.definition.spawn);this.view?.snap();
        this.panelReturn='menu';this.screenBeforeConfirm='menu';this.refreshWorlds();this.show('menu');
        break;
      case 'worlds':
        this.persist();this.mapReturn=this.state;this.refreshWorlds();this.show('worlds');break;
      case 'continue':
        this.landscape.request();void this.openWorld(this.save.last());break;
      case 'restart':
        this.landscape.request();
        this.restartWorld=this.worldId;
        if(this.state==='game') {this.persist();this.screenBeforeConfirm='pause';}
        else this.screenBeforeConfirm=this.state;
        if(this.save.read(this.restartWorld)) this.show('confirm');
        else void this.openWorld(this.restartWorld);
        break;
      case 'confirm':
        if(this.save.clear(this.restartWorld)) void this.openWorld(this.restartWorld);
        else this.ui.toast('saveProblem');
        break;
      case 'settings': case 'how':
        this.panelReturn=this.state;this.show(action);break;
      case 'back':
        this.show(this.state==='characters'?'worlds':this.state==='confirm'?this.screenBeforeConfirm:this.state==='worlds'?this.mapReturn:this.state==='install'?this.installReturn:this.panelReturn);break;
      case 'switchCharacter': this.switchCharacter();break;
      case 'hint': this.showHint();break;
      case 'stopPlaying': this.playground?.play.stopForManual();this.syncPlayground();break;
      case 'playAgain': {
        const again=this.playground?.play.last;
        if(again) this.selectActivity(again);
        break;
      }
      case 'recenter': this.view?.recenter();break;
      case 'stopMotion': this.cancelAutomation(true);break;
      case 'startStory':
        if(this.state==='game'&&this.endingNearby&&this.adventure.remaining===0) this.startStory();
        break;
      case 'replay':
        if(this.state==='victory'&&this.adventure.progress.storyComplete) this.startStory();
        break;
      case 'skipStory':
        if(this.state==='story'&&this.cinematic) {this.cinematic.skip();this.finishStory();}
        break;
      case 'sound': {
        const enabled=this.settings.music||this.settings.effects;
        if(enabled) {
          this.soundRestore={music:this.settings.music,effects:this.settings.effects};
          this.settings={...this.settings,music:false,effects:false};
        } else this.settings={...this.settings,...this.soundRestore};
        this.settingsDirty=!this.save.writeSettings(this.settings);this.ui.settingsChanged(false);
        break;
      }
      case 'resetMovement':
        this.change('controls',defaults.controls);
        this.input.reset();this.cancelAutomation(true);
        this.ui.settingsChanged(true);
        break;
      case 'fullscreen':
        if(document.fullscreenElement) void document.exitFullscreen().catch(()=>{});
        else void document.documentElement.requestFullscreen?.().catch(()=>{});
        break;
    }
  }
  private change(key:keyof Settings,value:string) {
    switch(key) {
      case 'music':case 'effects':case 'leftHanded':case 'tapMove':case 'cameraDrag':
        this.settings[key]=value==='true';
        if(key==='tapMove'&&!this.settings.tapMove) this.cancelAutomation(true);
        break;
      case 'cameraMode':
        this.settings.cameraMode=value==='fixed'?'fixed':'smart';this.view?.setMode(this.settings.cameraMode);break;
      case 'camera':
        this.settings.camera=value==='close'||value==='wide'?value:'normal';this.view?.setDistance(this.settings.camera);break;
      case 'opacity': this.settings.opacity=Number(value)||defaults.opacity;break;
      case 'deadZone': this.settings.deadZone=Number(value)||defaults.deadZone;this.input.deadZone=this.settings.deadZone;break;
      case 'language': this.settings.language=value==='ms'?'ms':'en';break;
      case 'controls': this.settings.controls=value==='buttons'?'buttons':'joystick';break;
      case 'size': this.settings.size=value==='small'||value==='large'?value:'medium';break;
      case 'quality': this.settings.quality=value==='low'||value==='medium'||value==='high'?value:'auto';break;
    }
    this.settingsDirty=!this.save.writeSettings(this.settings);
    if(key==='quality') this.view?.setQuality(this.settings.quality);
    if(key==='language') this.world?.language(this.settings.language);
    this.ui.settingsChanged(key==='language');
  }

  private cancelAutomation(stop=false) {
    this.destination.cancel();
    if(stop) {this.player.stop();this.movementFrame.reset();}
    this.ui.automatic(false);
  }
  private selectDestination(x:number,y:number) {
    if(!this.world||!this.view) return;
    if(this.playground) {
      if(this.playground.popBubble(x,y,this.view)) {this.audio.cue('bubblePop');return;}
      const hits=[...this.playground.hits.values()];
      const hit=this.view.pickGroup(x,y,this.world.terrain,hits);
      if(hit) {
        const selected=activities.find(id=>this.playground?.hits.get(id)===hit);
        if(selected) this.selectActivity(selected);
        return;
      }
      if(this.playground.play.busy) return;
    }
    if(!this.settings.tapMove) return;
    const items=[...this.world.collectibles.values()].filter(item=>item.visible);
    const selected=this.view.pick(x,y,this.world.terrain,items);
    this.cancelAutomation();
    if(!selected||!this.destination.start(this.player.position,point(selected.x,selected.z))) {
      this.ui.toast('blockedDestination',undefined,1750);return;
    }
    this.ui.automatic(true);
  }
  private makeDestinationRing() {
    const ring=new T.Mesh(new T.RingGeometry(.35,.53,32),new T.MeshBasicMaterial({
      color:0xffe480,transparent:true,opacity:.88,side:T.DoubleSide,depthWrite:false
    }));
    ring.rotation.x=-Math.PI/2;ring.visible=false;return ring;
  }
  private showHint() {
    if(!this.canMove()) return;
    const copy=adventureText[this.worldId];
    if(this.playground) {this.ui.toast('chooseActivity');return;}
    if(this.adventure.progress.storyComplete) {this.ui.toast(copy.done);return;}
    this.nav??=new Navigation(p=>this.map.valid(p));
    const follower=this.rescue?.active[0];
    if(follower) {
      const family=follower.spec.family,target=familySpot(family,follower.spec.slot);
      const route=this.nav.path(this.player.position,[target]);
      if(route) this.hint=route;
      this.ui.toast('dinoMother',{family:this.ui.t(family)});
      return;
    }
    const targets=this.rescue?babies.filter(baby=>!this.rescue!.discoveries.includes(baby.id)):
      this.definition.items.filter(b=>!this.adventure.ids.has(b.id));
    const route=this.nav.path<Point>(this.player.position,targets.length?targets:[this.definition.destination]);
    if(!route) {this.ui.toast('hintUnavailable');return;}
    this.hint=route;
    this.ui.adventureMap.highlight('id' in route.target?String(route.target.id):undefined);
    if(!targets.length) this.ui.toast(copy.goalHint);
    else this.ui.toast(copy.itemHint,{zone:this.ui.t((route.target as BananaSpec).zone)});
  }
  private zoneTotal(id:BananaSpec['zone']) {
    return this.definition.items.filter(item=>item.zone===id).length;
  }
  private updateLocation() {
    const zone=adventureZone(this.definition,this.player.position).id;
    this.ui.location(zone,this.adventure.ids.size,this.adventure.zoneCount(zone),this.zoneTotal(zone));
  }
  private syncRainbow() {
    if(this.worldId!=='island') return;
    const restored=this.adventure.progress.storyComplete===true;
    this.world?.restoreRainbow?.(restored?1:0);
    this.ui.stripeProgress(this.adventure.ids,restored);
  }
  private syncRescue() {
    if(!this.rescue) return;
    this.adventure.progress.discoveredBabies=this.rescue.discoveries;
    this.ui.dinosaurProgress(this.adventure.ids,this.rescue.active.length);
    this.ui.adventureMap.rescue(new Set(this.rescue.discoveries),this.adventure.ids);
    this.ui.adventureMap.familyPositions(this.rescue.herds.mothers);
    this.dinosaur?.setReunited(this.adventure.ids);
    this.dinosaur?.setReady(this.adventure.remaining===0);
  }
  private stepRescue(dt:number,p:Point) {
    const events=this.rescue?.step(dt,p,this.cycling?this.noah?.footprints:[{...this.party.buddy.position,radius:.65}])??[];
    if(!events.length) return;
    for(const event of events) {
      if(event.kind==='wrong-family') {this.ui.toast('dinoWrong',undefined,2300);continue;}
      const name=event.baby.name;
      if(event.kind==='found') {
        this.ui.adventureMap.highlight();
        this.ui.toast('dinoHome',{name,family:this.ui.t(event.baby.family)},4100);
        this.audio.cue('collect');
      } else if(this.adventure.collect(event.baby.id)) {
        this.ui.adventureMap.collect(event.baby.id,this.adventure.remaining);
        this.ui.toast('dinoJoined',{name},3200);
        this.audio.cue('zone');this.celebrationUntil=this.time+.98;
      }
    }
    this.syncRescue();
    if(this.adventure.remaining===0&&events.some(event=>event.kind==='reunited')) {
      this.showHint();this.ui.toast('dinoReady',undefined,5400);
    }
    this.persist();
  }
  private startStory() {
    if(!this.storyScene||this.definition.mode!=='adventure') return;
    if(this.state!=='victory') this.gameplayYaw=this.view?.yaw??0;
    this.storyScene.begin(this.player.position,this.party.selected==='noah'?this.party.buddy.position:undefined);
    this.cinematic=new Cinematic(this.definition.ending);
    this.world?.restoreRainbow?.(0);
    this.hint=undefined;this.ui.adventureMap.highlight();this.ui.story('arrival');this.show('story');this.movementSource='cinematic';
  }
  private finishStory() {
    if(this.state!=='story'||!this.cinematic) return;
    if(this.adventure.win()) this.persist();
    this.syncRainbow();
    this.audio.cue('victory');
    this.refreshWorlds();this.ui.burst();this.show('victory');
  }
  private selectActivity(id:Activity) {
    if(!this.canMove()||!this.playground) return;
    this.cancelAutomation(true);
    if(this.playground.play.choose(id,this.player)) this.audio.cue('click');
    else this.ui.toast('blockedDestination');
    this.syncPlayground();
  }

  private syncPlayground() {
    const play=this.playground?.play;
    this.ui.playgroundStatus(play?.selected,play?.phase,play?.last);
    this.ui.adventureMap.activity(play?.selected);
  }

  private stepCompanion(dt:number) {
    if(this.playground) return;
    const animals=this.rescue?.obstacles??[];
    if(this.party.selected==='nyet'&&this.noah&&!this.cycling) {
      this.mountRetry-=dt;
      if(this.mountRetry<=0) {
        this.mountRetry=1.15;
        this.cycling=this.restoreBike();
      }
    }
    if(this.cycling) this.noah?.update(dt,this.player.position,true,animals);
    else this.party.follow(dt,animals,p=>this.view?.project(p.x,this.map.height(p)+1,p.z).visible??true);
  }

  private frameActors(dt:number,menu:boolean) {
    const active=this.character,buddy=this.party.buddyActor;
    if(!active||!buddy) return;
    const activity=this.playground;
    const placed=activity?.renderRide(this.party.selected,this.state==='game'?dt:0,this.view?.low);
    active.root.visible=!placed?.[active.id]||active.id==='nyet';
    buddy.root.visible=!menu&&!this.cycling&&(!placed?.[buddy.id]||buddy.id==='nyet');
    if(!placed?.[active.id]) active.update(this.player,this.map.height(this.player.position),dt,menu,
      this.time<this.celebrationUntil||(activity?.play.happy??0)>0);
    const motion=this.party.buddy;
    if(buddy.root.visible&&!placed?.[buddy.id]) buddy.update(motion,this.map.height(motion.position),dt,false,(activity?.play.happy??0)>0);
  }

  private step(dt:number) {
    this.activeTime+=dt;
    const input=this.input.sample();
    const play=this.playground?.play;
    if(play?.busy) {
      this.view?.manualControl(input.manual);
      if(input.manual||input.jump) play.stopForManual();
      if(play.busy) {
        const phase=play.phase;
        this.cameraTravel=false;
        this.movementSource='none';
        this.playground?.step(dt,this.player);
        if(phase!==play.phase) {
          if(play.phase==='play'||play.phase==='climb') this.audio.cue('zone');
          if(!play.busy) this.persist();
          this.syncPlayground();
        }
        return;
      }
      this.syncPlayground();
    }
    if(input.manual) this.cancelAutomation();
    this.view?.manualControl(input.manual||!this.player.grounded);
    const manual=this.movementFrame.world(input.move,this.view?.yaw??0);
    const move=input.manual?manual:this.destination.sample(this.player.position,dt)??manual;
    const target=this.destination.target;
    this.ui.automatic(!!target);
    const strength=Math.hypot(move.x,move.z);
    this.movementSource=input.manual?input.source:target?'tap':'none';
    this.cameraTravel=this.movementSource==='tap'&&strength>.06&&!!target&&distance(this.player.position,target)>2.3;
    this.moved+=strength*dt;
    const effect=this.player.update(dt,move,input.jump);
    if(effect.jumped) this.audio.cue('jump');
    if(effect.landed) this.audio.cue('land');
    const p=this.player.position;
    if(play) {play.idle(dt,p);return;}
    this.stepCompanion(dt);
    const copy=adventureText[this.worldId];
    this.stepRescue(dt,p);
    for(const item of this.adventure.collectNear(p)) {
      this.ui.adventureMap.collect(item.id,this.adventure.remaining);
      if(this.hint?.target===item) this.hint=undefined;
      const stripe=stripeById.get(item.id);
      this.audio.cue(stripe?'stripe':'collect');
      this.effects.pickup(item,this.view?.low??false,this.map.height(item),stripe?.colour);
      if(stripe) {
        this.ui.stripeProgress(this.adventure.ids,false);
        this.ui.toast('stripeFound',{colour:this.ui.t(stripe.name)});
        this.celebrationUntil=this.time+.9;
      } else if(this.adventure.zoneCount(item.zone)===this.zoneTotal(item.zone)) {
        this.audio.cue('zone');this.ui.toast(copy.zoneDone,{zone:this.ui.t(item.zone)});
        this.celebrationUntil=this.time+1.12;
      }
      if(this.adventure.remaining===0) {
        this.showHint();
        this.ui.toast(copy.ready,undefined,5400);
      }
      this.persist();
    }
    for(const zone of this.definition.zones) {
      if(distance(p,zone.checkpoint)<3.7&&this.adventure.checkpoint(zone.id)) {
        this.persist();this.audio.cue('checkpoint');
        if(this.worldId!=='island'&&this.worldId!=='dinosaur') this.ui.toast('checkpoint',undefined,2000);
      }
    }
    this.updateLocation();
    if(this.activeTime<21&&!this.adventure.progress.storyComplete) {
      this.ui.teach(this.moved<.7?'tutorialMove':this.worldId==='dinosaur'?this.rescue?.discoveries.length?copy.path:'dinoIntro':
        this.adventure.ids.size===0?copy.collect:this.activeTime<12?'tutorialJump':copy.path);
    } else this.ui.teach(undefined);
    const nearby=distance(p,this.definition.destination)<2.55;
    if(nearby&&!this.endingNearby&&this.adventure.remaining>0)
      this.ui.toast(copy.gate,{count:this.adventure.remaining},5800);
    this.endingNearby=nearby;
    this.ui.setInteraction(nearby&&this.adventure.remaining===0?
      this.adventure.progress.storyComplete?'replayStory':copy.interact:undefined);
    if(this.hint&&this.hint.points.length>1&&distance(p,this.hint.points[0])<.92) this.hint.points.shift();
  }

  private frame=(stamp:number)=>{
    this.loop=requestAnimationFrame(this.frame);
    if(document.hidden||this.updateHeld||this.transferring||this.orientationBlocked||this.mapOpen||!this.character||!this.view||!this.world||this.state==='loading') {
      this.frameStamp=0;return;
    }
    const delta=this.frameStamp?(stamp-this.frameStamp)/1000:1/60;
    const dt=Math.min(.10,delta);
    this.frameStamp=stamp;
    const menu=this.state==='menu'||(this.state==='worlds'||this.state==='characters')&&this.mapReturn==='menu'||
      (this.state==='how'||this.state==='settings')&&this.panelReturn==='menu';
    const running=this.state==='game'||this.state==='story'||menu;
    this.time+=running?dt:0;
    if(this.state==='game') {this.frames++;this.seconds+=delta;this.view.measure(delta);this.step(dt);}
    const p=this.player.position;
    if(this.state==='game') {
      if(this.rescue) this.ui.adventureMap.familyPositions(this.rescue.herds.mothers);
      this.updateMapMarkers();
    } else if(this.noah&&this.state!=='pause') this.noah.scene.visible=false;
    this.world.update(this.time,p,this.adventure.ids,this.view.low);
    if(this.destinationRing) {
      const destination=this.destination.target;
      this.destinationRing.visible=!!destination&&this.state==='game';
      if(destination) {
        this.destinationRing.position.set(destination.x,this.map.height(destination)+.085,destination.z);
        this.destinationRing.scale.setScalar(1+Math.sin(this.time*5)*.13);
      }
    }
    this.effects.update(running?dt:0,this.view.camera.quaternion);
    if(this.cinematic&&this.storyScene&&(this.state==='story'||this.state==='victory'||(this.state==='worlds'||this.state==='characters')&&this.mapReturn==='victory')) {
      if(this.state==='story'&&this.cinematic.advance(dt)) {
        if(this.cinematic.beat==='complete') this.finishStory();
        else {
          this.ui.story(this.cinematic.beat);
          if(this.cinematic.beat==='restoring') this.audio.cue('rainbow');
          else if(['welcome','sharing','building','celebrating'].includes(this.cinematic.beat)) this.audio.cue('zone');
        }
      }
      const beat=this.cinematic.beat;
      this.world.restoreRainbow?.(beat==='restoring'?this.cinematic.fraction:
        ['brightening','celebrating','complete'].includes(beat)?1:0);
      if(this.dinosaur&&this.rescue) {
        const stage=!['arrival','welcome'].includes(beat);
        this.dinosaur.models.frame(this.rescue,p,this.map.height,this.state==='story'?dt:0,this.view.low,
          stage,['familyJoy','celebrating','complete'].includes(beat));
      }
      this.storyScene.update(this.cinematic,this.state==='story'?dt:0);
      this.view.cinematic(this.storyScene.eye,this.storyScene.focus,dt,this.storyScene.changedShot);
      return;
    }
    const animationDt=running?dt:0;
    if(this.dinosaur&&this.rescue) this.dinosaur.models.frame(this.rescue,p,this.map.height,animationDt,this.view.low);
    const floor=this.map.height(p);
    const activity=this.playground;
    this.frameActors(animationDt,menu);
    if(activity?.cameraActive&&!menu) {
      this.playCamera=true;
      this.view.cinematic(activity.eye,activity.focus,this.state==='game'?dt:0,false);
      return;
    }
    if(this.playCamera) {this.playCamera=false;this.view.manualControl(false);}
    this.storyScene?.inactive(animationDt,this.adventure.progress.storyComplete===true,distance(p,this.definition.destination)<38);
    const {facing,velocity,grounded}=this.player;
    const speed=Math.hypot(velocity.x,velocity.z);
    const advance=this.state==='game'&&this.cameraTravel&&grounded&&speed>.8;
    const travelHeading=advance?Math.atan2(velocity.x,velocity.z):facing;
    this.view.frame(p,floor,dt,menu,this.character.height,travelHeading,advance);
  };
}
