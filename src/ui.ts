import { dinosaurFamilies, families } from './dinosaur-land';
import { dinosaurIcon } from './dinosaur-icons';
import type { Activity } from './playground-layout';
import type { ActivityPhase } from './playground-play';
import type { ZoneId } from './level';
import { AdventureMap } from './minimap';
import { adventures } from './adventures';
import type { WorldId } from './adventures';
import { stripes } from './island';
import type { Beat } from './cinematic';
import { adventureText, message } from './locale';
import type { TextKey } from './locale';
import type { Settings } from './persistence';
import type { AppStatus, DownloadState, UpdateState } from './pwa';
import { characterIds, characters, otherCharacter } from './character-id';
import type { CharacterId } from './character-id';

export type Screen='loading'|'menu'|'game'|'pause'|'settings'|'how'|'confirm'|'victory'|'worlds'|'characters'|'story'|'error'|'install';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const svg=(body:string)=>'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>';
const direction=(degrees:number)=>svg('<path transform="rotate('+degrees+' 12 12)" d="M6 14l6-6 6 6"/>');
const icon=(value:string)=>'<span class="symbol" aria-hidden="true">'+value+'</span>';

interface WorldCard { id:WorldId; collected:number; completed:boolean; available:boolean; saved:boolean }
const storyText:Record<Exclude<Beat,'complete'>,TextKey>={arrival:'storyArrival',welcome:'storyWelcome',sharing:'storySharing',
  seating:'storySeating',eating:'storyEating',preparing:'storyPrepare',building:'storyBuilding',growing:'storyGrowth',gathering:'storyGather',restoring:'storyRestore',brightening:'storyBright',familyGather:'dinoStoryGather',familyJoy:'dinoStoryJoy',celebrating:'storyCelebrate'};

export class UI {
  readonly canvas: HTMLCanvasElement;
  readonly adventureMap:AdventureMap;
  readonly controlRoot: HTMLElement;
  readonly joystick: HTMLElement;
  readonly knob: HTMLElement;
  private screen:Screen='loading';
  private saved=false;
  private error:TextKey='loadError';
  private progress=0;
  private toastTimer=0;
  private notice?: {key:TextKey; args?:Record<string,string|number>};
  private zone:ZoneId='home';
  private totals={all:0,zone:0,max:10};
  private tutorial?:TextKey;
  private application?:AppStatus;
  private world:WorldId='jungle';
  private pickerWorld:WorldId='jungle';
  private character:CharacterId='nyet';
  private cards:WorldCard[]=[];
  private stripeIds:ReadonlySet<string>=new Set();
  private restored=false;
  private dinoIds:ReadonlySet<string>=new Set();
  private following=0;
  private playSelection?:Activity;
  private playPhase?:ActivityPhase;
  private playPrevious?:Activity;
  private storyBeat?:Beat;
  private interaction?:TextKey;
  private focusBeforeRotation?:HTMLElement;

