// Bentuk badan: 6 aset (polos & berompi), spawn sejajar, foto depan + samping.
import fs from 'node:fs';
import { setup, results, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/bodyvis_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const shot = async (name) => {
  const r = await c.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${out}/${name}.png`, Buffer.from(r.result.data, 'base64'));
};
try {
  await T(`T.S.setStudioMode('animate');T.S.pause();T.S.createProject('Uji Bentuk Badan');T.S.setStudioMode('animate');await T.raf(10);
    for(const a of [...T.S.project.aiStage.actors])T.S.removeCastMember(a.id);
    const res=performance.getEntriesByType('resource').map(e=>e.name);
    const CA=await import(res.find(n=>n.includes('/src/studio/castAssets.ts')));
    window.__CA=CA;
    const shapes=['default','chubby','muscular','female','femaleIdeal','femaleChubby'];
    const base=CA.findCastAsset('eli');
    const sp=T.S.file.map.spawn;window.__sp=sp;
    const ids=[];
    shapes.forEach((sh,i)=>{
      for(const row of [0,1]){
        const a=structuredClone(base);a.id='hum_test_'+sh+'_'+row;a.name=sh+(row?' rompi':'');a.body=sh;
        if(!row)a.outfit={base:{...a.outfit.base},pieces:[]};
        CA.saveCastAsset(a);
        ids.push(T.S.spawnHuman(a.id,{x:sp.x+(i-2.5)*1.0,z:sp.z+row*1.6,heading:0}));
      }
    });
    await T.raf(30);return ids`);
  await sleep(2500);
  put('n_actors', await T(`return T.S.project.aiStage.actors.map(a=>a.name)`));
  put('slots', await T(`return [...T.G.slots.values()].map(s=>[s.id,!!s.wardrobe,s.lookSig])`));
  // tampilan bebas, Material, kamera di depan (sumbu +z)
  const cam = (eye, target) => T(`const sp=window.__sp;const c=T.S.cameras[0];const y=T.E.terrain.heightAt(sp.x,sp.z,0);
    T.S.updateCameraTransform(c.id,{eye:[sp.x+${eye[0]},y+${eye[1]},sp.z+${eye[2]}],target:[sp.x+${target[0]},y+${target[1]},sp.z+${target[2]}],aimMode:'point'});
    T.S.setViewMode('viewfinder',false);T.G.viewportShading='material';T.S.seek(0);await T.raf(20);return 1`);
  await cam([0, 1.3, 7.2], [0, 1.0, 0.8]);
  await sleep(1500);
  await shot('01_depan');
  // profil: spawn ulang menghadap +x (kamera tetap di depan) agar perut / dada terlihat dari samping
  await T(`for(const a of [...T.S.project.aiStage.actors])T.S.removeCastMember(a.id);const sp=window.__sp;
    const shapes=['default','chubby','muscular','female','femaleIdeal','femaleChubby'];
    shapes.forEach((sh,i)=>{for(const row of [0,1])T.S.spawnHuman('hum_test_'+sh+'_'+row,{x:sp.x+(i-2.5)*1.0,z:sp.z+row*1.6,heading:90})});await T.raf(30);return 1`);
  await sleep(2500);
  await cam([0, 1.3, 7.2], [0, 1.0, 0.8]);
  await sleep(1500);
  await shot('02_samping');
  await cam([-1.5, 1.25, 4.2], [-1.5, 1.05, 1.6]);
  await sleep(1500);
  await shot('04_samping_dekat_kiri');
  await cam([1.5, 1.25, 4.2], [1.5, 1.05, 1.6]);
  await sleep(1500);
  await shot('05_samping_dekat_kanan');
  await cam([4.6, 1.3, 4.4], [0, 1.0, 0.8]);
  await sleep(1500);
  await shot('03_serong');
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
