import * as T from 'three';
import { Batch, cube, disc, mesh, sphere, stone, trunk } from './art';
import { bridges, chest, distance, pond, zones } from './level';
import type { Point } from './level';
import { ground } from './physics';
import { fences, houses, rng, signs } from './scenery-data';

export function buildings(batch:Batch) {
  for(const h of houses) {
    const {x,z,size:s}=h;
    const y=ground(h);
    batch.add(cube,0xb87847,x,y+.23*s,z,5.53*s,.47*s,4.9*s);
    for(let i=0;i<7;i++) {
      batch.add(cube,i%2===0?0xe9b574:0xdda36c,x,y+(.48+i*.46)*s,z,5.16*s,.46*s,4.54*s);
    }
    for(const dx of [-1,1]) for(const dz of [-1,1]) {
      batch.add(trunk,0xb2744c,x+dx*2.58*s,y+1.8*s,z+dz*2.24*s,.14*s,3.35*s,.14*s);
    }
    for(const side of [-1,1]) {
      batch.add(cube,h.colour,x+side*1.42*s,y+3.94*s,z,3.33*s,.34*s,5.47*s,0,0,-side*.52);
      for(let i=0;i<5;i++) {
        const offset=(i+.5)*.54;
        batch.add(cube,h.colour,x+side*offset*s,y+(4.84-offset*.56)*s,z, .61*s,.16*s,5.56*s,0,0,-side*.52);
      }
      batch.add(cube,0x7f4e34,x+side*2.9*s,y+3.13*s,z,.14*s,.2*s,5.52*s);
    }
    for(let i=0;i<4;i++) batch.add(cube,0xdeaa71,x,y+(3.39+i*.35)*s,z,(4.15-i*.96)*s,.37*s,4.5*s);
    batch.add(cube,0x81512e,x-.7*s,y+1.18*s,z+2.31*s,1.36*s,2.05*s,.13*s);
    batch.add(sphere,0x81512e,x-.7*s,y+2.17*s,z+2.32*s,.679*s,.42*s,.093*s);
    batch.add(cube,0xa3663e,x-.69*s,y+1.13*s,z+2.39*s,1.07*s,1.84*s,.09*s);
    batch.add(sphere,0xffcb60,x-.32*s,y+1.15*s,z+2.469*s,.09*s,.09*s,.085*s);
    batch.add(cube,0x875c3f,x+1.43*s,y+1.98*s,z+2.29*s,1.36*s,1.26*s,.11*s);
    batch.add(cube,0xffdb85,x+1.43*s,y+1.98*s,z+2.36*s,1.1*s,1.0*s,.12*s);
    batch.add(cube,0xa5724f,x+1.43*s,y+2*s,z+2.45*s,.085*s,1.04*s,.09*s);
    batch.add(cube,0xa5724f,x+1.43*s,y+2*s,z+2.45*s,1.16*s,.085*s,.09*s);
  }
}

export function rail(batch:Batch,center:Point,half:number,turn:boolean,base:(p:Point)=>number,isBridge=false) {
  const postColour= isBridge?0x8c5737:0xd6a96e;
  const boardColour= isBridge?0xb27b4f:0xefc789;
  const posts=Math.max(2,Math.ceil(half/1.1)+1);
  for(let i=0;i<posts;i++){
    const offset=(i/(posts-1)*2-1)*half;
    const p={x:center.x+(turn?0:offset),z:center.z+(turn?offset:0)};
    const y=base(p);
    batch.add(trunk,postColour,p.x,y+.67,p.z,.14,1.34,.14);
    batch.add(sphere,0xe4b674,p.x,y+1.35,p.z,.17,.13,.17);
  }
  const y=base(center);
  for (const height of [.45,1.02]) batch.add(cube,boardColour,center.x,y+height,center.z,
    (turn?.15:half*2),.15,(turn?half*2:.15));
}

export function woodwork(batch:Batch) {
  for(const f of fences) rail(batch,f,Math.max(f.halfX,f.halfZ),f.halfX<f.halfZ,ground);
  for(const b of bridges) {
    for(let i=-b.halfLength;i<=b.halfLength;i+=.44) {
      const p={x:b.x+i,z:b.z};
      batch.add(cube,Math.round(i/.44)%3===0?0xb57b50:0xce9867,p.x,ground(p)-.018,p.z,.412,.14,b.halfWidth*2);
    }
    for(const side of [-1,1]) {
      const p={x:b.x,z:b.z+side*b.halfWidth};
      rail(batch,p,b.halfLength,false,point=>ground({...point,z:b.z}),true);
    }
  }
}