  constructor(private root:HTMLElement,private current:()=>Settings,
    private action:(command:string)=>void,private change:(setting:keyof Settings,value:string)=>void) {
    root.innerHTML=`
      <canvas id="world" tabindex="-1" aria-label="Banana Jungle"></canvas>
      <div id="shade" aria-hidden="true"></div>
      <header class="masthead" id="masthead">
        <div class="wordmark"><img class="brand-icon" src="/icons/favicon-32.png" alt="" width="45" height="45"> Nyet</div>
        <button class="icon-button" data-act="sound" id="menu-sound"></button>
      </header>
      <section id="panel"></section>
      <footer id="edition"><span></span></footer>
      <section id="hud">
        <div class="score"><span class="fruit" aria-hidden="true">🍌</span><div><span id="banana-label"></span><strong id="banana-number"></strong><span id="rainbow-slots" hidden>${stripes.map(({colour})=>'<i style="--stripe:'+colour+'"></i>').join('')}</span><span id="dinosaur-families" hidden></span></div></div>
        <div class="place"><span class="place-leaf" aria-hidden="true">✦</span><div><strong id="zone-name"></strong><span id="zone-score"></span></div></div>
        <div class="hud-actions">
          <button type="button" class="icon-button character-switch" data-act="switchCharacter" id="character-switch"><img alt="" width="30" height="30"><span></span>${svg('<path d="M4 8h15l-4-4m5 12H5l4 4"/>')}</button>
          <button class="icon-button" data-act="recenter" id="recenter">${svg('<path d="M7 3H3v4m14-4h4v4M3 17v4h4m14-4v4h-4"/><circle cx="12" cy="12" r="3"/>')}</button>
          <button class="icon-button" data-act="hint" id="hint" aria-label="Hint">?</button>
          <button class="icon-button" data-act="sound" id="sound"></button>
          <button class="icon-button" data-act="pause" id="pause" aria-label="Pause">Ⅱ</button>
        </div>
      </section>
      <div id="play-actions" hidden><button id="stop-playing" type="button" class="action secondary" data-act="stopPlaying" hidden></button><button id="play-again" type="button" class="action primary" data-act="playAgain" hidden></button></div>
      <div id="tutorial"></div><div id="toast" role="status"></div>
      <div id="controls" aria-label="Touch controls">
        <div id="movement">
          <div id="joystick" aria-label="Joystick"><div id="stick-axis"></div><div id="knob"></div></div>
          <div id="dpad">
            <button type="button" id="up" data-direction="0,-1">${direction(0)}</button>
            <button type="button" id="leftArrow" data-direction="-1,0">${direction(-90)}</button>
            <button type="button" id="right" data-direction="1,0">${direction(90)}</button>
            <button type="button" id="down" data-direction="0,1">${direction(180)}</button>
          </div>
        </div>
        <div id="action-controls">
          <button type="button" id="stop-motion" class="compact-control" data-act="stopMotion">${svg('<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none"/>')}</button>
          <button type="button" id="jump">${svg('<path d="M12 17V5m-6 6 6-6 6 6M7 20h10"/>')}</button>
        </div>
      </div>
      <div id="story-controls" hidden><p id="story-caption" aria-live="polite"></p><button class="action outline" id="story-skip" data-act="skipStory"></button></div>
      <button class="action primary" id="story-interact" data-act="startStory" hidden></button>
      <section id="rotate-screen" role="dialog" aria-modal="true" aria-labelledby="rotate-title" tabindex="-1" hidden>
        <div class="rotate-card">
          <img class="rotate-monkey" src="/icons/icon-maskable-192.png" alt="" width="192" height="192" loading="lazy">
          <svg class="rotate-phone" viewBox="0 0 100 82" aria-hidden="true"><path d="M19 54c-9-20 5-41 25-43m-10-6 11 6-8 9m44 9c9 20-5 41-25 43m10 6-11-6 8-9" fill="none" stroke="#e4a950" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><g class="phone-turn"><rect x="36" y="16" width="28" height="50" rx="6" fill="#2c5c53"/><rect x="40" y="22" width="20" height="36" rx="3" fill="#cee7b0"/><circle cx="50" cy="62" r="1.7" fill="#fff9dc"/></g></svg>
          <h2 id="rotate-title"></h2><p id="rotate-alt"></p>
        </div>
      </section>
      <span id="update-note" role="status" hidden></span>
      <section id="update-screen" aria-live="polite" hidden><div class="update-card"><img src="/icons/icon-192.png" alt="" width="86" height="86"><p id="update-copy"></p><progress></progress></div></section>
      <div id="confetti" aria-hidden="true"></div>`;
    this.adventureMap=new AdventureMap(root,(key,values)=>this.t(key,values));
    this.canvas=el<HTMLCanvasElement>('world');
    this.controlRoot=el('controls'); this.joystick=el('joystick'); this.knob=el('knob');
    root.addEventListener('click',event=>{
      const button=(event.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]');
      if(button?.dataset.act) this.action(button.dataset.act);
    });
    root.addEventListener('change',event=>{
      const field=event.target as HTMLInputElement|HTMLSelectElement;
      if(field.dataset.setting) this.change(field.dataset.setting as keyof Settings,field.type==='checkbox'?String((field as HTMLInputElement).checked):field.value);
    });
    root.addEventListener('input',event=>{
      const field=event.target as HTMLInputElement;
      if(field.dataset.setting==='opacity'||field.dataset.setting==='deadZone') this.change(field.dataset.setting,field.value);
    });
    this.render();
  }

  characterWorld(id:WorldId) { this.pickerWorld=id; }

  activeCharacter(id:CharacterId) {
    this.character=id;
    this.updateLabels();
  }

