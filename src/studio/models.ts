import * as THREE from 'three';
import type { Rig } from '../sim/rig';
import type { StickmanView } from '../sim/view';
import type { Look } from './cast';
export function disposeTree(root:THREE.Object3D) {
  const geometries=new Set<THREE.BufferGeometry>(), materials=new Set<THREE.Material>(), textures=new Set<THREE.Texture>();
  root.traverse(obj=>{if(obj instanceof THREE.Mesh){
    geometries.add(obj.geometry);
    for(const m of Array.isArray(obj.material)?obj.material:[obj.material])materials.add(m);
  }});
  for(const m of materials){for(const v of Object.values(m))if(v instanceof THREE.Texture)textures.add(v);m.dispose();}
  for(const g of geometries)g.dispose();
  for(const t of textures)t.dispose();
}

class Shapes {
  private palette=new Map<string,THREE.MeshStandardMaterial>();
  material(hex:string){
    let m=this.palette.get(hex);
    if(!m){m=new THREE.MeshStandardMaterial({color:hex,roughness:0.88});this.palette.set(hex,m);}
    return m;
  }
  mesh(parent:THREE.Object3D,g:THREE.BufferGeometry,c:string,x=0,y=0,z=0){
    const mesh=new THREE.Mesh(g,this.material(c));mesh.position.set(x,y,z);
    mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  box(p:THREE.Object3D,c:string,x:number,y:number,z:number,w:number,h:number,d:number){
    return this.mesh(p,new THREE.BoxGeometry(w,h,d),c,x,y,z);
  }
  oval(p:THREE.Object3D,c:string,x:number,y:number,z:number,w:number,h:number,d:number){
    const m=this.mesh(p,new THREE.SphereGeometry(1,24,16),c,x,y,z);m.scale.set(w,h,d);return m;
  }
  tube(p:THREE.Object3D,c:string,x:number,y:number,z:number,top:number,bottom:number,h:number,depth=1){
    const m=this.mesh(p,new THREE.CylinderGeometry(top,bottom,h,32),c,x,y,z);m.scale.z=depth;return m;
  }
}

export class Wardrobe {
  private jacket=new THREE.Group();
  private shoes=[new THREE.Group(),new THREE.Group()];
  constructor(readonly look:Look, readonly view:StickmanView) {
    const v=view,b=new Shapes(),h=v.headGroup,j=this.jacket;
    v.group.scale.setScalar(look.scale);v.group.add(j,...this.shoes);
    const body=b.material(look.shirt), pants=b.material(look.pants);
    for(const m of [v.torsoCyl,v.chestCap,v.pelvisCap])m.material=body;
    (v.headBall.material as THREE.MeshToonMaterial).color.set(look.skin);
    h.traverse(o=>{if(o instanceof THREE.Mesh && (o.name==='Ear'||o.name==='Hair'))o.material.color.set(o.name==='Ear'?look.skin:look.hair);});
    const hands=b.material(look.skin);
    for(let i=0;i<2;i++){
      v.hands[i].material=hands;
      for(const m of [v.thigh[i],v.shin[i],v.knees[i],v.hips[i]])m.material=pants;
      // Anak mesh mengikuti panjang dan rotasi segmen animasi.
      const longSleeve=['bayu','ari','dimas','raka','ayu','luna'].includes(look.id);
      b.tube(v.upper[i],look.shirt,0,longSleeve?0:-0.21,0,1.60,1.46,longSleeve?1.04:0.60);
      if(longSleeve)b.tube(v.fore[i],look.shirt,0,-0.04,0,1.42,1.22,0.92);
      b.tube(v.thigh[i],look.pants,0,0,0,1.60,1.37,1.02);
      b.tube(v.shin[i],look.pants,0,-0.02,0,1.37,1.18,0.97);
      b.oval(this.shoes[i],look.trim,0,0.027,0,0.046,0.040,0.106);
      b.oval(this.shoes[i],'#393439',0,0.010,0,0.047,0.017,0.109);
    }
    b.tube(j,look.shirt,0,0,0,0.139,0.148,0.395,0.80);
    b.tube(j,look.trim,0,0.177,0,0.124,0.137,0.032,0.81);
    const strap=(color:string,angle:number)=>{const m=b.box(j,color,0,0,0.116,0.028,0.39,0.014);m.rotation.z=angle;};
    switch(look.id) {
      case 'nara':
        strap('#44382e',-0.32);b.box(j,'#31393b',0,-0.043,0.143,0.14,0.086,0.057);
        b.oval(j,'#9eaa9c',0,-0.043,0.179,0.040,0.039,0.021);b.oval(j,'#20323b',0,-0.043,0.192,0.027,0.027,0.015);break;
      case 'bayu':
        b.tube(h,look.shirt,0,0.138,-0.003,0.177,0.184,0.115,1.06);
        b.oval(h,look.shirt,0,0.192,-0.006,0.186,0.037,0.193);
        b.tube(h,look.trim,0,0.105,0,0.183,0.182,0.018,1.06);
        b.oval(h,'#283038',0,0.099,0.145,0.155,0.012,0.090);
        b.box(j,look.trim,-0.065,0.083,0.112,0.046,0.029,0.014);
        for(const y of [-0.11,-0.035,0.04])b.oval(j,look.trim,0,y,0.118,0.009,0.009,0.006);break;
      case 'ari':
        strap('#624633',-0.62);b.box(j,'#825638',0.118,-0.11,0.064,0.094,0.14,0.12);
        b.box(j,look.trim,0.12,-0.077,0.129,0.094,0.044,0.012);break;
      case 'sari':
      case 'dimas':
        b.tube(j,look.trim,0,-0.124,0,0.146,0.163,0.184,0.83);
        b.box(j,look.trim,0,0.009,0.116,0.166,0.212,0.013);
        for(const x of [-0.071,0.071])b.box(j,look.trim,x,0.139,0.106,0.024,0.114,0.018);
        b.box(j,look.id==='sari'?'#b97c5a':'#7795a2',0,-0.068,0.13,0.099,0.062,0.014);break;
      case 'luna': {
        const band=b.mesh(h,new THREE.TorusGeometry(0.188,0.016,8,36,Math.PI),'#433948',0,0.018,0);
        band.scale.y=1.06;
        for(const s of [-1,1])b.oval(h,look.trim,0.178*s,-0.028,0.009,0.038,0.063,0.049);
        b.tube(j,look.trim,0,-0.10,0,0.146,0.147,0.026,0.82);break;
      }
      case 'tio':
        b.tube(h,look.trim,0,0.067,0,0.169,0.177,0.040,1.10);
        for(const s of [-1,1])b.box(j,look.trim,s*0.062,0,0.108,0.021,0.32,0.013);break;
      case 'mira': {
        const beret=b.oval(h,look.trim,-0.027,0.165,-0.009,0.187,0.085,0.187);beret.rotation.z=0.16;
        b.oval(h,'#733e40',-0.045,0.242,-0.012,0.016,0.017,0.016);
        b.tube(j,look.trim,0,0.18,0,0.144,0.147,0.065,0.85);
        const scarf=b.box(j,look.trim,-0.064,0.080,0.122,0.052,0.191,0.020);scarf.rotation.z=-0.15;break;
      }
      case 'raka':
        b.oval(h,look.trim,0,0.131,-0.014,0.177,0.119,0.194);b.tube(h,'#b27c43',0,0.095,0,0.176,0.178,0.046,1.10);
        b.oval(j,'#79563d',0,-0.005,-0.141,0.135,0.19,0.07);
        for(const s of [-1,1])b.box(j,'#79563d',s*0.083,0.03,0.093,0.024,0.29,0.024);break;
      case 'ayu':
        for(const s of [-1,1])b.mesh(h,new THREE.TorusGeometry(0.043,0.0045,8,30),'#43464b',s*0.053,0,0.161);
        b.box(h,'#43464b',0,0.004,0.171,0.027,0.006,0.006);
        b.box(j,look.trim,0,0.011,0.117,0.043,0.34,0.012);
        b.box(j,'#b4c2b8',-0.075,0.060,0.108,0.052,0.046,0.011);break;
    }
  }
  update(r:Rig) {
    this.jacket.position.copy(r.pose.pelvis).lerp(r.pose.neckBase,0.5);this.jacket.quaternion.copy(r.pose.torsoQ);
    for(let i=0;i<2;i++)this.shoes[i].position.copy(r.pose.soleAnkle[i]).lerp(r.pose.soleToe[i],0.48);
  }
}
