import type { ZoneId } from './level';
import { message } from './locale';
import type { TextKey } from './locale';
import type { Settings } from './persistence';
import type { VoiceState } from './voice/manager';
import type { VoiceProblem } from './voice/provider';
import { packBytes } from './voice/assets';

export const voiceProblems:Record<VoiceProblem,TextKey>={
  unavailable:'voiceUnavailable',unsupported:'voiceUnsupported',denied:'voiceDenied',silence:'voiceSilence',download:'voiceDownloadError',
  storage:'voiceStorage',initialize:'voiceInitializeError',missing:'voicePackOffer',timeout:'voiceTimeout',error:'voiceError'
};

export type Screen='loading'|'menu'|'game'|'pause'|'settings'|'how'|'confirm'|'victory'|'error';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const svg=(body:string)=>'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>';
const direction=(degrees:number)=>svg('<path transform="rotate('+degrees+' 12 12)" d="M6 14l6-6 6 6"/>');
const icon=(value:string)=>'<span class="symbol" aria-hidden="true">'+value+'</span>';

export class UI {
  readonly canvas: HTMLCanvasElement;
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
  private offline=false;
  private voice:VoiceState={phase:'idle',loaded:0,installed:false,browserPack:false};

  constructor(private root:HTMLElement,private current:()=>Settings,
    private action:(command:string)=>void,private change:(setting:keyof Settings,value:string)=>void) {
    root.innerHTML=`
      <canvas id="world" aria-label="Banana Jungle"></canvas>
      <div id="shade" aria-hidden="true"></div>
      <header class="masthead" id="masthead">
        <div class="wordmark"><span class="brand-icon" aria-hidden="true">🍌</span> NYET</div>
        <button class="icon-button" data-act="sound" id="menu-sound"></button>
      </header>
      <section id="panel"></section>
      <footer id="edition"><span></span></footer>
      <section id="hud">
        <div class="score"><span class="fruit" aria-hidden="true">🍌</span><div><span id="banana-label"></span><strong id="banana-number"></strong></div></div>
        <div class="place"><span class="place-leaf" aria-hidden="true">✦</span><div><strong id="zone-name"></strong><span id="zone-score"></span></div></div>
        <div class="hud-actions">
          <button class="icon-button" data-act="hint" id="hint" aria-label="Hint">?</button>
          <button class="icon-button" data-act="sound" id="sound"></button>
          <button class="icon-button" data-act="pause" id="pause" aria-label="Pause">Ⅱ</button>
        </div>
      </section>
      <div id="tutorial"></div><div id="toast" role="status"></div>
      <section id="voice-setup" hidden></section>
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
          <button type="button" id="microphone" class="compact-control" data-act="voiceListen" aria-pressed="false">${svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3m-4 0h8"/>')}</button>
          <button type="button" id="jump">${svg('<path d="M12 17V5m-6 6 6-6 6 6M7 20h10"/>')}</button>
        </div>
      </div>
      <div id="confetti" aria-hidden="true"></div>`;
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

  t(key:TextKey,values?:Record<string,string|number>) { return message(this.current().language,key,values); }
  show(screen:Screen,hasSave=this.saved) {
    this.screen=screen; this.saved=hasSave;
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
  setOffline() { this.offline=true; if(this.screen==='menu') this.render(); }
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
  burst() {
    const field=el('confetti');
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    field.innerHTML=Array.from({length:27},(_,i)=>
      '<i style="--left:'+((i*37)%100)+'%;--delay:'+(i%9)*.07+'s;--turn:'+(115+i*19)+'deg;--color:'+['#ffc656','#f08d72','#cab0f5','#9fcb78','#ffebad'][i%5]+'"></i>').join('');
    window.setTimeout(()=>field.replaceChildren(),3150);
  }
  listening(active:boolean) { el('microphone').setAttribute('aria-pressed',String(active)); }
  automatic(active:boolean) {
    const value=String(active);
    if(this.root.dataset.autoMoving!==value) this.root.dataset.autoMoving=value;
  }

  voiceState(state:VoiceState) {
    const redraw=this.voice.phase!==state.phase||this.voice.problem!==state.problem||
      this.voice.installed!==state.installed||this.voice.browserPack!==state.browserPack||
      this.voice.retryDownload!==state.retryDownload;
    this.voice=state;
    if(redraw) this.drawVoice();
    else if(state.phase==='downloading'){
      for(const progress of this.root.querySelectorAll<HTMLProgressElement>('progress[data-voice-progress]')) progress.value=state.loaded;
      for(const text of this.root.querySelectorAll('[data-voice-loaded]')) text.textContent=this.voiceProgress();
    }
  }

  private voiceProgress() {
    return this.t('voiceProgress',{done:this.megabytes(this.voice.loaded),size:this.megabytes(packBytes)});
  }

  private megabytes(bytes:number) {
    return new Intl.NumberFormat(this.current().language,{minimumFractionDigits:1,maximumFractionDigits:1}).format(bytes/1e6);
  }

  private drawVoice() {
    const panel=el('voice-setup');
    const state=this.voice;
    const visible=this.screen==='game'&&this.current().voice&&
      (['offer','downloading','initializing'].includes(state.phase)||
        (state.phase==='problem'&&(state.browserPack||state.retryDownload)));
    panel.hidden=!visible;
    panel.innerHTML=visible?this.voiceControls(false):'';
    const settings=document.getElementById('voice-model-settings');
    if(settings) settings.innerHTML=this.voiceControls(true);
  }

  private voiceControls(inSettings:boolean) {
    const state=this.voice;
    const enabled=this.current().voice;
    const wantsAI=this.current().voiceEngine!=='browser';
    const control=(action:string,key:TextKey,kind='secondary')=>this.button(action,key,kind);
    const actions:string[]=[];
    let message='';
    let progress='';
    if(!enabled) message=this.t('voiceOff');
    else if(state.phase==='downloading'){
      message='<span data-voice-loaded>'+this.voiceProgress()+'</span>';
      progress='<progress data-voice-progress max="'+packBytes+'" value="'+state.loaded+'" aria-label="'+this.t('voiceDownload')+'"></progress>';
      actions.push(control('voiceCancel','voiceCancel'));
    } else if(state.phase==='initializing'){
      message=this.t('voiceInitialize');
      actions.push(control('voiceCancel','voiceDismiss'));
    } else {
      if(state.phase==='problem'&&state.problem) message=this.t(voiceProblems[state.problem]);
      else if(state.installed||state.phase==='ready') message=this.t('voiceReady');
      else if(wantsAI) message=state.whisperUnavailable?this.t('voiceUnsupported'):
        this.t('voicePackOffer',{size:this.megabytes(packBytes)});
      if(wantsAI&&!state.whisperUnavailable&&!state.installed) {
        actions.push(control('voiceDownload',state.retryDownload?'voiceRetry':'voiceDownload','primary'));
      }
      if(state.browserPack) actions.push(control('voiceBrowserPack','voiceBrowserPack'));
      if(!inSettings) actions.push(control('voiceCancel','voiceDismiss'));
    }
    if(inSettings&&state.installed&&state.phase!=='downloading'&&state.phase!=='initializing'){
      actions.push(control('voiceRemove','voiceRemove'));
    }
    const live=state.phase==='downloading'?'':' role="status"';
    return (message?'<p'+live+'>'+message+'</p>':'')+progress+(actions.length?'<div class="voice-actions">'+actions.join('')+'</div>':'');
  }

  settingsChanged(rebuild:boolean) {
    this.applySettings();
    this.updateLabels();
    if(rebuild) this.render(); else this.drawVoice();
  }

  private applySettings() {
    const s=this.current();
    this.root.dataset.hand=s.leftHanded?'left':'right';
    this.root.dataset.scheme=s.controls;
    this.root.dataset.voice=String(s.voice);
    this.root.dataset.controlSize=s.size;
    this.root.style.setProperty('--control-opacity',String(s.opacity));
    document.documentElement.lang=s.language;
  }
  private updateLabels() {
    el('banana-label').textContent=this.t('bananas');
    el('banana-number').textContent=this.totals.all+' / 60';
    el('zone-name').textContent=this.t(this.zone);
    el('zone-score').textContent=this.totals.zone+' / '+this.totals.max+(this.totals.zone===this.totals.max?' ✦':'');
    this.canvas.setAttribute('aria-label',this.t('jungle'));
    for(const id of ['hint','pause','up','down','leftArrow','right','jump'] as const) {
      el(id).setAttribute('aria-label',this.t(id));
      if(id==='hint'||id==='pause') el(id).title=this.t(id);
    }
    el('microphone').setAttribute('aria-label',this.t('voiceListen'));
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
  private settings() {
    return '<div class="settings-grid">'+
      this.toggle('music','music')+this.toggle('effects','effects')+
      this.options('controls','controls',[['joystick','joystick'],['buttons','buttons']])+
      this.options('size','size',[['small','small'],['medium','medium'],['large','large']])+
      '<label class="setting"><span>'+this.t('opacity')+'</span><input type="range" min=".4" max="1" step=".03" value="'+this.current().opacity+'" data-setting="opacity"></label>'+
      '<label class="setting"><span>'+this.t('deadZone')+'</span><input type="range" min=".04" max=".35" step=".01" value="'+this.current().deadZone+'" data-setting="deadZone"></label>'+
      this.toggle('leftHanded','left')+
      this.toggle('tapMove','tapMove')+
      this.options('camera','camera',[['close','close'],['normal','normal'],['wide','wide']])+
      this.toggle('voice','voice')+
      this.options('speechLanguage','speechLanguage',[['ms-MY','Bahasa Melayu'],['en-US','English']],false)+
      this.options('voiceEngine','voiceEngine',[['auto','auto'],['browser','voiceBrowser'],['whisper','voiceWhisper']])+
      '<p class="setting-note">'+this.t('voicePrivacy')+'</p>'+
      '<section id="voice-model-settings" class="voice-settings"></section>'+
      this.options('quality','quality',[['auto','auto'],['low','low'],['medium','medium'],['high','high']])+
      this.options('language','language',[['en','English'],['ms','Bahasa Melayu']],false)+'</div>'+
      '<div class="modal-actions">'+(document.fullscreenEnabled?this.button('fullscreen','fullscreen','secondary'):'')+this.button('back','back','primary')+'</div>';
  }
  private modal(title:TextKey,body:string,badge:string) {
    return '<article class="card" role="dialog" aria-labelledby="dialog-heading"><div class="medallion" aria-hidden="true">'+badge+
      '</div><h2 id="dialog-heading">'+this.t(title)+'</h2>'+body+'</article>';
  }
  private render() {
    this.root.dataset.screen=this.screen;
    this.applySettings();
    const panel=el('panel');
    el('edition').firstElementChild!.textContent=this.offline?this.t('offline'):this.t('foot');
    const button=this.button.bind(this);
    switch(this.screen) {
      case 'menu': panel.innerHTML='<article class="cover"><div class="world-label"><span aria-hidden="true">✦</span> '+this.t('jungle')+
        '</div><h1><span>'+this.t('titleA')+'</span><em>'+this.t('titleB')+'</em></h1><p>'+this.t('intro')+
        '</p><div class="cover-actions">'+(this.saved?button('continue','continue','primary','▶')+button('new','new','outline','↻'):button('new','start','primary','▶'))+
        '<div class="cover-links">'+button('how','how','outline','?')+button('settings','settings','outline','⚙')+'</div></div></article>'; break;
      case 'loading': panel.innerHTML='<article class="card loading"><div class="medallion" aria-hidden="true">🍌</div><h1>NYET</h1>'+
        '<p id="load-copy">'+this.t('loading')+'</p><progress id="load-progress" max="1" value="'+this.progress+'"></progress></article>'; break;
      case 'error': panel.innerHTML=this.modal('retry','<p>'+this.t(this.error)+'</p>'+button('retry','retry','primary'),'🍌'); break;
      case 'pause': panel.innerHTML=this.modal('paused','<div class="stack">'+button('resume','resume','primary','▶')+
        button('settings','settings','secondary','⚙')+button('restart','restart','secondary','↻')+button('menu','menu','secondary')+'</div>','🌿'); break;
      case 'settings': panel.innerHTML=this.modal('settings',this.settings(),'⚙'); break;
      case 'how': panel.innerHTML=this.modal('how','<ul class="instructions">'+(['tutorialMove','tutorialCollect','tutorialJump','tutorialPath','tutorialChest'] as const).map(key=>
        '<li>'+this.t(key)+'</li>').join('')+'</ul><details><summary>'+this.t('install')+'</summary><p>'+this.t('installHelp')+
        '</p></details>'+button('back','back','primary'),'🍌'); break;
      case 'confirm': panel.innerHTML=this.modal('confirm','<p>'+this.t('confirmBody')+'</p><div class="modal-actions">'+
        button('back','cancel','secondary')+button('confirm','yes','primary')+'</div>','↻'); break;
      case 'victory': panel.innerHTML=this.modal('victory','<div class="victory-stars" aria-label="3 stars">★ ★ ★</div><p>'+this.t('collected')+
        '<br>'+this.t('explored')+'</p><div class="stack">'+button('explore','explore','primary','▶')+
        button('again','again','secondary','↻')+button('menu','menu','secondary')+'</div>','🏆'); break;
      case 'game': panel.replaceChildren(); break;
    }
    this.updateLabels();
    this.drawVoice();
  }
}