  private characterLabels() {
    const button=el<HTMLButtonElement>('character-switch'),active=characters[this.character];
    const label=this.t('switchTo',{name:characters[otherCharacter(this.character)].name});
    const image=button.querySelector('img')!;
    if(image.getAttribute('src')!==active.portrait) image.src=active.portrait;
    button.querySelector('span')!.textContent=active.name;
    button.setAttribute('aria-label',this.t('playingAs',{name:active.name})+'. '+label);
    button.title=label;
  }

  setWorld(id:WorldId,cards:WorldCard[]) {
    this.world=id;
    this.root.dataset.world=id;
    this.cards=cards;
    this.updateLabels();
  }
  playgroundStatus(selected?:Activity,phase?:ActivityPhase,previous?:Activity) {
    this.root.toggleAttribute('data-bubbling',selected==='bubble_play'&&phase!==undefined&&phase!=='idle'&&phase!=='approach');
    if(this.playSelection===selected&&this.playPhase===phase&&this.playPrevious===previous) return;
    this.playSelection=selected;this.playPhase=phase;this.playPrevious=previous;
    this.updateLabels();
  }
  dinosaurProgress(ids:ReadonlySet<string>,following:number) {
    this.dinoIds=ids;this.following=following;this.updateLabels();
  }
  stripeProgress(ids:ReadonlySet<string>,restored:boolean) {
    this.stripeIds=ids;this.restored=restored;
    this.updateLabels();
  }
  setInteraction(key?:TextKey) {
    if(this.interaction===key) return;
    this.interaction=key;
    const button=el('story-interact');
    button.hidden=!key;
    if(key) button.textContent=this.t(key);
  }
  story(beat:Beat) {
    if(this.storyBeat===beat) return;
    this.storyBeat=beat;
    this.updateLabels();
  }
  rotate(blocked:boolean) {
    const overlay=el('rotate-screen');
    if(blocked) {
      // During rotation, viewport units can lag behind the visible area.
      const viewport=window.visualViewport;
      const portrait=viewport&&viewport.height>viewport.width?viewport:undefined;
      const width=portrait?portrait.width*portrait.scale:window.innerWidth;
      const height=portrait?portrait.height*portrait.scale:window.innerHeight;
      this.root.style.setProperty('--portrait-width',Math.round(width)+'px');
      this.root.style.setProperty('--portrait-height',Math.round(height)+'px');
    }
    if(overlay.hidden===!blocked) return;
    if(blocked) this.focusBeforeRotation=document.activeElement as HTMLElement;
    this.root.toggleAttribute('data-portrait',blocked);
    overlay.hidden=!blocked;
    this.updateInert();
    if(blocked) overlay.focus({preventScroll:true});
    else {
      if(this.focusBeforeRotation?.isConnected) this.focusBeforeRotation.focus({preventScroll:true});
      this.focusBeforeRotation=undefined;
    }
  }
  showAdventureMap(open:boolean) {
    this.root.dataset.mapOpen=String(open);
    this.adventureMap.show(open);
    this.updateInert();
    this.adventureMap.focus(open);
  }

  private updateInert() {
    const portrait=!el('rotate-screen').hidden;
    const mapOpen=this.root.dataset.mapOpen==='true';
    for(const id of ['panel','world','hud','controls','story-controls','story-interact','minimap']) el(id).inert=portrait||mapOpen;
    this.adventureMap.dialog.inert=portrait;
    if(this.application?.update==='applying') for(const id of ['panel','world','hud','controls','story-controls','story-interact','minimap']) el(id).inert=true;
  }

  t(key:TextKey,values?:Record<string,string|number>) { return message(this.current().language,key,values); }
  show(screen:Screen,hasSave=this.saved) {
    this.screen=screen; this.saved=hasSave;
    el('story-controls').hidden=screen!=='story';
    if(screen!=='game') this.setInteraction();
    this.render();
    if(screen==='game') (document.activeElement as HTMLElement|null)?.blur();
    else if(!['loading','menu','error'].includes(screen)) el('panel').querySelector<HTMLButtonElement>('button')?.focus({preventScroll:true});
  }
  loading(value:number) {
    this.progress=value;
    el<HTMLProgressElement>('load-progress').value=value;
    el('load-copy').textContent=this.t(value>.85?'loadingTextures':'loading');
  }
  failure(key:TextKey) { this.error=key; this.show('error'); }
  appStatus(status:AppStatus) {
    const previous=this.application;
    this.application=status;
    if(this.screen==='worlds'&&(previous?.online!==status.online||previous?.shell!==status.shell||
      JSON.stringify(previous?.worlds)!==JSON.stringify(status.worlds))||
      this.screen==='menu'&&previous?.install!==status.install) {
      const focused=document.activeElement?.getAttribute('data-act');
      this.render();
      if(focused) this.root.querySelector<HTMLElement>('[data-act="'+CSS.escape(focused)+'"]')?.focus({preventScroll:true});
    } else this.applicationLabels();
  }

