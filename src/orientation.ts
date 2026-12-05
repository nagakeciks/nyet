export class LandscapeGate {
  private attempted=false;
  private readonly portrait=matchMedia('(orientation: portrait)');
  private readonly mobile=matchMedia('(pointer: coarse) and (hover: none)');
  private resumeLoad?:()=>void;

  constructor(update:()=>void) {
    const changed=()=>{
      update();
      if(this.blocked) return;
      const resume=this.resumeLoad;
      this.resumeLoad=undefined;
      resume?.();
    };
    this.portrait.addEventListener('change',changed);
    window.addEventListener('resize',changed);
    window.visualViewport?.addEventListener('resize',changed);
    this.mobile.addEventListener('change',changed);
    window.screen.orientation?.addEventListener('change',changed);
    window.addEventListener('pageshow',changed);
    document.addEventListener('visibilitychange',changed);
  }

  get required() {
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||this.mobile.matches||
      (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  }
  get blocked() { return this.required&&window.innerHeight>window.innerWidth; }

  waitForLandscape() {
    if(this.blocked) return new Promise<void>(resume=>{this.resumeLoad=resume;});
  }

  request() {
    if(this.attempted||!this.required) return;
    this.attempted=true;
    const orientation=window.screen.orientation as ScreenOrientation & {lock?:(value:string)=>Promise<void>};
    try { void orientation?.lock?.('landscape').catch(()=>{}); } catch { /* use the viewport gate */ }
  }
}
