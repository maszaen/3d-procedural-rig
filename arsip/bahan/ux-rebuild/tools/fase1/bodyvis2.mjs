// Bentuk badan (profil bersih): ukur tonjolan depan jaket per tinggi + foto baris polos & baris berompi terpisah.
import fs from 'node:fs';
import { setup, results, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/bodyvis2_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const shot = async (name) => {
  const r = await c.send('Page.captureScreenshot', { format: 'png', clip: { x: 80, y: 57, width: 1100, height: 618, scale: 1 } });
  fs.writeFileSync(`${out}/${name}.png`, Buffer.from(r.result.data, 'base64'));
};
const SH = ['default', 'chubby', 'muscular', 'female', 'femaleIdeal', 'femaleChubby'];
try {
  await T(`T.S.setStudioMode('animate');T.S.pause();T.S.createProject('Uji Bentuk Badan 2');T.S.setStudioMode('animate');await T.raf(10);
    for(const a of [...T.S.project.aiStage.actors])T.S.removeCastMember(a.id);
    const res=performance.getEntriesByType('resource').map(e=>e.name);
    const CA=await import(res.find(n=>n.includes('/src/studio/castAssets.ts')));window.__CA=CA;window.__sp=T.S.file.map.spawn;
    const base=CA.findCastAsset('eli');
    ${JSON.stringify(SH)}.forEach(sh=>{for(const row of [0,1]){const a=structuredClone(base);a.id='hum_test_'+sh+'_'+row;a.name=sh+(row?' rompi':'');a.body=sh;
      if(!row)a.outfit={base:{...a.outfit.base},pieces:['hat.walt']};CA.saveCastAsset(a);}});return 1`);
  // ukuran: tonjolan depan (z maks) jaket per pita tinggi, dibanding default
  put('front_profile_cm', await T(`const THREE=await import(performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes('/node_modules/.vite/deps/three.js')));
    const {StickmanView}=await import(performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes('/src/sim/view.ts')));
    const {Wardrobe}=await import(performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes('/src/studio/models.ts')));
    const out={};
    for(const sh of ${JSON.stringify(SH)}){const look=window.__CA.findCastAsset('hum_test_'+sh+'_0');const L={...look,outfit:'',outfitSpec:look.outfit};
      const v=new StickmanView();const w=new Wardrobe(L,v);const j=w.jacket;j.updateWorldMatrix(true,true);const inv=new THREE.Matrix4().copy(j.matrixWorld).invert();
      const bands={chest:[0.05,0.11],belly:[-0.12,-0.03]};const res={};const p=new THREE.Vector3();
      for(const [k,[y0,y1]] of Object.entries(bands)){let zmax=-1,xmax=-1;j.traverse(o=>{if(!o.isMesh)return;const m=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld);const pos=o.geometry.attributes.position;
        for(let i=0;i<pos.count;i++){p.fromBufferAttribute(pos,i).applyMatrix4(m);if(p.y>=y0&&p.y<=y1){zmax=Math.max(zmax,p.z);xmax=Math.max(xmax,Math.abs(p.x))}}});res[k]={depan:+(zmax*100).toFixed(1),lebar:+(xmax*100).toFixed(1)}}
      out[sh]=res}
    return out`));
  const lineup = async (row, name) => {
    await T(`for(const a of [...T.S.project.aiStage.actors])T.S.removeCastMember(a.id);const sp=window.__sp;
      ${JSON.stringify(SH)}.forEach((sh,i)=>T.S.spawnHuman('hum_test_'+sh+'_${row}',{x:sp.x+(i-2.5)*0.78,z:sp.z,heading:90}));await T.raf(30);return 1`);
    await sleep(2000);
    await T(`const sp=window.__sp;const c=T.S.cameras[0];const y=T.E.terrain.heightAt(sp.x,sp.z,0);
      T.S.updateCameraTransform(c.id,{eye:[sp.x,y+1.15,sp.z+3.6],target:[sp.x,y+1.0,sp.z],aimMode:'point'});T.S.setViewMode('viewfinder',false);T.G.viewportShading='material';T.S.seek(0);await T.raf(20);return 1`);
    await sleep(1500);
    await shot(name);
  };
  await lineup(0, '06_profil_polos');
  await lineup(1, '07_profil_rompi');
  // tampak depan dekat: perempuan & perempuan ideal & perempuan gendut (polos)
  await T(`for(const a of [...T.S.project.aiStage.actors])T.S.removeCastMember(a.id);const sp=window.__sp;
    ['default','female','femaleIdeal','femaleChubby'].forEach((sh,i)=>T.S.spawnHuman('hum_test_'+sh+'_0',{x:sp.x+(i-1.5)*0.7,z:sp.z,heading:0}));await T.raf(30);return 1`);
  await sleep(2000);
  await T(`const sp=window.__sp;const c=T.S.cameras[0];const y=T.E.terrain.heightAt(sp.x,sp.z,0);
    T.S.updateCameraTransform(c.id,{eye:[sp.x+0.9,y+1.25,sp.z+2.6],target:[sp.x,y+1.05,sp.z],aimMode:'point'});T.S.seek(0);await T.raf(20);return 1`);
  await sleep(1500);
  await shot('08_depan_perempuan');
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
