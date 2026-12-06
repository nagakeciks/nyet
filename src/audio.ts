import type { Settings } from './persistence';

const sequences = {
  click:[523], collect:[659,880,1047], jump:[392,587], land:[262], stripe:[587,784,988,1175], rainbow:[523,587,659,698,784,880,1047],
  checkpoint:[392,523,659], zone:[523,659,784,1047], bubblePop:[890],
  open:[392,587,784,988], victory:[523,659,784,1047,988,1047]
};
type Cue=keyof typeof sequences;
export class Audio {
  private context?: AudioContext;
  private timer=0;
  private bar=0;
  constructor(private settings:()=>Settings,private active:()=>boolean) {}

  start() {
    try {
      this.context ??= new AudioContext();
      if(this.context.state==='suspended') void this.context.resume().catch(()=>{});
      if(!this.timer) this.timer=window.setInterval(()=>this.music(),265);
    } catch { /* audio is optional */ }
  }
  resume() { if(this.context?.state==='suspended') void this.context.resume().catch(()=>{}); }
  suspend() { if(this.context) void this.context.suspend().catch(()=>{}); }
  private note(pitch:number,at:number,duration:number,volume:number,type:OscillatorType) {
    const context=this.context;
    if (!context || context.state!=='running') return;
    const oscillator=context.createOscillator();
    const gain=context.createGain();
    oscillator.type=type;
    oscillator.frequency.value=pitch;
    gain.gain.setValueAtTime(.0001,at);
    gain.gain.exponentialRampToValueAtTime(volume,at+.025);
    gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at+duration+.014);
  }
  cue(cue:Cue) {
    if (!this.settings().effects || !this.context) return;
    const now=this.context.currentTime;
    if(cue==='bubblePop') {this.note(890,now,.09,.016,'sine');return;}
    sequences[cue].forEach((pitch,i)=>this.note(pitch,now+.075*i,.24,cue==='land'?.022:.035,'sine'));
  }
  private music() {
    if (!this.context || !this.settings().music || !this.active() || document.hidden) return;
    const melody=[392,0,523,587,659,0,587,523,440,0,523,659,784,0,659,523,
      392,0,494,587,698,0,587,494,440,523,587,659,523,0,392,0];
    const step=this.bar++%melody.length;
    const pitch=melody[step];
    const now=this.context.currentTime;
    if(pitch) this.note(pitch,now,.55,.026,'sine');
    if(step%4===0) this.note([131,165,147,131,123,147,110,131][step/4],now,.9,.033,'sine');
    if(step===7 || step===25) this.note(1244,now,.15,.008,'sine');
  }
}
