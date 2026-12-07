import './base.css';
import './expansion.css';
import './minimap.css';
import './pwa.css';
import './brand.css';
import './character-picker.css';
import { Game } from './game';
import { Pwa, restoreUpdateView } from './pwa';

const game=new Game(document.querySelector<HTMLElement>('#app')!);
const pwa=new Pwa(game);
pwa.start();
void game.start(pwa,restoreUpdateView());
