import type { Object3D } from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';

export const cyclingGeometry:Readonly<{maxSteer:number;frontRadius:number;rearRadius:number;halfTrack:number;wheelbase:number}>;
export interface CyclingRig {
  readonly root:Object3D;
  readonly phase:number;
  poseSitIdle(time?:number):void;
  samplePhase(radians:number,steer?:number):void;
  update(seconds:number,frontSpeed:number,steer?:number,sample?:boolean):{rearTravel:number;yaw:number};
  dispose():void;
}
export function createCyclingRig(gltf:Pick<GLTF,'animations'>&{scene:Object3D},centerClip?:'Pedal_Loop'|'Pedal_Loop_Fast'):CyclingRig;
