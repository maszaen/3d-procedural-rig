import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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
  /** semua mesh kostum yang dibuat (statis relatif induknya) — digabung di akhir oleh `mergeStatic` */
  readonly made:THREE.Mesh[]=[];
  material(hex:string){
    let m=this.palette.get(hex);
    if(!m){m=new THREE.MeshStandardMaterial({color:hex,roughness:0.88});this.palette.set(hex,m);}
    return m;
  }
  mesh(parent:THREE.Object3D,g:THREE.BufferGeometry,c:string,x=0,y=0,z=0){
    const mesh=new THREE.Mesh(g,this.material(c));mesh.position.set(x,y,z);
    mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);this.made.push(mesh);return mesh;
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

/**
 * Gabungkan mesh kostum statis per (induk × material × bayangan) jadi satu mesh → draw call per aktor turun drastis.
 * Aman karena potongan kostum tidak pernah dianimasikan sendiri: semuanya ikut gerak induknya (tulang/jaket/topi).
 */
function mergeStatic(meshes:THREE.Mesh[]){
  const groups=new Map<string,THREE.Mesh[]>();
  const ids=new Map<THREE.Object3D,number>();
  for(const m of meshes){
    if(!m.parent||!m.visible)continue;
    if(!ids.has(m.parent))ids.set(m.parent,ids.size);
    const mat=m.material as THREE.Material;
    const k=`${ids.get(m.parent)}|${mat.uuid}|${m.castShadow?1:0}|${m.receiveShadow?1:0}`;
    let arr=groups.get(k);if(!arr){arr=[];groups.set(k,arr);}arr.push(m);
  }
  for(const arr of groups.values()){
    if(arr.length<2)continue;
    const parts=arr.map(m=>{m.updateMatrix();const g=(m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone());g.applyMatrix4(m.matrix);
      for(const n of Object.keys(g.attributes))if(n!=='position'&&n!=='normal'&&n!=='uv')g.deleteAttribute(n);g.clearGroups();return g;});
    const merged=mergeGeometries(parts,false);
    for(const g of parts)g.dispose();
    if(!merged)continue;
    const first=arr[0], parent=first.parent!;
    const out=new THREE.Mesh(merged,first.material);
    out.castShadow=first.castShadow;out.receiveShadow=first.receiveShadow;out.name='WardrobeMerged';
    for(const m of arr){parent.remove(m);m.geometry.dispose();}
    parent.add(out);
  }
}

