export class LandscapeGate {
  private attempted=false;
  private readonly mobile=matchMedia('(pointer: coarse) and (hover: none)');
  constructor(update:()=>void) {
    window.addEventListener('resize',update);
    window.screen.orientation?.addEventListener('change',update);
    this.mobile.addEventListener('change',update);
  }
  get required() {
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||this.mobile.matches;
  }
  get blocked() { return this.required&&window.innerHeight>window.innerWidth; }
  request() {
    if(this.attempted||!this.required) return;
    this.attempted=true;
    const orientation=window.screen.orientation as ScreenOrientation & {lock?:(value:string)=>Promise<void>};
    try { void orientation?.lock?.('landscape').catch(()=>{}); } catch { /* use the viewport gate */ }
  }
}
