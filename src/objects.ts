import * as T from 'three';
import { cube, mesh, sphere } from './art';
import { chest } from './level';
import { ground } from './physics';

class BananaCurve extends T.Curve<T.Vector3> {
  constructor() { super(); }
  getPoint(t:number,target=new T.Vector3()) {
    const a=(t-.5)*2.34;
    return target.set(Math.sin(a)*.67,(1-Math.cos(a))*.73-.22,0);
  }
}
const curve=new BananaCurve();
const bananaSkin=new T.TubeGeometry(curve,18,.137,8,false);
const bananaYellow=new T.MeshStandardMaterial({color:0xffd533,roughness:.69,emissive:0x402501,emissiveIntensity:.25});
const bananaRidge=new T.MeshStandardMaterial({color:0xffed8f,roughness:.73});
const tipMat=new T.MeshStandardMaterial({color:0x956531,roughness:.83});
export function bananaModel() {
  const object=new T.Group();
  object.add(new T.Mesh(bananaSkin,bananaYellow));
  const ridge=curve.getPoints(17).map(p=>p.add(new T.Vector3(0,.043,.126)));
  const highlight=new T.TubeGeometry(new T.CatmullRomCurve3(ridge),15,.024,5,false);
  object.add(new T.Mesh(highlight,bananaRidge));
  for(const t of [0,1]) {
    const tip=new T.Mesh(sphere,tipMat);
    tip.position.copy(curve.getPoint(t));
    tip.scale.set(t===0?.125:.082,.125,.105);
    tip.position.x+=t===0?-.031:.03;
    object.add(tip);
  }
  return object;
}
const sharedBanana=bananaModel();
export function banana() { return sharedBanana.clone(true); }

export function treasure() {
  const group=new T.Group();
  group.position.set(chest.x,ground(chest)+.21,chest.z);
  const wood=0x9e5934;
  const gold=0xffc655;
  group.add(mesh(cube,gold,[2.42,1.03,1.57],[0,.53,0]));
  group.add(mesh(cube,wood,[2.22,.71,1.61],[0,.53,0]));
  group.add(mesh(cube,0x422e29,[2.09,.1,1.37],[0,1,0]));
  for(const x of [-.77,.77]) group.add(mesh(cube,gold,[.2,.97,1.64],[x,.55,0]));
  const lid=new T.Group();
  lid.position.set(0,1,-.77);
  const arc=new T.CylinderGeometry(.79,.79,2.43,16,1,false,0,Math.PI);
  const top=mesh(arc,0xdf923c,[1,1,1],[0,0,.77]);
  top.rotation.set(Math.PI/2,0,Math.PI/2,'XYZ');
  lid.add(top);
  for(const x of [-.77,.77]) {
    const band=mesh(new T.CylinderGeometry(.803,.803,.19,16,1,false,0,Math.PI),gold,[1,1,1],[x,0,.77]);
    band.rotation.copy(top.rotation);
    lid.add(band);
  }
  lid.add(mesh(cube,gold,[.51,.63,.13],[0,.19,1.58]));
  lid.add(mesh(sphere,0x664222,[.095,.13,.038],[0,.19,1.66]));
  group.add(lid);
  return {group,lid};
}
