import { normalized } from './physics';

export type MovementSource='none'|'keyboard'|'buttons'|'joystick'|'tap'|'cinematic';

const keys: Record<string,[number,number]> = {
  KeyW:[0,-1],ArrowUp:[0,-1],KeyS:[0,1],ArrowDown:[0,1],
  KeyA:[-1,0],ArrowLeft:[-1,0],KeyD:[1,0],ArrowRight:[1,0]
};
export class Input {
  private keyboard=new Set<string>();
  private blockedKeys=new Set<string>();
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
      if (!this.canMove()) {
        if(keys[event.code]) this.blockedKeys.add(event.code);
        return;
      }
      if(!event.repeat) this.blockedKeys.delete(event.code);
      if ((interactive&&event.code==='Space')||this.blockedKeys.has(event.code)) return;
      if (keys[event.code] || event.code==='Space' || event.code==='KeyR') event.preventDefault();
      if (keys[event.code]) this.keyboard.add(event.code);
      if (event.code==='Space' && !event.repeat) this.jump=true;
      if (event.code==='KeyR' && !event.repeat && !interactive) commands('restart');
    });
    window.addEventListener('keyup',event=>{
      this.keyboard.delete(event.code);
      this.blockedKeys.delete(event.code);
    });
    window.addEventListener('blur',()=>this.reset());
    screen.orientation?.addEventListener('change',()=>this.reset());
    window.addEventListener('orientationchange',()=>this.reset());
    document.addEventListener('visibilitychange',()=>{if (document.hidden) this.reset();});

    for(const type of ['contextmenu','dragstart','selectstart']) {
      controls.addEventListener(type,event=>event.preventDefault());
    }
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
      if (!this.canMove() || event.button!==0 || this.joystickId!==null) return;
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
        if (!this.canMove() || event.button!==0) return;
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
    const jumpButton=controls.querySelector<HTMLButtonElement>('#jump');
    jumpButton?.addEventListener('click',event=>{
      if(event.detail===0 && this.canMove()) this.jump=true;
    });
    jumpButton?.addEventListener('pointerdown',event=>{
      if (!this.canMove() || event.button!==0) return;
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
    for(const key of this.keyboard) this.blockedKeys.add(key);
    this.keyboard.clear();
    this.directions.clear();
    this.jump=false;
  }
  sample() {
    const jump=this.jump;
    this.jump=false;
    if(this.keyboard.size) {
      const x=Number(this.keyboard.has('KeyD')||this.keyboard.has('ArrowRight'))-
        Number(this.keyboard.has('KeyA')||this.keyboard.has('ArrowLeft'));
      const z=Number(this.keyboard.has('KeyS')||this.keyboard.has('ArrowDown'))-
        Number(this.keyboard.has('KeyW')||this.keyboard.has('ArrowUp'));
      return {move:normalized(x,z),jump,source:'keyboard' as const,manual:true};
    }
    if(this.directions.size) {
      let x=0,z=0;
      for(const [dx,dz] of this.directions.values()) { x+=dx; z+=dz; }
      return {move:normalized(x,z),jump,source:'buttons' as const,manual:true};
    }
    const active=Math.hypot(this.stick.x,this.stick.z)>.005;
    const source=active?'joystick':jump?'keyboard':'none';
    return {move:this.stick,jump,source:source as MovementSource,manual:active||jump};
  }
}

export function onWorldTap(canvas:HTMLCanvasElement,active:()=>boolean,select:(x:number,y:number)=>void,drag?:(delta:number)=>void) {
  let pointer:{id:number;x:number;y:number;last:number;time:number;moved:boolean}|undefined;
  canvas.addEventListener('pointerdown',event=>{
    if(!active() || !event.isPrimary || event.button!==0 || pointer) return;
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,last:event.clientX,time:performance.now(),moved:false};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    if(pointer?.id!==event.pointerId) return;
    const dx=event.clientX-pointer.x,dy=event.clientY-pointer.y;
    if(!pointer.moved&&Math.hypot(dx,dy)<=12) return;
    pointer.moved=true;
    if(active()&&Math.abs(dx)>=Math.abs(dy)*1.2) drag?.(event.clientX-pointer.last);
    pointer.last=event.clientX;
  });
  canvas.addEventListener('pointerup',event=>{
    if(pointer?.id!==event.pointerId) return;
    const tap=pointer;
    pointer=undefined;
    if(active() && !tap.moved && performance.now()-tap.time<520 && Math.hypot(event.clientX-tap.x,event.clientY-tap.y)<12) {
      select(event.clientX,event.clientY);
    }
  });
  for(const type of ['pointercancel','lostpointercapture'] as const) {
    canvas.addEventListener(type,event=>{ if(pointer?.id===event.pointerId) pointer=undefined; });
  }
  for(const type of ['contextmenu','dragstart','selectstart']) {
    canvas.addEventListener(type,event=>{ if(active()) event.preventDefault(); });
  }
  return ()=>{
    const id=pointer?.id;
    pointer=undefined;
    if(id!==undefined&&canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  };
}