  private applicationLabels() {
    const pwa=this.application;
    const status=pwa?.update??'idle';
    const indicator=el('update-note');
    indicator.hidden=status!=='waiting';
    indicator.textContent=this.t('updateWaiting');
    el('update-screen').hidden=status!=='applying';
    el('update-copy').textContent=this.t('updateApplying');
    el('edition').firstElementChild!.textContent=this.t(pwa?.shell?'shellReady':adventureText[this.world].foot);
    const details=this.root.querySelector<HTMLElement>('#application-status');
    if(details&&pwa) {
      const markup=this.applicationContent(pwa);
      if(details.dataset.content!==markup) {
        const focused=details.contains(document.activeElement)?document.activeElement?.getAttribute('data-act'):null;
        details.dataset.content=markup;
        details.innerHTML=markup;
        if(focused) details.querySelector<HTMLElement>('[data-act="'+CSS.escape(focused)+'"]')?.focus({preventScroll:true});
      }
    }
    this.updateInert();
  }
  location(zone:ZoneId,all:number,count:number,max:number) {
    if(zone===this.zone && all===this.totals.all && count===this.totals.zone && max===this.totals.max) return;
    this.zone=zone; this.totals={all,zone:count,max};
    this.updateLabels();
  }
  teach(key?:TextKey) {
    if(this.tutorial===key) return;
    this.tutorial=key;
    el('tutorial').textContent=key ? this.t(key) : '';
  }
  toast(key:TextKey,args?:Record<string,string|number>,duration=3600) {
    this.notice={key,args};
    el('toast').textContent=this.t(key,args);
    el('toast').classList.add('shown');
    window.clearTimeout(this.toastTimer);
    this.toastTimer=window.setTimeout(()=>this.clearToast(),duration);
  }
  clearToast() { this.notice=undefined; el('toast').classList.remove('shown'); }
  clearConfetti() { el('confetti').replaceChildren(); }
  burst() {
    const field=el('confetti');
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    field.innerHTML=Array.from({length:27},(_,i)=>
      '<i style="--left:'+((i*37)%100)+'%;--delay:'+(i%9)*.07+'s;--turn:'+(115+i*19)+'deg;--color:'+['#ffc656','#f08d72','#cab0f5','#9fcb78','#ffebad'][i%5]+'"></i>').join('');
    window.setTimeout(()=>field.replaceChildren(),3150);
  }
  automatic(active:boolean) {
    const value=String(active);
    if(this.root.dataset.autoMoving!==value) this.root.dataset.autoMoving=value;
  }

  settingsChanged(rebuild:boolean) {
    this.applySettings();
    this.updateLabels();
    if(rebuild) this.render();
  }