const BOOT='#5a3a26', SOLE='#2f2522', BRASS='#d9a441', LEATHER='#7a4b2a';
function starShape(r:number){
  const s=new THREE.Shape();
  for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5, k=i%2?r*0.45:r;i?s.lineTo(Math.cos(a)*k,Math.sin(a)*k):s.moveTo(Math.cos(a)*k,Math.sin(a)*k);}
  return new THREE.ExtrudeGeometry(s,{depth:0.006,bevelEnabled:false});
}
/** Kostum per karakter. Mesh di kepala ikut headGroup, mesh badan ikut `jacket` yang disalin dari pose torso. */
export class Wardrobe {
  private jacket=new THREE.Group();
  private shoes=[new THREE.Group(),new THREE.Group()];
  constructor(readonly look:Look, readonly view:StickmanView) {
    const v=view,b=new Shapes(),h=v.headGroup,j=this.jacket,id=look.id;
    v.group.scale.setScalar(look.scale);v.group.add(j,...this.shoes);
    v.face.style=look.face??{};v.face.invalidate();
    const body=b.material(look.shirt), pants=b.material(look.pants), skin=b.material(look.skin);
    for(const m of [v.torsoCyl,v.chestCap,v.pelvisCap])m.material=body;
    (v.headBall.material as THREE.MeshToonMaterial).color.set(look.skin);
    h.traverse(o=>{if(o instanceof THREE.Mesh && (o.name==='Ear'||o.name==='Hair'))o.material.color.set(o.name==='Ear'?look.skin:look.hair);});
    const rolled=id==='hank'||id==='rosa'||id==='billy';
    for(let i=0;i<2;i++){
      v.hands[i].material=skin;
      for(const m of [v.thigh[i],v.knees[i],v.hips[i]])m.material=pants;
      v.shin[i].material=id==='billy'?skin:pants;
      b.tube(v.upper[i],look.shirt,0,rolled?-0.2:0,0,1.62,1.48,rolled?0.62:1.04);
      if(!rolled)b.tube(v.fore[i],look.shirt,0,-0.04,0,1.44,1.24,0.92);
      if(id==='walt'||id==='jack'||id==='doc'||id==='silas'||id==='vance')b.tube(v.fore[i],id==='doc'||id==='vance'?look.trim:look.shirt,0,0.36,0,1.5,1.5,0.1);
      b.tube(v.thigh[i],look.pants,0,0,0,1.62,1.40,1.02);
      if(id==='billy'){b.tube(v.thigh[i],look.pants,0,-0.1,0,1.75,1.7,0.8);b.tube(v.shin[i],'#e8e2d2',0,0.28,0,1.35,1.3,0.42);}
      else b.tube(v.shin[i],look.pants,0,-0.02,0,1.39,1.2,0.97);
      // Sepatu bot koboi (atau pantofel/sneaker modern untuk warga Nucleon Metro).
      const isModernUrban = id.startsWith('nw_');
      const boot=isModernUrban?'#18181b':id==='billy'?'#4b3a30':id==='rosa'?'#2b1d1d':id==='doc'||id==='moe'?'#26211f':BOOT;
      if(id==='de_benny'){
        // tanpa sepatu: ujung celana digulung; kaki = mesh kaki bawaan karakter (tanpa mesh tambahan)
        b.tube(v.shin[i],look.pants,0,0.36,0,1.5,1.5,0.12);
        continue;
      }
      if(!isModernUrban&&id!=='billy'&&id!=='rosa'&&id!=='doc'&&id!=='moe')b.tube(v.shin[i],boot,0,0.3,0,1.62,1.5,0.42);
      b.oval(this.shoes[i],boot,0,0.03,0.012,0.046,0.042,0.112);
      b.oval(this.shoes[i],isModernUrban?'#27272a':SOLE,0,0.010,0.012,0.048,0.016,0.114);
      if(!isModernUrban&&(id==='walt'||id==='jack'||id==='eli'))b.box(this.shoes[i],SOLE,0,0.012,-0.08,0.03,0.03,0.025);
    }
    // Badan dasar dan kerah.
    b.tube(j,look.shirt,0,0,0,0.139,0.148,0.395,0.80);
    b.tube(j,id==='rosa'?look.shirt:look.trim,0,0.177,0,0.124,0.137,0.032,0.81);
    const front=0.121;
    const hat=(color:string,band:string,o:{brim?:number;crown?:number;y?:number;tilt?:number;roll?:number;dent?:boolean}={})=>{
      const g=new THREE.Group();h.add(g);g.position.set(0,o.y??0.112,-0.004);g.rotation.set(-(o.tilt??0.1),0,o.roll??0);
      const brim=o.brim??0.31,crown=o.crown??0.13;
      b.oval(g,color,0,0,0,brim,0.012,brim*0.9);
      for(const s of [-1,1]){const m=b.oval(g,color,s*brim*0.78,0.014,0,brim*0.24,0.011,brim*0.6);m.rotation.z=s*0.32;}
      b.tube(g,color,0,crown/2,0,0.150,0.176,crown,0.9);
      b.oval(g,color,0,crown,0,0.150,0.034,0.136);
      // Lekuk memanjang di puncak topi koboi.
      if(o.dent!==false)b.oval(g,color,0,crown+0.004,0,0.06,0.03,0.12);
      b.tube(g,band,0,0.022,0,0.178,0.179,0.03,0.9);
      return g;
    };
    const vest=(color:string)=>{
      for(const s of [-1,1]){
        const m=b.box(j,color,s*0.058,0.01,front,0.07,0.34,0.012);m.rotation.z=s*0.05;
        b.box(j,color,s*0.128,0.01,0.02,0.03,0.34,0.17);
      }
      b.tube(j,color,0,0.01,-0.012,0.145,0.152,0.34,0.79).scale.x=1.01;
      b.box(j,look.shirt,0,0.01,front+0.002,0.04,0.36,0.006);
    };
    const belt=(color:string,buckle=BRASS)=>{
      b.tube(j,color,0,-0.17,0,0.152,0.154,0.045,0.82);
      b.box(j,buckle,0,-0.17,0.128,0.045,0.034,0.01);
    };
    const holster=(side:number)=>{
      const g=new THREE.Group();j.add(g);g.position.set(side*0.16,-0.26,0.03);g.rotation.z=side*0.12;
      b.box(g,LEATHER,0,0,0,0.05,0.13,0.06);b.box(g,'#3a3a3e',0,0.085,-0.012,0.03,0.05,0.07);
    };
    const star=(x:number,y:number,r:number)=>{const m=b.mesh(j,starShape(r),BRASS,x,y,front+0.004);return m;};
    const bandana=(color:string,mask=false)=>{
      b.tube(j,color,0,0.19,0,0.13,0.14,0.04,0.86);
      const m=b.mesh(j,new THREE.ConeGeometry(0.06,0.09,3),color,0,0.14,front+0.008);m.rotation.set(0,0,Math.PI);m.scale.z=0.2;
      if(mask)b.oval(h,color,0,-0.09,0.12,0.16,0.07,0.09);
    };
    switch(id){
      case 'de_cole':
        hat('#3b2f27','#1e1814',{brim:0.34,crown:0.14,tilt:-0.04,roll:0.03});
        vest(look.trim);belt('#2a2020','#a8a29a');holster(1);
        break;
      case 'de_benny': {
        // topi didorong ke belakang kepala, suspender, tanpa sabuk pistol
        hat('#b89a6a','#6b4a2c',{brim:0.3,crown:0.12,tilt:-0.32,y:0.118});
        for(const s of [-1,1]){const m=b.box(j,look.trim,s*0.06,0.02,front+0.004,0.024,0.39,0.01);m.rotation.z=s*0.06;}
        b.box(j,look.trim,0,-0.17,0.128,0.03,0.03,0.01);
        break;
      }
      case 'de_abe':
        hat('#2e2a26','#5a4a3a',{brim:0.31,crown:0.1,tilt:0.12,dent:false});
        vest(look.trim);belt('#3a2a1e');holster(-1);
        break;
      case 'de_walt':
        hat('#d6c7a2','#6b4a2c',{brim:0.36,crown:0.15,tilt:0.06});
        vest(look.trim);belt('#3e2a1e');holster(-1);
        // dasi bolo
        b.tube(j,'#2b2420',0,0.15,front-0.01,0.006,0.006,0.12);
        b.oval(j,'#8fb3b0',0,0.11,front+0.008,0.018,0.018,0.006);
        break;
      case 'walt':
        hat('#d8c49a','#5b3b25',{brim:0.32,crown:0.14});
        vest(look.trim);star(0.07,0.06,0.03);belt('#3e2a1e');holster(-1);
        b.box(j,'#cfc4a8',0,0.14,front+0.004,0.012,0.08,0.006);
        break;
      case 'eli':
        hat('#7a5234','#3b2a20',{brim:0.29,crown:0.12,tilt:0.04});
        vest(look.trim);star(0.068,0.07,0.02);belt('#3e2a1e');holster(-1);
        bandana('#e1c26a');
        break;
      case 'jack': {
        hat('#1f1d21','#8f2b27',{brim:0.33,crown:0.15,tilt:0.2,roll:-0.06});
        bandana(look.trim);belt('#2a2020','#b8b8bc');holster(-1);holster(1);
        // Sabuk peluru menyilang dada.
        const bando=b.box(j,'#4a3a2e',0,0.02,front+0.006,0.034,0.42,0.012);bando.rotation.z=0.62;
        for(let k=-3;k<=3;k++){const m=b.box(j,BRASS,Math.sin(0.62)*k*-0.042,0.02+Math.cos(0.62)*k*0.042,front+0.014,0.008,0.022,0.008);m.rotation.z=0.62;}
        break;
      }
      case 'cole': {
        hat('#3b2f27','#1e1814',{brim:0.36,crown:0.14,tilt:-0.08,roll:0.05});
        belt('#2a2020','#a8a29a');holster(1);
        const bando=b.box(j,'#3e3027',0,0.02,front+0.006,0.034,0.42,0.012);bando.rotation.z=-0.62;
        for(let k=-3;k<=3;k++){const m=b.box(j,BRASS,Math.sin(-0.62)*k*-0.042,0.02+Math.cos(0.62)*k*0.042,front+0.014,0.008,0.022,0.008);m.rotation.z=-0.62;}
        break;
      }
      case 'hank': {
        b.box(j,LEATHER,0,-0.07,front+0.004,0.2,0.34,0.012);
        for(const s of [-1,1])b.box(j,LEATHER,s*0.07,0.13,front-0.004,0.022,0.12,0.02);
        b.box(j,'#5a361d',0,-0.1,front+0.012,0.11,0.06,0.008);
        // Pelana di bahu kiri: dudukan, tanduk, sayap, dan sanggurdi.
        const s=new THREE.Group();j.add(s);s.position.set(0.15,0.17,0);s.rotation.set(0,0,-0.35);
        b.oval(s,'#8a5530',0,0.035,0,0.09,0.045,0.17);
        b.oval(s,'#6d3f22',0,0.05,0.13,0.055,0.06,0.045);
        b.tube(s,'#6d3f22',0,0.11,0.15,0.016,0.02,0.06);
        b.oval(s,'#6d3f22',0,0.065,-0.12,0.07,0.05,0.04);
        for(const side of [-1,1]){
          const flap=b.box(s,'#9a6236',side*0.07,-0.05,0,0.014,0.17,0.25);flap.rotation.z=side*0.18;
          b.box(s,'#4c2e1a',side*0.085,-0.16,0,0.008,0.17,0.02);
          b.mesh(s,new THREE.TorusGeometry(0.03,0.007,6,16),'#a8a29a',side*0.09,-0.27,0);
        }
        break;
      }
      case 'clara':
        hat('#8a5a34','#e8d9b5',{brim:0.29,crown:0.12,tilt:-0.05,roll:0.05});
        belt('#4a3324');
        for(let k=-2;k<=2;k++)b.box(j,look.trim,k*0.05,0.0,front+0.003,0.006,0.34,0.004);
        for(let k=-3;k<=3;k++)b.box(j,look.trim,0,k*0.05,front+0.003,0.22,0.006,0.004);
        // Kepang di belakang kepala.
        for(let k=0;k<4;k++)b.oval(h,look.hair,0.0,-0.08-k*0.06,-0.19+k*0.005,0.038-k*0.003,0.036,0.034);
        b.tube(h,'#e8d9b5',0,-0.31,-0.175,0.02,0.02,0.02);
        break;
      case 'abe': {
        const g=hat('#7d7262','#5b4f42',{brim:0.27,crown:0.11,tilt:0.25,roll:0.12,dent:false});
        g.children[0].scale.y=0.02;
        for(const s of [-1,1]){const m=b.box(j,'#5a3d25',s*0.06,0.02,front+0.004,0.024,0.39,0.01);m.rotation.z=s*0.06;}
        b.box(j,'#8d8673',0.05,-0.03,front+0.006,0.05,0.04,0.008);
        break;
      }
      case 'billy': {
        const cap=new THREE.Group();h.add(cap);cap.position.set(0,0.12,0);cap.rotation.x=-0.12;
        b.oval(cap,'#6c625a',0,0.02,-0.01,0.19,0.075,0.2);
        b.oval(cap,'#5b524b',0,-0.005,0.17,0.12,0.012,0.08);
        b.oval(cap,'#5b524b',0,0.085,0,0.02,0.015,0.02);
        for(let k=-3;k<=3;k++)b.box(j,'#9fb3c4',0,k*0.045,front+0.002,0.2,0.008,0.004);
        // Tas koran.
        const st=b.box(j,'#7a5b3c',0,0.02,front+0.008,0.024,0.42,0.01);st.rotation.z=-0.62;
        b.box(j,'#7a5b3c',-0.12,-0.14,0.07,0.09,0.12,0.12);
        b.box(j,'#efe9da',-0.12,-0.075,0.08,0.075,0.03,0.09);
        break;
      }
      case 'moe':
        vest(look.trim);
        b.box(j,'#efe9e0',0,-0.15,front+0.004,0.22,0.2,0.01);
        for(const s of [-1,1]){const m=b.mesh(j,new THREE.ConeGeometry(0.022,0.045,4),'#7a1f24',s*0.024,0.165,front+0.01);m.rotation.z=s*Math.PI/2;}
        b.oval(j,'#5e171b',0,0.165,front+0.012,0.01,0.012,0.008);
        for(let i=0;i<2;i++)b.tube(v.upper[i],'#8d2a2a',0,-0.1,0,1.68,1.68,0.06);
        // Rambut klimis dibelah tengah.
        b.oval(h,look.hair,0,0.075,-0.015,0.196,0.13,0.2);
        break;
      case 'rosa': {
        // Gaun: rok mengembang dan korset dengan renda emas.
        b.tube(j,look.shirt,0,-0.36,0,0.15,0.25,0.36,0.86);
        b.tube(j,'#8e1c2d',0,-0.51,0,0.255,0.262,0.05,0.86);
        b.tube(j,look.trim,0,-0.17,0,0.152,0.153,0.02,0.82);
        b.tube(j,look.trim,0,0.165,0,0.135,0.14,0.012,0.82);
        // Sanggul, bunga, dan bulu.
        b.oval(h,look.hair,0,0.14,-0.11,0.11,0.09,0.09);
        b.oval(h,look.hair,0,0.035,-0.05,0.198,0.17,0.19);
        b.oval(h,'#d63b4e',0.13,0.12,0.06,0.04,0.04,0.03);
        const f=b.oval(h,look.trim,0.15,0.22,-0.02,0.022,0.11,0.01);f.rotation.set(0.2,0,-0.45);
        for(const s of [-1,1])b.oval(h,look.trim,s*0.185,-0.06,0.02,0.012,0.012,0.012);
        break;
      }
      case 'doc': {
        // Bowler: kubah dan pinggiran sempit.
        const g=new THREE.Group();h.add(g);g.position.set(0,0.12,-0.004);g.rotation.x=-0.06;
        b.oval(g,'#26262b',0,0,0,0.25,0.012,0.235);
        b.mesh(g,new THREE.SphereGeometry(0.168,24,12,0,Math.PI*2,0,Math.PI/2),'#26262b',0,0,0).scale.y=0.85;
        b.tube(g,'#55555c',0,0.016,0,0.17,0.17,0.026);
        // Jas terbuka di atas kemeja putih dan dasi.
        b.box(j,look.trim,0,0.06,front+0.002,0.07,0.26,0.006);
        b.box(j,'#6b2633',0,0.07,front+0.007,0.022,0.17,0.006);
        for(const s of [-1,1]){const m=b.box(j,'#2c2f37',s*0.045,0.13,front+0.008,0.03,0.1,0.006);m.rotation.z=-s*0.35;}
        for(const s of [-1,1])b.mesh(h,new THREE.TorusGeometry(0.038,0.0045,8,30),'#b59a55',s*0.05,0.005,0.163);
        b.box(h,'#b59a55',0,0.008,0.17,0.024,0.005,0.005);
        b.box(j,BRASS,0.07,-0.04,front+0.006,0.006,0.06,0.004);
        break;
      }
      case 'silas': {
        // Topi datar lebar gaya Undertaker / Gunslinger misterius + pita perak
        const g=new THREE.Group();h.add(g);g.position.set(0,0.114,-0.004);g.rotation.set(-0.18,0,-0.04);
        b.oval(g,'#15161b',0,0,0,0.35,0.01,0.33);
        b.tube(g,'#15161b',0,0.068,0,0.158,0.168,0.135,0.92);
        b.oval(g,'#15161b',0,0.135,0,0.158,0.018,0.145);
        b.tube(g,'#9aa2b0',0,0.018,0,0.171,0.172,0.024,0.92);
        // Jubah duster panjang gelap + kerah tinggi & cravat merah darah
        b.tube(j,'#191c24',0,-0.32,0,0.152,0.215,0.34,0.86);
        for(const s of [-1,1]){
          const lapel=b.box(j,'#252934',s*0.062,0.06,front+0.006,0.042,0.28,0.012);lapel.rotation.z=s*0.14;
        }
        b.box(j,look.trim,0,0.11,front+0.008,0.042,0.12,0.008);
        b.oval(j,'#c8cfd8',0,0.115,front+0.015,0.014,0.014,0.008);
        belt('#14151a','#b8c0cc');holster(-1);holster(1);
        break;
      }
      case 'vance': {
        // Topi Tinggi Sutra (Silk Top Hat) khas Walikota 1899 + pita emas
        const g=new THREE.Group();h.add(g);g.position.set(0,0.118,-0.004);g.rotation.x=-0.05;
        b.oval(g,'#1d1e24',0,0,0,0.265,0.013,0.25);
        b.tube(g,'#1d1e24',0,0.115,0,0.168,0.156,0.23,0.92);
        b.oval(g,'#1d1e24',0,0.23,0,0.168,0.018,0.154);
        b.tube(g,BRASS,0,0.02,0,0.161,0.16,0.028,0.92);
        // Rompi beludru marun + kemeja putih & rantai jam saku emas melengkung
        vest(look.shirt);
        b.box(j,'#f4efe4',0,0.09,front+0.004,0.056,0.22,0.006);
        b.box(j,'#23242b',0,0.12,front+0.009,0.032,0.09,0.008);
        for(let k=-3;k<=3;k++){
          const cx=k*0.022, cy=-0.07-Math.cos(k*0.42)*0.028;
          b.oval(j,BRASS,cx,cy,front+0.013,0.007,0.007,0.006);
        }
        belt('#242228',BRASS);
        break;
      }
      case 'mine_eng':
      case 'mine_geo':
      case 'mine_crew': {
        // Helm Keselamatan Tambang (Safety Hard Hat): kubah pelindung, rusuk penguat atas, visor depan, headlamp & earmuff PPE
        const helmCol = id === 'mine_crew' ? '#f4b41a' : '#f2f5f8';
        const g = new THREE.Group(); h.add(g); g.position.set(0, 0.105, 0.004); g.rotation.x = -0.04;
        // Kubah utama helm + rusuk tengah (central crown rib) + bibir pelindung keliling + visor depan
        const dome = b.mesh(g, new THREE.SphereGeometry(0.184, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), helmCol, 0, 0.005, -0.004);
        dome.scale.set(0.95, 0.90, 1.04);
        b.oval(g, helmCol, 0, 0.145, -0.005, 0.036, 0.035, 0.165); // rusuk penguat puncak
        b.tube(g, helmCol, 0, 0.008, -0.004, 0.186, 0.194, 0.024, 1.05); // bibir bawah helm
        b.oval(g, helmCol, 0, 0.002, 0.165, 0.125, 0.012, 0.072); // visor depan
        // Pita strap & modul lampu kepala (headlamp)
        b.tube(g, '#2e333b', 0, 0.026, -0.004, 0.188, 0.189, 0.020, 1.05);
        b.box(g, '#2b3038', 0, 0.056, 0.184, 0.056, 0.038, 0.028);
        b.oval(g, '#dceeff', 0, 0.056, 0.198, 0.020, 0.014, 0.008);
        // Kacamata safety pelindung mata (safety visor bening gelap)
        for (const s of [-1, 1]) {
          b.oval(h, '#37424f', s * 0.052, 0.008, 0.164, 0.044, 0.024, 0.012);
        }
        b.box(h, '#282d34', 0, 0.012, 0.169, 0.026, 0.007, 0.008);
        // Pelindung telinga (earmuffs PPE) khusus spesialis blasting
        if (id === 'mine_crew') {
          for (const s of [-1, 1]) {
            b.oval(g, '#d9381e', s * 0.182, -0.075, -0.005, 0.028, 0.058, 0.045);
            b.oval(g, '#262a30', s * 0.168, -0.075, -0.005, 0.018, 0.062, 0.048);
            b.box(g, '#2e333b', s * 0.178, -0.022, -0.005, 0.010, 0.055, 0.016);
          }
        }
        // Rompi High-Visibility Keselamatan Tambang + Pita Reflektif Perak (H-pattern depan & belakang)
        vest(look.trim);
        const refl = '#e2e8f0';
        b.tube(j, refl, 0, -0.035, -0.010, 0.149, 0.153, 0.032, 0.81);
        b.tube(j, refl, 0, -0.105, -0.010, 0.152, 0.155, 0.028, 0.81);
        for (const s of [-1, 1]) {
          const stripF = b.box(j, refl, s * 0.062, 0.045, front + 0.008, 0.024, 0.25, 0.006);
          stripF.rotation.z = s * 0.04;
          const stripB = b.box(j, refl, s * 0.062, 0.045, -front + 0.004, 0.024, 0.25, 0.006);
          stripB.rotation.z = -s * 0.04;
        }
        // Radio HT di bahu kiri + sabuk kerja & sepatu bot safety ujung baja
        b.box(j, '#22262e', 0.088, 0.135, front + 0.014, 0.032, 0.056, 0.022);
        b.tube(j, '#1c2026', 0.094, 0.182, front + 0.014, 0.004, 0.005, 0.052);
        belt('#262a30', '#9aa4b2');
        break;
      }
      case 'nw_billionaire':
      case 'nw_sales': {
        // Rambut klimis eksekutif modern + setelan jas Italia dengan lapel, kemeja sutra & jam tangan platinum
        b.oval(h, look.hair, 0, 0.082, -0.01, 0.195, 0.126, 0.198);
        b.oval(h, look.hair, 0.04, 0.135, 0.03, 0.13, 0.048, 0.14);
        b.box(j, look.trim, 0, 0.065, front + 0.002, 0.068, 0.25, 0.006);
        for (const s of [-1, 1]) {
          const lapel = b.box(j, look.shirt, s * 0.046, 0.11, front + 0.008, 0.036, 0.16, 0.01);
          lapel.rotation.z = -s * 0.28;
        }
        if (id === 'nw_billionaire') {
          // Saputangan saku biru es & jam tangan kronometer platinum di pergelangan kiri
          b.box(j, '#38bdf8', 0.066, 0.095, front + 0.011, 0.032, 0.014, 0.006);
          b.tube(v.fore[0], '#d4dde6', 0, 0.34, 0, 1.48, 1.48, 0.06);
          b.box(v.fore[0], '#0f172a', 0.04, 0.34, 0.02, 0.022, 0.042, 0.012);
        } else {
          // Dasi ramping biru-perak konsultan showroom
          b.box(j, '#0284c7', 0, 0.06, front + 0.007, 0.022, 0.18, 0.006);
        }
        belt('#14161b', '#cbd5e1');
        break;
      }
      case 'nw_civ_a':
      case 'nw_civ_b': {
        // Rambut kasual modern + jaket urban beritsleting di atas kaus
        b.oval(h, look.hair, 0, 0.08, -0.01, 0.196, 0.124, 0.198);
        b.box(j, look.trim, 0, 0.05, front + 0.002, 0.072, 0.28, 0.005);
        b.box(j, '#94a3b8', 0, 0.01, front + 0.007, 0.008, 0.34, 0.006);
        belt('#1f2937', '#64748b');
        break;
      }
    }
    mergeStatic(b.made);
  }
  /** Versi pose DUNIA (playtest: view memakai `applyWorldPose`, grup di titik asal dunia). */
  updateWorld(wp:{pelvis:THREE.Vector3;neckBase:THREE.Vector3;torsoQ:THREE.Quaternion;soleAnkle:THREE.Vector3[];soleToe:THREE.Vector3[]}) {
    this.jacket.position.copy(wp.pelvis).lerp(wp.neckBase,0.5);this.jacket.quaternion.copy(wp.torsoQ);
    for(let i=0;i<2;i++){
      const a=wp.soleAnkle[i],t=wp.soleToe[i];
      this.shoes[i].position.copy(a).lerp(t,0.48);
      this.shoes[i].rotation.y=Math.atan2(t.x-a.x,t.z-a.z);
    }
  }
  update(r:Rig) {
    this.jacket.position.copy(r.pose.pelvis).lerp(r.pose.neckBase,0.5);this.jacket.quaternion.copy(r.pose.torsoQ);
    for(let i=0;i<2;i++){
      const a=r.pose.soleAnkle[i],t=r.pose.soleToe[i];
      this.shoes[i].position.copy(a).lerp(t,0.48);
      this.shoes[i].rotation.y=Math.atan2(t.x-a.x,t.z-a.z);
    }
  }
}
