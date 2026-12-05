import type { DinosaurFamily } from './dinosaur-land';

const silhouettes:Record<DinosaurFamily,string>={
  triceratops:'M2 17l4-4 3 1 2-4 5-2 3 2 1-4 2 5 2-1-2 4 1 4-5 2-2-2v4h-3l-1-4H9v4H6v-5z',
  brachiosaurus:'M1 18l5-4 5-3 4 2 2-5V4l2-2h4l1 3-3 1-1 10-2 2v5h-3v-4h-4l-1 4H7v-5l-5 2z',
  stegosaurus:'M1 18l4-5 1-5 3 3 1-6 3 4 2-5 2 6 2-3v5l3 1 2 3-2 2h-3v4h-3v-3h-5l-1 3H7v-5l-5 3z',
  trex:'M1 19l6-6 4-2 4-1V5l3-3 5 1 1 5-5 1 1 2 3 2-2 1-3-1-3 4 1 5h-5l1-2-1-3-4 1-5 3z'
};
export const dinosaurIcon=(family:DinosaurFamily)=>'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="'+silhouettes[family]+'"/></svg>';
export const dinosaurSilhouette=(family:DinosaurFamily)=>silhouettes[family];
