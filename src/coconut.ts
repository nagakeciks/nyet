import * as T from 'three';
import { sphere } from './art';

const husks=[0xa87042,0xa77847,0x8c9b52,0xbc8248].map(color=>new T.MeshStandardMaterial({color,roughness:.82}));
const fibre=new T.MeshStandardMaterial({color:0xe3b87e,roughness:.84});
const eye=new T.MeshStandardMaterial({color:0x603921,roughness:.86});
const glint=new T.MeshStandardMaterial({color:0xffdaa7,roughness:.72});
const fruit=husks.map(material=>{
  const object=new T.Group();
  const exterior=new T.Mesh(sphere,material);
  exterior.scale.set(.40,.47,.36);object.add(exterior);
  const patch=new T.Mesh(sphere,fibre);
  patch.position.set(0,.35,.10);patch.scale.set(.238,.113,.22);
  patch.rotation.x=.36;object.add(patch);
  for(const [x,z] of [[-.092,.025],[.093,.039],[.005,.151]]) {
    const dimple=new T.Mesh(sphere,eye);
    dimple.position.set(x,Math.abs(x)>.05?.449:.465,z);dimple.scale.set(.033,.021,.031);object.add(dimple);
  }
  const shine=new T.Mesh(sphere,glint);
  shine.position.set(-.256,.219,.205);shine.scale.set(.053,.15,.026);
  shine.rotation.set(.38,-.5,-.54);object.add(shine);
  return object;
});
export const coconut=(variant=0)=>fruit[variant%fruit.length].clone(true);