  private applySettings() {
    const s=this.current();
    this.root.dataset.hand=s.leftHanded?'left':'right';
    this.root.dataset.scheme=s.controls;
    this.root.dataset.controlSize=s.size;
    this.root.style.setProperty('--control-opacity',String(s.opacity));
    document.documentElement.lang=s.language;
  }
  private updateLabels() {
    this.characterLabels();
    this.adventureMap.labels();
    const copy=adventureText[this.world],island=this.world==='island';
    const playground=this.world==='playground';
    el('banana-label').textContent=this.t(playground?'playground':copy.items);
    const badge=this.root.querySelector('.score .fruit')!;
    if(this.world==='dinosaur') badge.innerHTML=dinosaurIcon('brachiosaurus');
    else badge.textContent=copy.character;
    el('banana-number').textContent=this.totals.all+' / '+adventures[this.world].items.length;
    const slots=el('rainbow-slots');
    slots.hidden=!island;
    if(island) for(const [index,item] of stripes.entries()) {
      const slot=slots.children[index],found=this.stripeIds.has(item.id);
      slot.toggleAttribute('data-found',found);
      slot.setAttribute('title',this.t(item.name)+(found?' ✓':''));
    }
    const dinosaur=this.world==='dinosaur';
    const familyStrip=el('dinosaur-families');
    familyStrip.hidden=!dinosaur;
    if(dinosaur) familyStrip.innerHTML=dinosaurFamilies.map(family=>{
      const count=Number(this.dinoIds.has(family+'-1'))+Number(this.dinoIds.has(family+'-2'));
      return '<span class="family-chip" style="--family:'+families[family].tint+'" title="'+
        this.t('dinoFamilyCount',{family:this.t(family),count})+'">'+dinosaurIcon(family)+'<b>'+count+'/2</b></span>';
    }).join('');
    el('zone-name').textContent=playground?this.t(this.playSelection?'playingActivity':this.character==='noah'?'playWithNyet':'playWithNoah',
      {activity:this.playSelection?this.t(this.playSelection):''}):this.t(this.zone);
    el('zone-score').textContent=playground?(this.playPhase==='approach'?this.t('waitBuddy',{name:characters[otherCharacter(this.character)].name}):
      this.playSelection==='bubble_play'&&this.playPhase==='play'?this.t('tapBubbles'):this.playSelection?'':this.t('chooseActivity')):island?this.t(this.restored?'rainbowRestored':this.totals.all===stripes.length?'hillReturn':'stripeMissing'):
      dinosaur?this.t(this.totals.all===8?'friendshipHill':this.following?'dinoFollowing':'dinoFindNext',{count:this.following}):
      this.totals.zone+' / '+this.totals.max+(this.totals.zone===this.totals.max?' ✦':'');
    el('play-actions').hidden=!playground||(!this.playSelection&&!this.playPrevious);
    el('stop-playing').hidden=!this.playSelection;
    el('play-again').hidden=!!this.playSelection||!this.playPrevious;
    el('stop-playing').textContent=this.t('stopPlaying');
    el('play-again').textContent=this.t('playAgain');
    this.canvas.setAttribute('aria-label',this.t(this.world));
    el('rotate-title').textContent=this.t('rotate');
    el('rotate-alt').textContent=this.t('rotateGuide');
    el('story-skip').textContent=this.t('skipStory');
    el('story-caption').textContent=this.storyBeat&&this.storyBeat!=='complete'?this.t(storyText[this.storyBeat]):'';
    if(this.interaction) el('story-interact').textContent=this.t(this.interaction);
    for(const id of ['hint','pause','recenter','up','down','leftArrow','right','jump'] as const) {
      el(id).setAttribute('aria-label',this.t(id));
      if(id==='hint'||id==='pause'||id==='recenter') el(id).title=this.t(id);
    }
    el('stop-motion').setAttribute('aria-label',this.t('stopMotion'));
    el('joystick').setAttribute('aria-label',this.t('joystick'));
    this.controlRoot.setAttribute('aria-label',this.t('controls'));
    for(const id of ['sound','menu-sound']) {
      el(id).textContent=this.current().effects||this.current().music?'♫':'♪';
      el(id).setAttribute('aria-label',this.t('sound'));
      el(id).title=this.t('sound');
      el(id).setAttribute('aria-pressed',String(this.current().effects||this.current().music));
    }
    if(this.tutorial) el('tutorial').textContent=this.t(this.tutorial);
    if(this.notice) el('toast').textContent=this.t(this.notice.key,this.notice.args);
    this.applicationLabels();
  }

