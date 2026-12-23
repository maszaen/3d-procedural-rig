// Gendut / perempuan gendut: profil & serong dekat (polos, berompi + sabuk) dibanding default.
import fs from 'node:fs';
import { setup, results, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/bellyvis_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const shot = async (name) => {
  const r = await c.send('Page.captureScreenshot', { format: 'png', clip: { x: 80, y: 57, width: 1100, height: 618, scale: 1 } });
  fs.writeFileSync(`${out}/${name}.png`, Buffer.from(r.result.data, 'base64'));
};
const cam = (eye, target) => T(`const sp=window.__sp;const c=T.S.cameras[0];const y=T.E.terrain.heightAt(sp.x,sp.z,0);
  T.S.updateCameraTransform(c.id,{eye:[sp.x+${eye[0]},y+${eye[1]},sp.z+${eye[2]}],target:[sp.x+${target[0]},y+${target[1]},sp.z+${target[2]}],aimMode:'point'});
  T.S.setViewMode('viewfinder',false);T.G.viewportShading='material';T.S.seek(0);await T.raf(20);return 1`);
const SH = ['default', 'chubby', 'femaleChubby'];
try {
  await T(`T.S.setStudioMode('animate');T.S.pause();T.S.createProject('Uji Perut');T.S.setStudioMode('animate');await T.raf(10);
    for(const a of [...T.S.project.aiStage.actors])T.S.removeCastMember(a.id);T.S.selectAnimActor(null);window.__sp=T.S.file.map.spawn;
    const CA=await import(performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes('/src/studio/castAssets.ts')));
    const base=CA.findCastAsset('walt');
    ${JSON.stringify(SH)}.forEach(sh=>{for(const row of [0,1]){const a=structuredClone(base);a.id='hum_belly_'+sh+'_'+row;a.name=sh+row;a.body=sh;
      a.outfit=row?{base:{...a.outfit.base},pieces:['vest','belt.western','holster.left','star.sheriff']}:{base:{...a.outfit.base},pieces:[]};CA.saveCastAsset(a);}});
    const sp=window.__sp;
    ${JSON.stringify(SH)}.forEach((sh,i)=>{T.S.spawnHuman('hum_belly_'+sh+'_0',{x:sp.x+(i-1)*0.8,z:sp.z,heading:90});T.S.spawnHuman('hum_belly_'+sh+'_1',{x:sp.x+(i-1)*0.8,z:sp.z-1.4,heading:90})});
    await T.raf(30);return 1`);
  await sleep(2500);
  await cam([0, 1.05, 2.6], [0, 0.95, 0]);
  await sleep(1500);
  await shot('20_perut_profil_polos');
  await cam([1.9, 1.15, 2.0], [0, 0.95, 0]);
  await sleep(1500);
  await shot('21_perut_serong_polos');
  await T(`for(const a of [...T.S.project.aiStage.actors])if(a.id.endsWith('0')||!a.character.endsWith('_1'))T.S.removeCastMember(a.id);await T.raf(10);return T.S.project.aiStage.actors.map(a=>a.character)`);
  await sleep(1500);
  await cam([0, 1.05, 1.2], [0, 0.95, -1.4]);
  await sleep(1500);
  await shot('22_perut_profil_rompi');
  await cam([1.9, 1.15, 0.6], [0, 0.95, -1.4]);
  await sleep(1500);
  await shot('23_perut_serong_rompi');
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