export function signposts(parent:T.Group) {
  const english=['Home','Banana Forest','Mushroom Trail','Waterfall Garden','Treasure'];
  const malay=['Rumah','Hutan Pisang','Denai Cendawan','Taman Air Terjun','Harta Karun'];
  const signsByLanguage=signs.map((s,i)=>{
    const y=ground(s);
    const group=new T.Group();
    group.position.set(s.x,y,s.z);
    group.add(mesh(trunk,0xa67648,[.14,2.15,.14],[0,1.075,0]));
    for(const [language,names] of [['en',english],['ms',malay]] as const) {
      const canvas=document.createElement('canvas');
      canvas.width=384; canvas.height=115;
      const ctx=canvas.getContext('2d')!;
      ctx.fillStyle='#764525'; ctx.beginPath(); ctx.roundRect(0,0,384,115,18); ctx.fill();
      ctx.fillStyle='#f5d39a'; ctx.beginPath(); ctx.roundRect(8,8,368,99,13); ctx.fill();
      ctx.fillStyle='#3b4e29'; ctx.font='bold 30px system-ui'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText(names[Math.min(i,4)],165,56,280);
      const arrows=s.dx>0?'➜':s.dx<0?'⬅':'⬆';
      ctx.font='bold 46px system-ui'; ctx.fillText(arrows,333,56);
      const texture=new T.CanvasTexture(canvas); texture.colorSpace=T.SRGBColorSpace;
      const panel=new T.Mesh(new T.PlaneGeometry(3.35,1.0),new T.MeshBasicMaterial({map:texture,transparent:true,side:T.DoubleSide}));
      panel.position.y=1.95;
      panel.rotation.x=-.17;
      panel.visible=language==='en';
      panel.name=language;
      group.add(panel);
    }
    parent.add(group);
    return group;
  });
  return (language:string)=> {
    for(const post of signsByLanguage) for(const panel of post.children) if(panel.name) panel.visible=panel.name===language;
  };
}

export function flags(parent:T.Group) {
  const random=rng(998);
  const colors=[0xff8c70,0xe9c343,0x70bd9e,0xa98cc7,0xffac70];
  for(const [a,b] of [[{x:59,z:-51},{x:70,z:-42}],[{x:71,z:-54},{x:82,z:-49}],[{x:-78,z:36},{x:-65,z:39}]]) {
    for(const p of [a,b]) {
      parent.add(mesh(trunk,0x9e6844,[.095,4.5,.095],[p.x,ground(p)+2.25,p.z]));
      parent.add(mesh(sphere,0xf4c75a,[.17,.17,.17],[p.x,ground(p)+4.6,p.z]));
    }
    const points:T.Vector3[]=[];
    const len=distance(a,b);
    const angle=Math.atan2(a.z-b.z,b.x-a.x);
    for(let i=0;i<=18;i++) {
      const k=i/18;
      const x=a.x+(b.x-a.x)*k;
      const z=a.z+(b.z-a.z)*k;
      const y=ground(a)*(1-k)+ground(b)*k+4.45-.72*Math.sin(k*Math.PI);
      points.push(new T.Vector3(x,y,z));
      if(i%2===0 && i!==18) {
        const geometry=new T.BufferGeometry();
        geometry.setAttribute('position',new T.Float32BufferAttribute([-.39,0,0,.39,0,0,.05,-.66,0],3));
        geometry.computeVertexNormals();
        const flag=new T.Mesh(geometry,new T.MeshStandardMaterial({color:colors[Math.floor(random()*colors.length)],side:T.DoubleSide}));
        flag.position.set(x+Math.cos(angle)*len/36,y,z-Math.sin(angle)*len/36);
        flag.rotation.y=angle; parent.add(flag);
      }
    }
    parent.add(new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:0x925f47})));
  }
}

export function landmarks(batch:Batch,parent:T.Group) {
  for(const [idx,zone] of zones.entries()) {
    const p=zone.checkpoint;
    const x=p.x,z=p.z,y=ground(p);
    batch.add(disc,0xc99e65,x,y+.07,z,1.15,.14,1.15);
    batch.add(disc,0xffdea0,x,y+.15,z,.9,.095,.9);
    batch.add(trunk,0xc19758,x-.63,y+1.03,z-.38,.085,1.86,.085);
    batch.add(sphere,0xffe18a,x-.63,y+2.02,z-.38,.16,.16,.16);
    const flag=new T.Shape();
    flag.moveTo(0,0); flag.lineTo(.91,-.34); flag.lineTo(0,-.67); flag.closePath();
    const object=new T.Mesh(new T.ShapeGeometry(flag),new T.MeshStandardMaterial({
      color:[0xe99054,0x66b78a,0xbb82bd,0x6fbbce,0xe6b64e][idx],side:T.DoubleSide
    }));
    object.position.set(x-.61,y+1.86,z-.38);
    parent.add(object);
  }
  const y=ground(chest);
  batch.add(disc,0xd8ac65,chest.x,y+.08,chest.z,3.45,.17,3.45);
  batch.add(disc,0xf4d38b,chest.x,y+.18,chest.z,2.77,.09,2.77);
  for(let i=0;i<38;i++) {
    const a=i*Math.PI*2/38;
    batch.add(stone,i%2?0xf1c98d:0xc99f69,chest.x+3.35*Math.cos(a),y+.21,chest.z+3.35*Math.sin(a),.29,.15,.26,a);
  }
  for(let i=0;i<17;i++) {
    const a=i*.71;
    const p={x:pond.x+Math.cos(a)*(11.4+i%3*.37),z:pond.z+Math.sin(a)*(11.4+i%3*.37)};
    batch.add(sphere,0xff9eaa,p.x,ground(p)+.17,p.z,.32,.2,.32);
  }
}
