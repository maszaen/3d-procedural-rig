// Profil browser baru (localStorage kosong): aset pemeran custom & pemeran scene pulih dari disk.
import fs from 'node:fs';
import { setup, results, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/castpersist_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
try {
  await sleep(3000);
  put('localStorage_cast', await T(`return localStorage.getItem('rigmo.max.castAssets.v1')?.length ?? 0`));
  put('custom_assets', await T(`const CA=await import(performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes('/src/studio/castAssets.ts')));
    return CA.customCastAssets().map(a=>[a.name,a.kind,a.kind==='human'?a.body:a.coat])`));
  const pid = await T(`const p=T.S.file.projects.filter(p=>p.title==='Uji Pemeran UI').pop();return p?p.id:null`);
  put('scene_found', pid);
  if (pid) {
    await T(`T.S.selectProject(${JSON.stringify(pid)});T.S.setStudioMode('animate');T.S.selectAnimActor(null);await T.raf(20);return 1`);
    await sleep(2000);
    put('scene_state', await T(`const st=T.S.project.aiStage;return {actors:st.actors.map(a=>{const s=T.G.slots.get(a.id);return [a.name,a.character,!!s?.wardrobe,s?.lookSig]}),
      horses:(st.horses||[]).map(h=>{const s=T.G.horseSlots.get(h.id);return [h.name,h.coat,s?.model.getCoat(),h.tack?.blanketStyle,h.hair?.maneStyle]}),embedded:(T.S.file.castAssets||[]).map(a=>a.name)}`));
    // foto bersih: Koboi Gendut utuh + kuda (tidak ada yang dipilih)
    await T(`const a=T.S.project.aiStage.actors[0];const h=T.S.project.aiStage.horses[0];const c=T.S.cameras[0];
      const mx=(a.x+h.x)/2,mz=(a.z+h.z)/2;const y=T.E.terrain.heightAt(mx,mz,0);const dx=h.x-a.x,dz=h.z-a.z;const L=Math.hypot(dx,dz)||1;
      const nx=-dz/L,nz=dx/L;T.S.updateCameraTransform(c.id,{eye:[mx+nx*5.2,y+1.6,mz+nz*5.2],target:[mx,y+1.0,mz],aimMode:'point'});
      T.S.setViewMode('viewfinder',false);T.G.viewportShading='material';T.S.seek(0);await T.raf(20);return 1`);
    await sleep(1800);
    let r = await c.send('Page.captureScreenshot', { format: 'png', clip: { x: 80, y: 57, width: 1100, height: 618, scale: 1 } });
    // kamera bisa di sisi yang salah (di balik rumah): coba sisi lain bila gambar didominasi dinding
    fs.writeFileSync(`${out}/14_reload_pemeran.png`, Buffer.from(r.result.data, 'base64'));
    await T(`const a=T.S.project.aiStage.actors[0];const h=T.S.project.aiStage.horses[0];const c=T.S.cameras[0];
      const mx=(a.x+h.x)/2,mz=(a.z+h.z)/2;const y=T.E.terrain.heightAt(mx,mz,0);const dx=h.x-a.x,dz=h.z-a.z;const L=Math.hypot(dx,dz)||1;
      const nx=dz/L,nz=-dx/L;T.S.updateCameraTransform(c.id,{eye:[mx+nx*5.2,y+1.6,mz+nz*5.2],target:[mx,y+1.0,mz],aimMode:'point'});T.S.seek(0);await T.raf(20);return 1`);
    await sleep(1800);
    r = await c.send('Page.captureScreenshot', { format: 'png', clip: { x: 80, y: 57, width: 1100, height: 618, scale: 1 } });
    fs.writeFileSync(`${out}/15_reload_pemeran_b.png`, Buffer.from(r.result.data, 'base64'));
  }
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