  private button(action:string,label:TextKey,style='',mark='') {
    return '<button class="action '+style+'" data-act="'+action+'">'+(mark?icon(mark):'')+this.t(label)+'</button>';
  }
  private options(key:keyof Settings,label:TextKey,variants:[string,TextKey|string][],translate=true) {
    const current=this.current()[key];
    return '<label class="setting"><span>'+this.t(label)+'</span><select data-setting="'+key+'">'+variants.map(([value,name])=>
      '<option value="'+value+'"'+(value===current?' selected':'')+'>'+(translate?this.t(name as TextKey):name)+'</option>').join('')+'</select></label>';
  }
  private toggle(key:keyof Settings,label:TextKey) {
    return '<label class="setting toggle"><span>'+this.t(label)+'</span><input type="checkbox" data-setting="'+key+'"'+
      (this.current()[key]?' checked':'')+'></label>';
  }
  private installButton(style='outline') {
    const mode=this.application?.install;
    return mode==='native'||mode==='guide'?this.button('install','installGame',style,'↓'):'';
  }
  private downloadLabel(state:DownloadState) {
    const text:Record<DownloadState,TextKey>={online:'onlineWorld',offline:'offlineReady',downloading:'downloadBusy',failed:'downloadFailed'};
    return this.t(text[state]);
  }
  private applicationContent(pwa:AppStatus) {
    const labels:Record<UpdateState,TextKey>={idle:'updateAuto',checking:'updateChecking',current:'updateCurrent',
      waiting:'updateWaiting',applying:'updateApplying',failed:'updateFailed'};
    const version=/^[0-9a-z.-]+$/i.test(pwa.version)?pwa.version:'dev';
    const build=/^[0-9a-z.-]+$/i.test(pwa.build)?pwa.build:'development';
    return '<h3>'+this.t('title')+'</h3><dl><dt>'+this.t('appVersion')+'</dt><dd>'+version+' · '+build+'</dd><dt>'+
      this.t('connection')+'</dt><dd>'+this.t(pwa.online?'online':'networkOffline')+' · '+this.t(pwa.install==='installed'?'installed':'inBrowser')+
      '</dd><dt>'+this.t('updateStatus')+'</dt><dd>'+this.t(labels[pwa.update])+'</dd></dl><ul>'+
      this.cards.filter(card=>card.available).map(card=>'<li>'+this.t(card.id)+' <span>'+
        this.downloadLabel(pwa.worlds[card.id]??'online')+'</span></li>').join('')+'</ul>'+
      (pwa.shell?this.button('checkUpdate','checkUpdate','secondary'):'')+this.installButton('secondary');
  }
  private settings() {
    return '<div class="settings-grid">'+
      this.toggle('music','music')+this.toggle('effects','effects')+
      this.options('controls','controls',[['joystick','joystick'],['buttons','buttons']])+
      this.button('resetMovement','resetMovement','secondary')+
      this.options('size','size',[['small','small'],['medium','medium'],['large','large']])+
      '<label class="setting"><span>'+this.t('opacity')+'</span><input type="range" min=".4" max="1" step=".03" value="'+this.current().opacity+'" data-setting="opacity"></label>'+
      '<label class="setting"><span>'+this.t('deadZone')+'</span><input type="range" min=".04" max=".35" step=".01" value="'+this.current().deadZone+'" data-setting="deadZone"></label>'+
      this.toggle('leftHanded','left')+
      this.toggle('tapMove','tapMove')+this.toggle('cameraDrag','cameraDrag')+
      this.options('cameraMode','cameraMode',[['smart','smartCamera'],['fixed','fixedCamera']])+
      this.options('camera','camera',[['close','close'],['normal','normal'],['wide','wide']])+
      this.options('quality','quality',[['auto','auto'],['low','low'],['medium','medium'],['high','high']])+
      this.options('language','language',[['en','English'],['ms','Bahasa Melayu']],false)+'</div>'+
      '<section id="application-status"></section><div class="modal-actions">'+(document.fullscreenEnabled?this.button('fullscreen','fullscreen','secondary'):'')+this.button('back','back','primary')+'</div>';
  }
  private modal(title:TextKey,body:string,badge:string) {
    return '<article class="card" role="dialog" aria-labelledby="dialog-heading"><div class="medallion" aria-hidden="true">'+badge+
      '</div><h2 id="dialog-heading">'+this.t(title)+'</h2>'+body+'</article>';
  }
  private render() {
    this.root.dataset.screen=this.screen;
    this.applySettings();
    const panel=el('panel'),copy=adventureText[this.world];
    const button=this.button.bind(this);
    switch(this.screen) {
      case 'menu': panel.innerHTML='<article class="cover"><h1 class="brand-title">'+this.t('title')+'</h1><div class="cover-actions">'+
        (this.saved?button('continue','continue','primary','↪'):'')+button('worlds','choose',this.saved?'outline':'primary','▶')+
        '<div class="cover-links">'+this.installButton()+button('how','how','outline','?')+
        button('settings','settings','outline','⚙')+'</div></div></article>'; break;
      case 'loading': panel.innerHTML='<article class="card loading"><div class="medallion" aria-hidden="true"><img class="brand-icon" src="/icons/favicon-32.png" alt="" width="45" height="45"></div><h1>'+this.t('title')+'</h1>'+
        '<p id="load-copy">'+this.t('loading')+'</p><progress id="load-progress" max="1" value="'+this.progress+'"></progress></article>'; break;
      case 'error': panel.innerHTML=this.modal('retry','<p>'+this.t(this.error)+'</p>'+button('retry','retry','primary'),'🍌'); break;
      case 'pause': panel.innerHTML=this.modal('paused','<div class="stack">'+button('resume','resume','primary','▶')+
        button('worlds','choose','secondary')+button('settings','settings','secondary','⚙')+button('restart','restart','secondary','↻')+button('menu','menu','secondary')+'</div>','🌿'); break;
      case 'settings': panel.innerHTML=this.modal('settings',this.settings(),'⚙'); break;
      case 'how': panel.innerHTML=this.modal('how','<ul class="instructions">'+(['tutorialMove',copy.collect,'tutorialJump',copy.path,copy.finish] as const).map(key=>
        '<li>'+this.t(key)+'</li>').join('')+'</ul>'+button('back','back','primary'),'🍌'); break;
      case 'install': panel.innerHTML=this.modal('installGame','<p>'+this.t('installIos')+'</p>'+button('back','back','primary'),'↓'); break;
      case 'confirm': panel.innerHTML=this.modal('resetThis','<p>'+this.t('confirmBody')+'</p><div class="modal-actions">'+
        button('back','cancel','secondary')+button('confirm','yes','primary')+'</div>','↻'); break;
      case 'worlds': {
        const cards=this.cards.map(card=>{
          const free=adventures[card.id].mode==='free-play';
          const state=this.application?.worlds[card.id]??'online';
          const copy=adventureText[card.id];
          return '<article class="world-card" data-card="'+card.id+'"'+(free?' aria-describedby="play-card-description"':'')+'><div class="world-art '+card.id+'" aria-hidden="true"></div><div class="world-details"><h3>'+
            this.t(card.id)+(card.completed?' <span class="completion-star" aria-hidden="true" title="'+this.t('worldDone')+'">★</span>':'')+
            (free?'</h3><p class="free-play-badge">'+this.t('freePlay')+'</p><p id="play-card-description" class="play-card-description">'+this.t('playgroundDescription')+'</p>':
              '</h3><p>'+(card.id==='dinosaur'?dinosaurIcon('brachiosaurus'):copy.character)+' '+card.collected+' / '+adventures[card.id].items.length+' · '+
              this.t(card.id==='island'?'islandType':copy.items)+'</p>')+
            (card.completed?'<p class="world-completed">'+this.t('worldDone')+'</p>':'')+
            (card.available?button('select:'+card.id,free?'playTogether':card.completed?'exploreAgain':card.saved?'continue':'start','primary')+
              (this.application?.shell?'<p class="world-download" data-offline="'+state+'">'+this.downloadLabel(state)+'</p>'+
                (this.application.online&&(state==='online'||state==='failed')?
                  button('download:'+card.id,state==='failed'?'downloadRetry':'downloadWorld','download-action','↓'):''):''):
              '<p>'+this.t('comingSoon')+'</p>')+'</div></article>';
        }).join('');
        panel.innerHTML=this.modal('choose','<div class="world-grid">'+cards+'</div>'+button('back','back','secondary'),'✦');
        break;
      }
      case 'characters': {
        const cards=characterIds.map(id=>{
          const {name,portrait,description,play}=characters[id];
          return `<article class="character-card ${id}"><div class="character-portrait"><img src="${portrait}" alt="" width="320" height="320"></div>`+
            `<h3>${name}</h3><p>${this.t(description)}</p>${button('play:'+id,play,'primary')}</article>`;
        }).join('');
        panel.innerHTML=`<article class="card character-picker"><header><p>${this.t(this.pickerWorld)}</p><h2>${this.t('chooseCharacter')}</h2></header>`+
          `<div class="character-grid">${cards}</div>${button('back','back','secondary')}</article>`;
        break;
      }
      case 'victory': panel.innerHTML=this.modal(copy.complete,
        '<div class="victory-art world-art '+this.world+'" aria-hidden="true"></div><p>'+this.t(copy.value)+'</p><p>'+
        this.t(copy.achievement)+'</p><div class="stack">'+button('worlds','another','primary','✦')+
        button('explore','explore','secondary')+button('replay','replayStory','secondary','↻')+'</div>','★'); break;
      case 'story': panel.replaceChildren(); break;
      case 'game': panel.replaceChildren(); break;
    }
    this.updateLabels();
  }
}
