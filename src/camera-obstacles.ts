import * as T from 'three';

const cellSize=8;
const expansion=.26;
const fadeOpacity=.24;
const sightOffsets=[0,-1,1];
const worldBounds=new T.Box3();

export class FoliagePart {
  readonly bounds=new T.Box3();
  readonly pieces:{geometry:T.BufferGeometry;matrix:T.Matrix4}[]=[];
  private readonly slots:{attribute:T.InstancedBufferAttribute;index:number}[]=[];
  opacity=1;

  include(geometry:T.BufferGeometry,matrix:T.Matrix4) {
    if(!geometry.boundingBox) geometry.computeBoundingBox();
    this.bounds.union(worldBounds.copy(geometry.boundingBox!).applyMatrix4(matrix));
    this.pieces.push({geometry,matrix});
  }

  bind(attribute:T.InstancedBufferAttribute,index:number) {
    this.slots.push({attribute,index});
  }

  fade(obstructed:boolean,dt:number) {
    const target=obstructed?fadeOpacity:1;
    const opacity=this.opacity+(target-this.opacity)*(1-Math.exp(-dt*(obstructed?18:7)));
    this.opacity=Math.abs(opacity-target)<.009?target:opacity;
    for(const {attribute,index} of this.slots) {
      attribute.setX(index,this.opacity);
      attribute.needsUpdate=true;
    }
  }
}

interface Cell { solid:T.Box3[]; foliage:FoliagePart[] }
export class CameraObstacles {
  private readonly grid=new Map<string,Cell>();
  private readonly solid=new Set<T.Box3>();
  private readonly foliage=new Set<FoliagePart>();
  private readonly obscured=new Set<FoliagePart>();
  private readonly faded=new Set<FoliagePart>();
  private readonly ray=new T.Ray();
  private readonly expanded=new T.Box3();
  private readonly hit=new T.Vector3();
  private readonly direction=new T.Vector3();
  private readonly side=new T.Vector3();
  private readonly shoulder=new T.Vector3();
  private readonly raycaster=new T.Raycaster();
  private readonly probe=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({side:T.DoubleSide}));
  private readonly hits:T.Intersection[]=[];
  get fadedCount() { return this.faded.size; }
  checked=0;

  addSolid(x:number,z:number,bottom:number,top:number,halfX:number,halfZ:number) {
    const box=new T.Box3(new T.Vector3(x-halfX,bottom,z-halfZ),new T.Vector3(x+halfX,top,z+halfZ));
    this.forCells(box.min.x,box.min.z,box.max.x,box.max.z,cell=>cell.solid.push(box),true);
  }

  addFoliage(part:FoliagePart) {
    const {min,max}=part.bounds;
    if(!part.bounds.isEmpty()) this.forCells(min.x,min.z,max.x,max.z,cell=>cell.foliage.push(part),true);
  }

  private forCells(minX:number,minZ:number,maxX:number,maxZ:number,visit:(cell:Cell)=>void,create=false) {
    for(let z=Math.floor((minZ-expansion)/cellSize);z<=Math.floor((maxZ+expansion)/cellSize);z++) {
      for(let x=Math.floor((minX-expansion)/cellSize);x<=Math.floor((maxX+expansion)/cellSize);x++) {
        const key=x+','+z;
        let cell=this.grid.get(key);
        if(!cell&&create) { cell={solid:[],foliage:[]}; this.grid.set(key,cell); }
        if(cell) visit(cell);
      }
    }
  }

  private query(from:T.Vector3,to:T.Vector3,includeFoliage:boolean) {
    this.solid.clear();
    this.foliage.clear();
    this.forCells(Math.min(from.x,to.x),Math.min(from.z,to.z),Math.max(from.x,to.x),Math.max(from.z,to.z),cell=>{
      if(includeFoliage) for(const part of cell.foliage) this.foliage.add(part);
      else for(const box of cell.solid) this.solid.add(box);
    });
    this.direction.subVectors(to,from);
    const length=this.direction.length();
    if(length>0) this.direction.multiplyScalar(1/length);
    return length;
  }

  clearance(from:T.Vector3,to:T.Vector3) {
    const length=this.query(from,to,false);
    this.checked=this.solid.size;
    this.ray.set(from,this.direction);
    let limit=length;
    for(const box of this.solid) {
      this.expanded.copy(box).expandByScalar(expansion);
      if(this.expanded.containsPoint(from)) {
        // The player can stand inside a roof's padded footprint. Only block an eye
        // that fails to leave that volume.
        if(this.expanded.containsPoint(to)) limit=0;
        continue;
      }
      if(this.ray.intersectBox(this.expanded,this.hit)) limit=Math.min(limit,from.distanceTo(this.hit)-.08);
    }
    return Math.max(0,limit);
  }

  firstFoliage(from:T.Vector3,to:T.Vector3) {
    const distance=this.query(from,to,true);
    this.checked+=this.foliage.size;
    this.raycaster.set(from,this.direction);
    this.raycaster.far=distance;
    let first=distance;
    for(const part of this.foliage) first=Math.min(first,this.intersection(part));
    return first;
  }

  private intersection(part:FoliagePart) {
    if(!this.raycaster.ray.intersectBox(part.bounds,this.hit)||
       this.hit.distanceTo(this.raycaster.ray.origin)>this.raycaster.far&&!part.bounds.containsPoint(this.raycaster.ray.origin)) return Infinity;
    let distance=Infinity;
    for(const {geometry,matrix} of part.pieces) {
      this.probe.geometry=geometry;
      this.probe.matrixWorld.copy(matrix);
      this.hits.length=0;
      this.probe.raycast(this.raycaster,this.hits);
      for(const hit of this.hits) distance=Math.min(distance,hit.distance);
    }
    return distance;
  }

  updateFading(body:T.Vector3,eye:T.Vector3,shoulderWidth:number,dt:number,active=true) {
    this.obscured.clear();
    if(active) {
      this.side.subVectors(eye,body);
      this.side.set(this.side.z,0,-this.side.x).normalize().multiplyScalar(shoulderWidth);
      for(const offset of sightOffsets) {
        this.shoulder.copy(body).addScaledVector(this.side,offset);
        const distance=this.query(this.shoulder,eye,true);
        this.checked+=this.foliage.size;
        this.raycaster.set(this.shoulder,this.direction);
        this.raycaster.far=distance;
        for(const part of this.foliage) {
          if(!this.obscured.has(part)&&this.intersection(part)<distance) this.obscured.add(part);
        }
      }
    }
    for(const part of this.obscured) this.faded.add(part);
    for(const part of this.faded) {
      part.fade(this.obscured.has(part),dt);
      if(part.opacity===1&&!this.obscured.has(part)) this.faded.delete(part);
    }
  }
}
