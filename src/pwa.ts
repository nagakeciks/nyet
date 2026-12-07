import { isWorld, worldIds } from './adventures';
import type { WorldId } from './adventures';

export type DownloadState='online'|'downloading'|'offline'|'failed';
export type UpdateState='idle'|'checking'|'current'|'waiting'|'applying'|'failed';
export interface AppStatus {
  version:string;
  build:string;
  install:'native'|'guide'|'installed'|'none';
  online:boolean;
  shell:boolean;
  update:UpdateState;
  worlds:Partial<Record<WorldId,DownloadState>>;
}
export interface UpdateRestore {
  build:string;
  world:WorldId;
  screen:'menu'|'worlds'|'pause'|'victory';
  fromAdventure:boolean;
}
interface GamePort {
  appStatus(status:AppStatus):void;
  atUpdatePoint():boolean;
  prepareForUpdate(build:string):Promise<boolean>;
  releaseUpdate():void;
}
interface InstallPrompt extends Event {
  prompt():Promise<void>;
  userChoice:Promise<{outcome:'accepted'|'dismissed'}>;
}
interface WorkerReply {
  ok?:boolean;
  build?:string;
  worlds?:WorldId[];
}
const restoreKey='nyet.update.restore';
const build=document.querySelector<HTMLMetaElement>('meta[name=nyet-build]')?.content??'development';
const version=document.querySelector<HTMLMetaElement>('meta[name=nyet-version]')?.content??'dev';
const isStandalone=()=>matchMedia('(display-mode: standalone)').matches||(navigator as Navigator & {standalone?:boolean}).standalone===true;
const appleMobile=()=>/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;

export function retainUpdateView(snapshot:Omit<UpdateRestore,'build'>,target:string) {
  try {
    const data=JSON.stringify({...snapshot,build:target});
    sessionStorage.setItem(restoreKey,data);
    return sessionStorage.getItem(restoreKey)===data;
  } catch { return false; }
}
function clearUpdateView() { try { sessionStorage.removeItem(restoreKey); } catch { /* storage unavailable */ } }
export function restoreUpdateView():UpdateRestore|undefined {
  try {
    const saved=JSON.parse(sessionStorage.getItem(restoreKey)??'null') as UpdateRestore|null;
    clearUpdateView();
    if(saved?.build===build&&isWorld(saved.world)&&['menu','worlds','pause','victory'].includes(saved.screen)) return saved;
  } catch { /* no readable update snapshot */ }
}

function ask(worker:ServiceWorker,message:object,timeout=4000):Promise<WorkerReply> {
  return new Promise((resolve,reject)=>{
    const channel=new MessageChannel();
    const finish=()=>{window.clearTimeout(timer);channel.port1.close();};
    const timer=window.setTimeout(()=>{finish();reject(new Error('No service worker response'));},timeout);
    channel.port1.onmessage=event=>{finish();resolve(event.data as WorkerReply);};
    try { worker.postMessage(message,[channel.port2]); }
    catch(error) {finish();reject(error);}
  });
}

export class Pwa {
  private registration?:ServiceWorkerRegistration;
  private prompt?:InstallPrompt;
  private checking=false;
  private lastCheck=0;
  private attempted=0;
  private prepared?:string;
  private watchdog=0;
  private reloading=false;
  private connecting:Promise<void>=Promise.resolve();
  private readonly tasks=new Map<WorldId,Promise<boolean>>();
  private readonly status:AppStatus={version,build,install:'none',online:navigator.onLine,shell:false,update:'idle',worlds:{}};

  constructor(private game:GamePort) {
    addEventListener('beforeinstallprompt',event=>{
      event.preventDefault();
      this.prompt=event as InstallPrompt;
      this.installStatus();
    });
    addEventListener('appinstalled',()=>{this.prompt=undefined;this.installStatus(true);});
    matchMedia('(display-mode: standalone)').addEventListener('change',()=>this.installStatus());
    this.installStatus();
  }

