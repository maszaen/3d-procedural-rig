import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rig } from '../sim/rig';
import type { StickmanView } from '../sim/view';
import type { Look } from './cast';
import { bodyInk } from './bodyInk';
import { Drape, type DrapePose } from './drape';
import { BOOT, LEATHER, BRASS, PIECES, SOLE, Shapes, outfitOf, shapeBody, starShape, torsoShellGeometry, usesTorsoShell, type PieceCtx } from './wardrobeParts';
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

/** Kostum karakter dari `Outfit` (pustaka garmen). Mesh di kepala ikut headGroup, mesh badan ikut `jacket` yang disalin dari pose torso. */
export class Wardrobe {
  private jacket=Object.assign(new THREE.Group(),{name:'Jacket'});
  private tails: THREE.Mesh<THREE.CylinderGeometry>[] = [];
  private hem?: { skirt: THREE.Mesh; inverse: THREE.Quaternion; knee: THREE.Vector3 };
  private shoes=[new THREE.Group(),new THREE.Group()];
  private drapes: Drape[] = [];
  constructor(readonly look:Look, readonly view:StickmanView) {
    const outfit=outfitOf(look), base=outfit.base;
    const shape=look.body??'default';
    const v=view,b=new Shapes(shape!=='default'),h=v.headGroup,j=this.jacket;
    v.group.scale.setScalar(look.scale);v.group.add(j,...this.shoes);
    v.face.style=look.face??{};v.face.invalidate();
    const body=b.material(look.shirt), pants=b.material(look.pants), skin=b.skin(look.skin);
    for(const m of [v.torsoCyl,v.chestCap,v.pelvisCap])m.material=body;
    if(base.pelvisPants)v.pelvisCap.material=pants;
    (v.headBall.material as THREE.MeshStandardMaterial).color.set(look.skin);
    h.traverse(o=>{if(o instanceof THREE.Mesh && (o.name==='Ear'||o.name==='Hair'))o.material.color.set(o.name==='Ear'?look.skin:look.hair);});
    if(base.plainHair){
      const hair=h.getObjectByName('Hair') as THREE.Mesh<THREE.BufferGeometry>|undefined, tint=hair?.geometry.attributes.color;
      if(hair&&tint){hair.geometry=hair.geometry.clone();const c=hair.geometry.attributes.color;for(let i=0;i<c.count;i++){const k=.62+1.35*(tint.getX(i)+tint.getY(i)+tint.getZ(i))/3;c.setXYZ(i,k,k,k);}}
    }
    if(base.fx==='blackwood'){
      const hair=h.getObjectByName('Hair') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
      // Keep the base hairstyle, remove the baked copper colour on the two new looks.
      const baseCol=hair.geometry.attributes.color;
      for(let i=0;i<baseCol.count;i++){
        const shade=.34+1.8*baseCol.getX(i);
        baseCol.setXYZ(i,shade,shade,shade);
      }
      // Keep Rigmo's face and expressions. Use soft wrap on the shadow side,
      // with a grazing sheen on the wool. Both compile into the existing draw.
      const face=v.headBall.material as THREE.MeshStandardMaterial, skinLight=face.onBeforeCompile;
      face.onBeforeCompile=(shader,renderer)=>{
        skinLight.call(face,shader,renderer);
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
    const rolled=base.sleeves==='rolled';
    const modern=base.shoes==='modern';
    for(let i=0;i<2;i++){
      v.hands[i].material=base.gloves?b.material(base.gloves):skin;
      v.hands[i].userData.glove=!!base.gloves;
      // Di ujung lengan baju terlihat pergelangannya, bukan batang hitam rangkanya.
      v.fore[i].material=v.hands[i].material;
      for(const m of [v.thigh[i],v.knees[i],v.hips[i]])m.material=pants;
      v.shin[i].material=base.legs==='shorts'?skin:pants;
      b.tube(v.upper[i],look.shirt,0,rolled?-0.2:0,0,1.62,1.48,rolled?0.62:1.04);
      if(!rolled)b.tube(v.fore[i],look.shirt,0,-0.04,0,1.44,1.24,0.92);
      if(base.cuff==='shirt'||base.cuff==='trim')b.tube(v.fore[i],base.cuff==='trim'?look.trim:look.shirt,0,0.36,0,1.5,1.5,0.1);
      if(base.cuff==='lace')b.tube(v.fore[i],look.trim,0,.355,0,1.48,1.44,.13);
      b.tube(v.thigh[i],look.pants,0,0,0,1.62,1.40,1.02);
      if(base.legs==='shorts'){b.tube(v.thigh[i],look.pants,0,-0.1,0,1.75,1.7,0.8);b.tube(v.shin[i],'#e8e2d2',0,0.28,0,1.35,1.3,0.42);}
      else if(base.legs!=='bare')b.tube(v.shin[i],look.pants,0,-0.02,0,1.39,1.2,0.97);
      // Sepatu bot koboi (atau pantofel/sneaker modern untuk warga Nucleon Metro).
      const boot=modern?'#18181b':base.shoeColor??BOOT;
      if(base.legs==='bare'){
        v.shin[i].material=skin;
        for(const part of [v.toes[i],v.ankles[i],v.foot[i],v.heels[i],v.ankleDrop[i],v.knees[i]])part.material=skin;
        b.tube(v.shin[i],look.skin,0,-.08,0,1.12,1.33,.86);
        b.oval(this.shoes[i],look.skin,0,.008,-.006,.045,.034,.099);
        for(let toe=0;toe<5;toe++){
          b.oval(this.shoes[i],look.skin,(i?1:-1)*(.032-toe*.016),-.004,.094-.005*toe,.011,.014,.019);
        }
        continue;
      }
      if(base.legs==='rolled'){
        // tanpa sepatu: ujung celana digulung; kaki = mesh kaki bawaan karakter (tanpa mesh tambahan)
        b.tube(v.shin[i],look.pants,0,0.36,0,1.5,1.5,0.12);
        continue;
      }
      // Bahunya kain juga, sampai ke bawah rompi atau tali celananya, bukan rangka hitamnya.
      for(const m of v.yokeRods[i])b.tube(m,look.shirt,0,0,0,1.56,1.56,1.1);
      for(const m of [...v.yokeBalls[i],v.shoulders[i]])b.oval(m,look.shirt,0,0,0,1.57,1.57,1.57);
      // Siku yang menekuk: kainnya menyambung, bukan dua tabung dengan lubang di antaranya.
      if(!rolled)b.oval(v.elbows[i],look.shirt,0,0,0,1.5,1.5,1.5);
      if(base.shoes==='cavalry'){
        // Betis lurus melebar ke atas, lipatan di pergelangan, telapak penuh dengan hak dan ujung yang membulat.
        // Sol kulit lebih muda dari kulit atasnya: bot yang dilihat dari bawah tetap terbaca sebagai bot.
        const sole=new THREE.Color(boot).lerp(new THREE.Color('#a8804f'),.42).getStyle();
        b.tube(v.shin[i],boot,0,.14,0,1.92,1.6,.62);b.tube(v.shin[i],boot,0,-.16,0,2.02,1.96,.05);b.oval(v.ankles[i],boot,0,0,0,1.62,1.45,1.62);
        b.oval(this.shoes[i],boot,0,.013,.026,.0465,.0405,.094);b.oval(this.shoes[i],boot,0,.018,-.05,.0435,.0445,.052);
        b.oval(this.shoes[i],sole,0,-.0165,.028,.0495,.0105,.0965);b.oval(this.shoes[i],sole,0,-.0165,-.052,.045,.0105,.052);b.tube(this.shoes[i],sole,0,-.0185,-.06,.041,.039,.016,1);
        continue;
      }
      if(base.shoes==='boots')b.tube(v.shin[i],boot,0,0.3,0,1.62,1.5,0.42);
      b.oval(this.shoes[i],boot,0,0.03,0.012,0.046,0.042,0.112);
      b.oval(this.shoes[i],modern?'#27272a':SOLE,0,0.010,0.012,0.048,0.016,0.114);
      if(!modern&&base.heel)b.box(this.shoes[i],SOLE,0,0.012,-0.08,0.03,0.03,0.025);
    }
    // Badan dasar dan kerah.
    // bentuk berperut: satu permukaan badan utuh (menggantikan tabung baju + bola pinggul rig)
    const shell=usesTorsoShell(shape)?b.mesh(j,torsoShellGeometry(),look.shirt):null;
    if(shell)v.pelvisCap.visible=false;
    else b.tube(j,look.shirt,0,0,0,0.139,0.148,0.395,0.80);
    b.tube(j,base.collar==='shirt'?look.shirt:look.trim,0,0.177,0,0.124,0.137,0.032,0.81);
    const front=0.121;
    const ctx:PieceCtx={
      b,j,h,v,look,front,
      hat:(color,band,o={})=>{
        const g=new THREE.Group();h.add(g);g.name='Hat';g.position.set(0,o.y??0.112,-0.004);g.rotation.set(-(o.tilt??0.1),0,o.roll??0);
        const brim=o.brim??0.31,crown=o.crown??0.13;
        b.oval(g,color,0,0,0,brim,0.012,brim*0.9);
        for(const s of [-1,1]){const m=b.oval(g,color,s*brim*0.78,0.014,0,brim*0.24,0.011,brim*0.6);m.rotation.z=s*0.32;}
        b.tube(g,color,0,crown/2,0,0.150,0.176,crown,0.9);
        b.oval(g,color,0,crown,0,0.150,0.034,0.136);
        // Lekuk memanjang di puncak topi koboi.
        if(o.dent!==false)b.oval(g,color,0,crown+0.004,0,0.06,0.03,0.12);
        b.tube(g,band,0,0.022,0,0.178,0.179,0.03,0.9);
        return g;
      },
      vest:(color)=>{
        for(const s of [-1,1]){
          const m=b.box(j,color,s*0.058,0.01,front,0.07,0.34,0.012);m.rotation.z=s*0.05;
          b.box(j,color,s*0.128,0.01,0.02,0.03,0.34,0.17);
        }
        b.tube(j,color,0,0.01,-0.012,0.145,0.152,0.34,0.79).scale.x=1.01;
        b.box(j,look.shirt,0,0.01,front+0.002,0.04,0.36,0.006);
      },
      belt:(color,buckle=BRASS)=>{
        b.tube(j,color,0,-0.17,0,0.152,0.154,0.045,0.82);
        b.box(j,buckle,0,-0.17,0.128,0.045,0.034,0.01);
      },
      holster:(side)=>{
        const g=new THREE.Group();j.add(g);g.position.set(side*0.16,-0.26,0.03);g.rotation.z=side*0.12;
        b.box(g,LEATHER,0,0,0,0.05,0.13,0.06);b.box(g,'#3a3a3e',0,0.085,-0.012,0.03,0.05,0.07);
      },
      star:(x,y,r)=>b.mesh(j,starShape(r),BRASS,x,y,front+0.004),
      bandana:(color,mask=false)=>{
        b.tube(j,color,0,0.19,0,0.13,0.14,0.04,0.86);
        const m=b.mesh(j,new THREE.ConeGeometry(0.06,0.09,3),color,0,0.14,front+0.008);m.rotation.set(0,0,Math.PI);m.scale.z=0.2;
        if(mask)b.oval(h,color,0,-0.09,0.12,0.16,0.07,0.09);
      },
      addTail:(m)=>{this.tails.push(m);},
      setHem:(skirt)=>{this.hem={skirt,inverse:new THREE.Quaternion(),knee:new THREE.Vector3()};},
      drape:(cloth,o={})=>{
        const side=(hex:string)=>{const m=b.material(hex).clone();m.side=THREE.DoubleSide;return m;};
        this.drapes.push(new Drape(v.group,{...o,cloth:side(cloth),apron:o.apron?side(o.apron):undefined,ink:v.torsoOutCyl.material as THREE.Material}));
      },
    };
    for(const id of outfit.pieces)PIECES[id]?.build(ctx);
    shapeBody(j,shape);
    bodyInk(v,b.made,j,this.shoes);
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
  updateWorld(wp:{pelvis:THREE.Vector3;neckBase:THREE.Vector3;torsoQ:THREE.Quaternion;soleAnkle:THREE.Vector3[];soleToe:THREE.Vector3[]},tilt=false) {
    this.jacket.position.copy(wp.pelvis).lerp(wp.neckBase,0.5);this.jacket.quaternion.copy(wp.torsoQ);
    this.dressStride();
    for(const d of this.drapes)d.update(wp as unknown as DrapePose);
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
      if(this.hem||tilt)this.shoes[i].rotation.set(-Math.atan2(t.y-a.y,Math.hypot(t.x-a.x,t.z-a.z)),this.shoes[i].rotation.y,0,'YXZ');
    }
  }
  update(r:Rig) {
    this.updateWorld(r.pose);
  }
}
