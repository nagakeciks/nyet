import * as T from 'three';
import { sphere } from './art';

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