  start() {
    if(!import.meta.env.PROD||!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.addEventListener('message',event=>void this.onWorker(event));
    navigator.serviceWorker.addEventListener('controllerchange',()=>void this.controllerChanged());
    addEventListener('online',()=>{this.status.online=true;this.publish();void this.refresh();void this.check(false,true);});
    addEventListener('offline',()=>{this.status.online=false;this.publish();void this.refresh();});
    addEventListener('pageshow',()=>{void this.refresh();void this.check(false,true);});
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden) {void this.refresh();void this.check(false,true);this.safePoint();}
    });
    this.connecting=navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).then(registration=>{
      this.registration=registration;
      const watch=(worker:ServiceWorker|null)=>{
        worker?.addEventListener('statechange',()=>{
          if(worker.state==='installed') this.detectWaiting();
          if(worker.state==='redundant'&&!registration.waiting&&registration.active) this.setUpdate('failed');
        });
      };
      watch(registration.installing);
      registration.addEventListener('updatefound',()=>watch(registration.installing));
      this.detectWaiting();
      void this.refresh();
      void this.check();
    }).catch(()=>this.setUpdate('failed'));
    window.setInterval(()=>{if(!document.hidden) {this.safePoint();void this.check();}},8000);
  }

  private publish() { this.game.appStatus({...this.status,worlds:{...this.status.worlds}}); }
  private installStatus(installed=false) {
    this.status.install=installed||isStandalone()?'installed':this.prompt?'native':appleMobile()?'guide':'none';
    this.publish();
  }
  install() {
    if(!this.prompt) return this.status.install==='guide';
    const prompt=this.prompt;
    this.prompt=undefined;
    // Keep the native request inside the deliberate button gesture.
    void prompt.prompt().then(()=>prompt.userChoice).then(choice=>this.installStatus(choice.outcome==='accepted'))
      .catch(()=>this.installStatus());
    return false;
  }

  private setUpdate(update:UpdateState) {
    if(this.status.update===update) return;
    this.status.update=update;
    this.publish();
  }
  private detectWaiting() {
    if(!this.registration?.active||!this.registration.waiting) return;
    if(!this.prepared) this.setUpdate('waiting');
    this.safePoint();
  }
  async check(manual=false,wake=false) {
    if(!this.registration||!navigator.onLine||document.hidden||this.checking) return;
    if(this.registration.waiting) {this.detectWaiting();return;}
    if(!manual&&Date.now()-this.lastCheck<(wake?30000:300000)) return;
    this.lastCheck=Date.now();this.checking=true;
    if(manual) this.setUpdate('checking');
    try {
      await this.registration.update();
      if(this.registration.waiting) this.detectWaiting();
      else if(manual&&!this.registration.installing) this.setUpdate('current');
    } catch {this.setUpdate('failed');}
    finally {this.checking=false;}
  }
  safePoint() {
    const waiting=this.registration?.waiting;
    if(!waiting||this.prepared||!this.game.atUpdatePoint()||Date.now()-this.attempted<3000) return;
    this.attempted=Date.now();
    waiting.postMessage({type:'NYET_APPLY',build});
  }
  private async onWorker(event:MessageEvent) {
    const payload=event.data as {type?:string;build?:string};
    const target=payload.build;
    if(!target||target===build||event.source!==this.registration?.waiting&&event.source!==this.registration?.active) return;
    if(payload.type==='NYET_PREPARE') {
      this.setUpdate('waiting');
      const port=event.ports[0];
      if(!port||this.prepared) {port?.postMessage({ready:false});return;}
      const safe=this.game.atUpdatePoint();
      this.prepared=target;
      const ready=await this.game.prepareForUpdate(target).catch(()=>false);
      if(!ready||this.prepared!==target) {
        this.prepared=undefined;
        this.game.releaseUpdate();
        if(safe) this.setUpdate('failed');
      } else {
        this.watchdog=window.setTimeout(()=>this.cancel(target,true),16000);
      }
      port.postMessage({ready:ready&&this.prepared===target});
    } else if(payload.type==='NYET_CANCEL') this.cancel(target,false);
    else if(payload.type==='NYET_COMMIT'&&this.prepared===target) this.setUpdate('applying');
  }
  private cancel(target:string,failed:boolean) {
    if(this.prepared!==target) return;
    window.clearTimeout(this.watchdog);
    this.prepared=undefined;
    clearUpdateView();
    this.game.releaseUpdate();
    this.setUpdate(failed?'failed':'waiting');
  }
  private async controllerChanged() {
    const worker=navigator.serviceWorker.controller;
    if(worker&&this.prepared&&!this.reloading) {
      const target=this.prepared;
      const reply=await ask(worker,{type:'NYET_INFO'}).catch(()=>null);
      if(reply?.build===target&&this.prepared===target&&!this.reloading) {
        this.reloading=true;
        window.clearTimeout(this.watchdog);
        location.reload();
        return;
      }
    }
    await this.refresh();
  }
  async refresh() {
    const worker=navigator.serviceWorker?.controller;
    if(!worker) return;
    const reply=await ask(worker,{type:'NYET_INFO'}).catch(()=>null);
    if(reply?.build!==build) return;
    this.status.shell=true;
    if(!this.registration?.waiting&&!this.prepared&&this.status.update==='waiting') this.status.update='idle';
    for(const world of worldIds) {
      if(this.tasks.has(world)) continue;
      if(reply.worlds?.includes(world)) this.status.worlds[world]='offline';
      else if(this.status.worlds[world]!=='failed') this.status.worlds[world]='online';
    }
    this.publish();
  }

  async prepare(world:WorldId) {
    if(!navigator.onLine) {
      await this.refresh();
      return this.status.worlds[world]==='offline';
    }
    void this.connecting.then(()=>{
      const worker=navigator.serviceWorker?.controller??this.registration?.active;
      if(worker) void this.download(world);
      else if(this.registration) void navigator.serviceWorker.ready.then(()=>this.download(world));
    });
    return true;
  }
  download(world:WorldId) {
    const existing=this.tasks.get(world);
    if(existing) return existing;
    const task=this.cacheWorld(world).finally(()=>{this.tasks.delete(world);this.publish();});
    this.tasks.set(world,task);
    return task;
  }
  private async cacheWorld(world:WorldId) {
    await this.connecting;
    const worker=navigator.serviceWorker?.controller??this.registration?.active;
    if(!worker||!navigator.onLine) return false;
    this.status.worlds[world]='downloading';
    this.publish();
    const result=await ask(worker,{type:'NYET_DOWNLOAD',world,build},180000).catch(()=>null);
    this.status.worlds[world]=result?.ok?'offline':'failed';
    return result?.ok===true;
  }
}
