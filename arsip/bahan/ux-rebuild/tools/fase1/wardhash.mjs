// Sidik jari kostum semua karakter CAST: geometri (posisi verteks relatif grup) + warna material + gaya wajah.
// Dipakai untuk membuktikan refactor pustaka garmen tidak mengubah tampilan karakter lama.
import fs from 'node:fs';
import { setup } from './lib.mjs';
const out = process.argv[2];
const file = process.argv[3];
const c = await setup(out);
const r = await c.ev(`(async()=>{
  const res=performance.getEntriesByType('resource').map(e=>e.name);
  const url=(p)=>res.find(n=>n.includes(p))||p;
  const THREE=await import(url('/node_modules/.vite/deps/three.js'));
  const {StickmanView}=await import(url('/src/sim/view.ts'));
  const {Wardrobe}=await import(url('/src/studio/models.ts'));
  const {CAST}=await import(url('/src/studio/cast.ts'));
  const fnv=(s)=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16)};
  const out={};
  for(const look of CAST){
    const v=new StickmanView();new Wardrobe(look,v);v.group.updateMatrixWorld(true);
    const inv=new THREE.Matrix4().copy(v.group.matrixWorld).invert();
    // per material: semua verteks (relatif grup karakter) digabung & diurutkan → tidak peduli pembagian mesh gabungan
    const byMat=new Map();const p=new THREE.Vector3();const m=new THREE.Matrix4();
    v.group.traverse(o=>{if(!o.isMesh)return;let vis=true;for(let q=o;q;q=q.parent)if(!q.visible)vis=false;if(!vis)return;
      m.multiplyMatrices(inv,o.matrixWorld);const g=o.geometry;const pos=g.attributes.position;const idx=g.index;
      const mat=Array.isArray(o.material)?o.material[0]:o.material;
      const key=(mat.color?mat.color.getHexString():'-')+':'+mat.side+':'+(mat.onBeforeCompile&&mat.onBeforeCompile.toString().length>40?'S':'')+':'+(o.castShadow?1:0);
      let arr=byMat.get(key);if(!arr){arr=[];byMat.set(key,arr)}
      // segitiga (bukan verteks) agar geometri berindeks vs tanpa indeks setara
      const tri=(a)=>{p.fromBufferAttribute(pos,a).applyMatrix4(m);return [Math.round(p.x*1e4),Math.round(p.y*1e4),Math.round(p.z*1e4)].join(',')};
      const n=idx?idx.count:pos.count;for(let i=0;i<n;i+=3){const t=[tri(idx?idx.getX(i):i),tri(idx?idx.getX(i+1):i+1),tri(idx?idx.getX(i+2):i+2)].sort().join('/');arr.push(t)}
    });
    const parts=[...byMat.entries()].map(([k,a])=>{a.sort();return k+'='+fnv(a.join(';'))+'#'+a.length}).sort();
    out[look.id]={mats:parts.length,h:fnv(parts.join('|')+JSON.stringify(v.face.style??{}))};
  }
  return out})()`);
fs.writeFileSync(file, JSON.stringify(r, null, 1));
console.log(typeof r === 'string' ? r : Object.keys(r).length + ' karakter');
await c.close();
