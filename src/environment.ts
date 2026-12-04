import * as T from 'three';
import { distance } from './level';
import type { BananaSpec, Point } from './level';
import type { CameraObstacles } from './camera-obstacles';

export interface Environment {
  root:T.Group;
  terrain:T.Mesh;
  cameraObstacles:CameraObstacles;
  collectibles:Map<string,T.Group>;
  language:(id:string)=>void;
  restoreRainbow?:(amount:number)=>void;
  update:(time:number,p:Point,collected:Set<string>,low:boolean)=>void;
}
export function updateCollectibles(items:BananaSpec[],objects:Map<string,T.Group>,height:(p:Point)=>number,
  t:number,p:Point,collected:Set<string>,float=.86) {
  for(const [i,item] of items.entries()) {
    const object=objects.get(item.id)!;
    object.visible=!collected.has(item.id)&&distance(p,item)<65;
    if(object.visible) {
      object.rotation.y=t*1.13+i*.69;
      object.position.y=height(item)+float+Math.sin(t*2.65+i)*.16;
    }
  }
}
export function disposeScenery(root:T.Object3D) {
  const geometry=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>();
  root.traverse(child=>{
    if(child instanceof T.InstancedMesh) child.dispose();
    if(child instanceof T.Mesh||child instanceof T.Line) {
      geometry.add(child.geometry);
      const items=Array.isArray(child.material)?child.material:[child.material];
      for(const material of items) {
        materials.add(material);
        for(const value of Object.values(material)) if(value instanceof T.Texture) textures.add(value);
      }
    }
  });
  for(const item of geometry) item.dispose();
  for(const item of materials) item.dispose();
  for(const item of textures) item.dispose();
  root.removeFromParent();
}
