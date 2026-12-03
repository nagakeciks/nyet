import { normalized } from './physics';

const keys: Record<string,[number,number]> = {
  KeyW:[0,-1],ArrowUp:[0,-1],KeyS:[0,1],ArrowDown:[0,1],
  KeyA:[-1,0],ArrowLeft:[-1,0],KeyD:[1,0],ArrowRight:[1,0]
};
export class Input {
  private keyboard=new Set<string>();
  private directions=new Map<number,[number,number]>();
  private joystickId: number|null=null;
  private stick={x:0,z:0};
  private jump=false;
  deadZone=.15;

  constructor(private joystick: HTMLElement, private knob: HTMLElement, controls: HTMLElement,
    private canMove: () => boolean, commands: (action:'pause'|'restart')=>void) {
    window.addEventListener('keydown',event=>{
      const interactive=(event.target as HTMLElement | null)?.closest('input, select, textarea, button');
      if (event.code==='Escape') { if(!event.repeat)commands('pause'); return; }
      if (!this.canMove() || (interactive && event.code==='Space')) return;
      if (keys[event.code] || event.code==='Space' || event.code==='KeyR') event.preventDefault();
      if (keys[event.code]) this.keyboard.add(event.code);
      if (event.code==='Space' && !event.repeat) this.jump=true;
      if (event.code==='KeyR' && !event.repeat && !interactive) commands('restart');
    });
    window.addEventListener('keyup',event=>this.keyboard.delete(event.code));
    window.addEventListener('blur',()=>this.reset());
    screen.orientation?.addEventListener('change',()=>this.reset());
    window.addEventListener('orientationchange',()=>this.reset());
    document.addEventListener('visibilitychange',()=>{if (document.hidden) this.reset();});

    const moveStick=(event:PointerEvent)=>{
      const rect=joystick.getBoundingClientRect();
      const radius=rect.width*.36;
      const rawX=(event.clientX-rect.left-rect.width/2)/radius;
      const rawZ=(event.clientY-rect.top-rect.height/2)/radius;
      const magnitude=Math.hypot(rawX,rawZ);
      const displacement=normalized(rawX,rawZ);
      this.knob.style.transform='translate('+displacement.x*radius+'px,'+displacement.z*radius+'px)';
      const strength=Math.max(0,(Math.min(1,magnitude)-this.deadZone)/(1-this.deadZone));
      this.stick=magnitude ? {x:rawX/magnitude*strength,z:rawZ/magnitude*strength} : {x:0,z:0};
    };
    joystick.addEventListener('pointerdown',event=>{
      if (!this.canMove() || this.joystickId!==null) return;
      event.preventDefault();
      this.joystickId=event.pointerId;
      joystick.setPointerCapture(event.pointerId);
      moveStick(event);
    });
    joystick.addEventListener('pointermove',event=>{if (event.pointerId===this.joystickId) moveStick(event);});
    for(const name of ['pointerup','pointercancel','lostpointercapture'] as const) {
      joystick.addEventListener(name,event=>{if (event.pointerId===this.joystickId) this.resetStick();});
    }

    for (const button of controls.querySelectorAll<HTMLButtonElement>('button[data-direction]')) {
      const [x,z]=(button.dataset.direction ?? '0,0').split(',').map(Number);
      const held=new Set<number>();
      button.addEventListener('pointerdown',event=>{
        if (!this.canMove()) return;
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        this.directions.set(event.pointerId,[x,z]);
        held.add(event.pointerId);
        button.classList.add('held');
      });
      for(const name of ['pointerup','pointercancel','lostpointercapture'] as const) {
        button.addEventListener(name,event=>{
          this.directions.delete(event.pointerId);
          held.delete(event.pointerId);
          button.classList.toggle('held',held.size>0);
        });
      }
    }
    controls.querySelector<HTMLButtonElement>('#jump')?.addEventListener('pointerdown',event=>{
      if (!this.canMove()) return;
      event.preventDefault();
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      this.jump=true;
    });
  }

  private resetStick() {
    this.joystickId=null;
    this.stick={x:0,z:0};
    this.knob.style.transform='';
  }
  reset() {
    const pointer=this.joystickId;
    this.resetStick();
    if (pointer!==null && this.joystick.hasPointerCapture(pointer)) this.joystick.releasePointerCapture(pointer);
    for (const button of document.querySelectorAll<HTMLButtonElement>('button.held')) {
      for(const id of this.directions.keys()) if(button.hasPointerCapture(id)) button.releasePointerCapture(id);
      button.classList.remove('held');
    }
    this.keyboard.clear();
    this.directions.clear();
    this.jump=false;
  }
  sample() {
    let x=this.stick.x;
    let z=this.stick.z;
    const horizontal = Number(this.keyboard.has('KeyD')||this.keyboard.has('ArrowRight'))-Number(this.keyboard.has('KeyA')||this.keyboard.has('ArrowLeft'));
    const vertical = Number(this.keyboard.has('KeyS')||this.keyboard.has('ArrowDown'))-Number(this.keyboard.has('KeyW')||this.keyboard.has('ArrowUp'));
    x+=horizontal;
    z+=vertical;
    for (const [dx,dz] of this.directions.values()) { x+=dx; z+=dz; }
    const jump=this.jump;
    this.jump=false;
    return { move:normalized(x,z), jump };
  }
}
