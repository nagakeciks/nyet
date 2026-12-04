import * as T from 'three';

const palette=[0xf48f9d,0x5cbde0,0xa18bdd,0xffe4a5,0xffa16b];
const materials=palette.map(color=>new T.MeshStandardMaterial({color,roughness:.74,side:T.DoubleSide,vertexColors:true}));
const geometry=new T.BufferGeometry();
{
  const positions:number[]=[],indices:number[]=[],tints:number[]=[];
  const radial=6,segments=20;
  for(let i=0;i<=radial;i++) for(let j=0;j<=segments;j++) {
    const r=i/radial,angle=(j/segments-.5)*2.36;
    const rib=Math.cos(j*Math.PI)*.045*r;
    const edge=r*(.84+.3*Math.cos(angle));
    positions.push(Math.sin(angle)*edge*.75,
      .10+.36*Math.sin(r*2.4)*Math.cos(angle*.76)+rib,
      -.48+Math.cos(angle)*edge*.9);
    const tint=.85+.15*r+.08*Math.cos(j*Math.PI);
    tints.push(tint,tint,tint);
    if(i>0&&j>0) {
      const n=i*(segments+1)+j;
      indices.push(n,n-1,n-segments-2,n,n-segments-2,n-segments-1);
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
}
export function shell(index:number) {
  const group=new T.Group();
  const object=new T.Mesh(geometry,materials[index%materials.length]);
  object.rotation.x=-.42;
  group.add(object);
  return group;
}
