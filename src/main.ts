import './base.css';
import './expansion.css';
import './minimap.css';
import { Game } from './game';

const game=new Game(document.querySelector<HTMLElement>('#app')!);
void game.start();
if(import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load',()=>{
    void navigator.serviceWorker.register('/sw.js').then(async registration=>{
      const ready=await navigator.serviceWorker.ready;
      if(ready.active && registration.active) game.offlineReady();
    }).catch(()=>{ /* the jungle still works online */ });
  });
}
