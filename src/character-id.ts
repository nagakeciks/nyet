export const characterIds=['nyet','noah'] as const;
export type CharacterId=typeof characterIds[number];
export const otherCharacter=(id:CharacterId):CharacterId=>id==='nyet'?'noah':'nyet';

export const characters={
  nyet:{name:'Nyet',height:2.27,model:'/assets/models/monkey-draco.glb',portrait:'/assets/portraits/nyet.webp',
    clips:{walking:'Walking',running:'Running',jumping:'Jump_Over_Obstacle'},
    stride:{walking:2.25,running:5.1},description:'nyetDescription',play:'playNyet'},
  noah:{name:'Noah',height:2.20,model:'/assets/characters/noah/Noah.glb',portrait:'/assets/portraits/noah.webp',
    clips:{walking:'Walking',running:'Running',jumping:'Jump_Over_Obstacle_2'},
    stride:{walking:1.70,running:5.95},description:'noahDescription',play:'playNoah'}
} as const;
