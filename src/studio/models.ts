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
  private tails: THREE.Mesh<THREE.CylinderGeometry>[] = [];
  private hem?: { skirt: THREE.Mesh; inverse: THREE.Quaternion; knee: THREE.Vector3 };
  private shoes=[new THREE.Group(),new THREE.Group()];
  constructor(readonly look:Look, readonly view:StickmanView) {
    const v=view,b=new Shapes(),h=v.headGroup,j=this.jacket,id=look.id;
    v.group.scale.setScalar(look.scale);v.group.add(j,...this.shoes);
    v.face.style=look.face??{};v.face.invalidate();
    const body=b.material(look.shirt), pants=b.material(look.pants), skin=b.material(look.skin);
    for(const m of [v.torsoCyl,v.chestCap,v.pelvisCap])m.material=body;
    (v.headBall.material as THREE.MeshToonMaterial).color.set(look.skin);
    h.traverse(o=>{if(o instanceof THREE.Mesh && (o.name==='Ear'||o.name==='Hair'))o.material.color.set(o.name==='Ear'?look.skin:look.hair);});
    if(id==='ww_samuel'||id==='ww_lizzie'){
      const hair=h.getObjectByName('Hair') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshToonMaterial>;
      // Keep the base hairstyle, remove the baked copper colour on the two new looks.
      const base=hair.geometry.attributes.color;
      for(let i=0;i<base.count;i++){
        const shade=.34+1.8*base.getX(i);
        base.setXYZ(i,shade,shade,shade);
      }
      // Keep Rigmo's face and expressions. Use soft wrap on the shadow side,
      // with a grazing sheen on the wool. Both compile into the existing draw.
      const face=v.headBall.material as THREE.MeshToonMaterial;
      face.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          outgoingLight=outgoingLight*.66+diffuseColor.rgb*vec3(.049,.055,.072);
          #include <opaque_fragment>
        `);
      };
      for(const cloth of [body,pants]) cloth.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          float nap=1.-abs(dot(normal,normalize(vViewPosition)));
          outgoingLight+=diffuseColor.rgb*(.046+.25*nap*nap*nap)*vec3(.67,.85,1.);
          #include <opaque_fragment>
        `);
      };
      for(let i=0;i<2;i++){
        const hand=v.hands[i];
        v.handOutlines[i].scale.setScalar(.033);
        // Parent scale is the rig's three-centimetre hand radius.
        b.oval(hand,look.skin,(i?1:-1)*.72,.61,.27,.44,.51,.45);
        for(let k=0;k<4;k++) b.oval(hand,look.skin,(k-1.5)*.387,-.15,.72,.252,.657-.03*k,.426);
      }
    }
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
      else if(id!=='ww_lizzie')b.tube(v.shin[i],look.pants,0,-0.02,0,1.39,1.2,0.97);
      // Sepatu bot koboi (atau pantofel/sneaker modern untuk warga Nucleon Metro).
      const isModernUrban = id.startsWith('nw_');
      const boot=isModernUrban?'#18181b':id==='billy'?'#4b3a30':id==='rosa'?'#2b1d1d':id==='doc'||id==='moe'?'#26211f':BOOT;
      if(id==='ww_lizzie'){
        v.shin[i].material=skin;
        for(const part of [v.toes[i],v.ankles[i],v.foot[i],v.heels[i],v.ankleDrop[i],v.knees[i]])part.material=skin;
        b.tube(v.shin[i],look.skin,0,-.08,0,1.12,1.33,.86);
        b.oval(this.shoes[i],look.skin,0,.008,-.006,.045,.034,.099);
        for(let toe=0;toe<5;toe++){
          b.oval(this.shoes[i],look.skin,(i?1:-1)*(.032-toe*.016),-.004,.094-.005*toe,.011,.014,.019);
        }
        b.tube(v.fore[i],look.trim,0,.355,0,1.48,1.44,.13);
        continue;
      }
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
      // ── Before the Rope ──
      case 'bloom_ruth': {
        b.oval(h,look.hair,0,.07,-.18,.123,.113,.091);
        for(const s of [-1,1])b.oval(j,look.trim,.049*s,.151,front,.069,.045,.023);
        b.oval(j,'#c8944b',0,.11,front+.009,.025,.025,.018);
        break;
      }
      case 'bloom_caleb': {
        v.pelvisCap.material=pants;
        hat('#492d20','#211811',{brim:0.333,crown:0.15,tilt:-0.055,roll:-0.036});
        vest(look.trim); belt('#331c14','#dfad51'); bandana('#b82b16');
        for(let k=0;k<3;k++)b.oval(j,'#c49344',-0.017,0.07-k*0.067,front+0.008,0.01,0.01,0.006);
        break;
      }
      case 'btr_billy': {
        // Topi lusuh miring, rompi indigo dengan kantong jam kiri dan kancing kayu, bandana karat.
        hat('#8a6236','#3c2a1c',{brim:0.3,crown:0.14,tilt:0.08,roll:-0.04});
        vest(look.trim);belt('#4a3020','#8c7a5a');bandana('#9c3c22');
        b.box(j,'#26394a',0.07,-0.06,front+0.004,0.075,0.07,0.012);
        for(let k=0;k<4;k++)b.oval(j,'#6a4a30',-0.02,0.11-k*0.06,front+0.008,0.008,0.008,0.005);
        break;
      }
      case 'btr_cole': {
        // Mantel debu panjang terbuka di depan, topi lebar gelap, sarung pistol kanan.
        hat('#2f2620','#16110e',{brim:0.36,crown:0.15,tilt:-0.03,roll:0.03});
        vest(look.trim);belt('#2a1f19','#9a9288');holster(1);
        // Open, curved duster. Split below the belt so each half can follow its thigh.
        const wool=b.material(look.shirt).clone();
        wool.side=THREE.DoubleSide;
        for(const side of [1,-1]){
          const arc = side === 1 ? 0.55 : -Math.PI;
          const body=new THREE.Mesh(new THREE.CylinderGeometry(.157,.17,.4,22,3,true,arc,Math.PI-.55),wool);
          body.scale.z=.88;
          body.castShadow=body.receiveShadow=true;
          j.add(body);
          const skirt=new THREE.CylinderGeometry(.17,.205,.285,22,5,true,arc,Math.PI-.55);
          skirt.translate(0,-.1425,0);
          const tail=new THREE.Mesh(skirt,wool);
          tail.position.y=-.192;
          tail.scale.z=.88;
          tail.castShadow=tail.receiveShadow=true;
          j.add(tail);
          this.tails.push(tail);
          b.box(j,look.shirt,side*.085,.087,.13,.042,.19,.012).rotation.z=-side*.28;
        }
        bandana('#3a2c24');
        break;
      }
      case 'btr_murphy': case 'btr_don': {
        // Topi pekerja rendah, suspender kulit, lengan kemeja digulung.
        hat(id==='btr_murphy'?'#5f5040':'#6e5a44','#2e2219',{brim:0.24,crown:0.11,tilt:0.12,dent:false});
        for(const s of [-1,1]){
          b.box(j,look.trim,s*0.072,0.02,front,0.024,0.38,0.012).rotation.z=-s*0.08;
          b.box(j,look.trim,s*0.072,0.02,-0.125,0.024,0.38,0.012).rotation.z=s*0.08;
          b.box(j,BRASS,s*0.072,-0.15,front+0.004,0.026,0.018,0.006);
        }
        belt('#3a2a1e','#7d6f5a');
        b.box(j,'#e8dcc0',0.0,0.12,front+0.003,0.03,0.05,0.006);
        break;
      }
      case 'btr_thomas': case 'btr_jack': {
        // Seragam pengawal: topi pet berpinggir pendek, jas berkancing kuningan, ikat pinggang kulit.
        const chief=id==='btr_jack';
        const cap=hat(look.trim,chief?'#b8954a':'#8f7a4a',{brim:0.2,crown:0.1,tilt:0.02,dent:false});
        b.box(cap,BRASS,0,0.05,0.155,0.03,0.022,0.006);
        for(const s of [-1,1]){
          b.box(j,look.trim,s*0.06,0.0,front,0.06,0.38,0.012).rotation.z=s*0.04;
          if(chief)b.box(j,'#b8954a',s*0.03,0.0,front+0.007,0.006,0.38,0.004);
          b.tube(v.fore[s===1?0:1],look.trim,0,0.33,0,1.5,1.46,0.22);
          if(chief)b.tube(v.fore[s===1?0:1],'#b8954a',0,0.28,0,1.53,1.5,0.03);
        }
        for(let k=0;k<5;k++)for(const x of chief?[-0.05,0.05]:[0])b.oval(j,BRASS,x,0.13-k*0.06,front+0.009,0.008,0.008,0.005);
        belt('#2a1f19');holster(1);
        if(chief)star(0.085,0.09,0.02);
        else b.box(j,BRASS,0.085,0.09,front+0.006,0.035,0.022,0.004);
        break;
      }
      case 'btr_ellis': case 'btr_lee': {
        // Pekerja regu barat: topi lusuh, celemek kulit (Ellis) atau suspender (Lee).
        hat(id==='btr_ellis'?'#7a6650':'#8a7458','#3a2a1c',{brim:0.27,crown:0.12,tilt:0.1});
        if(id==='btr_ellis'){b.box(j,look.trim,0,-0.12,front+0.006,0.2,0.4,0.01);b.box(j,look.trim,0,0.1,front+0.006,0.1,0.1,0.008);}
        else for(const s of [-1,1])b.box(j,look.trim,s*0.07,0.02,front,0.022,0.38,0.012).rotation.z=-s*0.07;
        belt('#3a2a1e','#7d6f5a');
        break;
      }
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
      case 'ww_samuel':
        belt('#48352a');
        for(const sign of [-1,1]){
          b.box(j,look.trim,sign*.075,-.01,.101,.032,.394,.02).rotation.z=-sign*.082;
          b.box(j,BRASS,sign*.083,.043,.114,.038,.032,.01);
          b.box(j,look.trim,sign*.083,.043,.12,.024,.016,.005);
          b.tube(v.fore[sign>0?0:1],'#d7c2a4',0,.31,0,1.51,1.46,.21);
          b.oval(h,look.hair,sign*.163,.016,-.03,.023,.054,.041);
        }
        for(let i=0;i<6;i++) b.oval(j,BRASS,0,.145-i*.051,.122,.006,.006,.004);
        for(let i=0;i<11;i++) b.oval(j,BRASS,.076+i*.006,-.063-.064*Math.sin(i*.21),.114-i*.005,.005,.006,.006);
        break;
      case 'ww_lizzie': {
        belt('#1e2d44');
        for(let i=0;i<5;i++) b.oval(j,'#e4d6b8',0,.135-i*.059,.12,.008,.008,.005);
        for(const side of [-1,1]){
          b.oval(j,look.shirt,side*.15,.132,0,.074,.08,.069);
          b.box(j,look.trim,side*.041,.145,.107,.034,.103,.023).rotation.z=-side*.85;
        }
        // Skirt flares around the existing rig. Unequal pleats and a frayed hem.
        const dress=new THREE.CylinderGeometry(.15,.341,.52,64,8,true);
        const pos=dress.attributes.position;
        for(let i=0;i<pos.count;i++){
          const x=pos.getX(i), z=pos.getZ(i),a=Math.atan2(z,x),u=.5-pos.getY(i)/.52;
          const fold=1+.085*u*Math.cos(a*16);
          pos.setXYZ(i,x*fold,pos.getY(i)+u**5*(.028*Math.sin(13*a)+.024*Math.cos(9*a)),z*fold*(.86+.24*u));
        }
        dress.computeVertexNormals();
        const skirt=b.mesh(j,dress,look.pants,0,-.412,0);
        this.hem={skirt,inverse:new THREE.Quaternion(),knee:new THREE.Vector3()};
        skirt.material.side=THREE.DoubleSide;
        const locks=new THREE.Group(); locks.name='Whitmore hair';h.add(locks);
        for(let k=-5;k<=5;k++){
          const x=k*.031;
          const path=new THREE.CatmullRomCurve3([
            new THREE.Vector3(x,.075,-.128+x*x*2),new THREE.Vector3(x,-.07,-.168+x*x*2),
            new THREE.Vector3(x*.85,-.19,-.155),new THREE.Vector3(x+.015*Math.cos(k),-.338+.04*Math.sin(k),-.181)]);
          b.mesh(locks,new THREE.TubeGeometry(path,12,.029,8),k%2?look.hair:'#502b29',0,0,0);
        }
        break;
      }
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
  private dressStride(){
    if(!this.hem)return;
    // Pivot at the waist, counter-rotate with the thighs and open the pleats
    // over the leading knee. Works with cached and live poses alike.
    const {skirt,inverse,knee}=this.hem;
    inverse.copy(this.jacket.quaternion).invert();
    const [left,right]=this.view.knees;
    const spread=Math.max(0,left.position.distanceTo(right.position)-.19);
    knee.copy(left.position).lerp(right.position,.5).sub(this.jacket.position).applyQuaternion(inverse);
    const angle=-Math.atan2(knee.z,Math.max(.08,-knee.y-.152));
    skirt.rotation.x=angle;
    skirt.scale.z=1+spread*.71;
    const length=.26*(1-spread*.182);
    skirt.scale.y=length/.26;
    skirt.position.set(0,-.152-length*Math.cos(angle),-length*Math.sin(angle));
  }
  /** Versi pose DUNIA (playtest: view memakai `applyWorldPose`, grup di titik asal dunia). */
  updateWorld(wp:{pelvis:THREE.Vector3;neckBase:THREE.Vector3;torsoQ:THREE.Quaternion;soleAnkle:THREE.Vector3[];soleToe:THREE.Vector3[]}) {
    this.jacket.position.copy(wp.pelvis).lerp(wp.neckBase,0.5);this.jacket.quaternion.copy(wp.torsoQ);
    this.dressStride();
    for(let i=0;i<this.tails.length;i++){
      const knee=this.view.knees[i].position.clone().sub(this.jacket.position).applyQuaternion(wp.torsoQ.clone().invert());
      const tail=this.tails[i];
      const stride=Math.atan2(knee.z, Math.max(.12,-knee.y-.192));
      tail.rotation.x=-THREE.MathUtils.clamp(stride*.6,-.62,.4);
      tail.rotation.z=THREE.MathUtils.clamp((knee.x-(i?-.078:.078))*.85,-.18,.18);
    }
    for(let i=0;i<2;i++){
      const a=wp.soleAnkle[i],t=wp.soleToe[i];
      this.shoes[i].position.copy(a).lerp(t,0.48);
      this.shoes[i].rotation.y=Math.atan2(t.x-a.x,t.z-a.z);
      if(this.hem)this.shoes[i].rotation.set(-Math.atan2(t.y-a.y,Math.hypot(t.x-a.x,t.z-a.z)),this.shoes[i].rotation.y,0,'YXZ');
    }
  }
  update(r:Rig) {
    this.updateWorld(r.pose);
  }
}
