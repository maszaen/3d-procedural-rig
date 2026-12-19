// Uji alur Project / Map / Scene + simpan permanen lewat UI: reload, hapus cache browser, ekspor/impor, pulihkan, hapus.
import fs from 'node:fs';
import { setup, results, sleep } from './lib.mjs';
const out = process.argv[2];
const REPO = '/home/user/3d-procedural-rig';
const { put } = results(out + '/persist_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const shot = (n) => c.shot(`${out}/p_${n}.png`, 'png');
const menu = async (id) => { await c.ev(`document.querySelector('[data-pbar="${id}"]').click()`); await sleep(400); };
const item = async (re) => c.ev(`(()=>{const m=document.querySelector('[data-pbar-menu]');const b=[...m.querySelectorAll('button')].find(b=>new RegExp(${JSON.stringify(re)}).test(b.innerText.trim()));if(!b)return null;const t=b.innerText.trim();b.click();return t})()`);
const dialogType = async (text) => { await c.ev(`(()=>{const i=document.querySelector('[data-bl-dialog] input');i.focus();i.select()})()`); await c.send('Input.insertText', { text }); };
const dialogOk = async (label) => { const r = await c.ev(`(()=>{const b=[...document.querySelectorAll('[data-bl-dialog] button')].find(b=>b.innerText.trim()===${JSON.stringify(label)});if(!b)return null;b.click();return 'ok'})()`); await sleep(700); return r; };
const reloadPage = async () => {
  await c.send('Page.reload', { ignoreCache: true });
  for (let i = 0; i < 90; i++) { await sleep(2000); if ((await c.ev(`!!(window.rigmo && window.rigmo.session && !window.rigmo.engine.mapLoad?.active)`)) === true) break; }
  await sleep(5000);
  await c.ev(`(async()=>{const R=window.rigmo;const raf=(n=1)=>new Promise(r=>{let k=0;const f=()=>{if(++k>=n)r();else requestAnimationFrame(f)};requestAnimationFrame(f)});window.__T={R,S:R.session,G:R.stage,E:R.engine,raf,seek:async(f,n=6)=>{R.session.seek(f);await raf(n);return R.session.exactFrame}};return 1})()`);
};
const state = () => T(`const S=T.S;return {docId:S.docId,title:S.file.title,map:S.file.map.name,scenes:S.file.projects.map(p=>p.title),active:S.project.title,save:S.saveState,assets:S.mapAssets.map(a=>a.name),docs:S.docs.map(d=>d.docId+'|'+d.title)}`);
try {
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
  put('start', await state());
  // 1. scene baru di project bawaan (lewat menu Scene)
  await menu('scene');
  await shot('01_scene_menu');
  put('m_scene_new', await item('^Scene baru'));
  await sleep(300);
  await dialogType('Scene Uji Reload');
  await shot('02_dialog_scene');
  put('ok_scene', await dialogOk('Buat scene'));
  // edit di scene itu: durasi + kamera baru dari pandangan
  await T(`T.S.updateProjectMeta(T.S.project.id,{duration:300});T.G.addShotFromView(3);await T.raf(4);return 1`);
  put('after_scene', await T(`const p=T.S.project;return {title:p.title,dur:p.duration,cams:p.cinematography.cameras.length,cuts:p.cinematography.cuts.length,id:p.id}`));
  // 2. daftarkan map sebagai aset
  await menu('map');
  await shot('03_map_menu');
  put('m_map_reg', await item('^Daftarkan map ini'));
  await sleep(300);
  await dialogType('Wild West Aset');
  put('ok_map', await dialogOk('Daftarkan'));
  // 3. project baru dengan aset map itu
  await menu('project');
  await shot('04_project_menu');
  put('m_proj_new', await item('^Project baru'));
  await sleep(400);
  await dialogType('Proyek Uji');
  await c.ev(`(()=>{const b=[...document.querySelectorAll('[data-bl-dialog] button')].find(b=>b.innerText.trim()==='Wild West Aset');b&&b.click()})()`);
  await sleep(200);
  await shot('05_dialog_newproj');
  put('ok_proj', await dialogOk('Buat project'));
  await sleep(4000);
  put('after_newproj', await state());
  // scene kedua + ganti nama project
  await menu('scene'); await item('^Scene baru'); await sleep(300); await dialogType('Scene B'); await dialogOk('Buat scene');
  await menu('project'); await item('^Ganti nama project'); await sleep(300); await dialogType('Proyek Uji 2'); await dialogOk('Ganti nama');
  await sleep(2500);
  put('before_reload', await state());
  put('disk_files', { projects: fs.existsSync(REPO + '/rigmo-data/projects') ? fs.readdirSync(REPO + '/rigmo-data/projects') : [], maps: fs.existsSync(REPO + '/rigmo-data/maps') ? fs.readdirSync(REPO + '/rigmo-data/maps') : [] });
  // 4. reload
  await reloadPage();
  put('after_reload', await state());
  await T(`await T.S.openDoc('pack:last_bloom');await T.raf(10);return 1`);
  await sleep(3000);
  put('bloom_after_reload', await T(`const S=T.S;const p=S.file.projects.find(p=>p.title==='Scene Uji Reload');return {docId:S.docId,scenes:S.file.projects.map(p=>p.title),uji:p?{dur:p.duration,cams:p.cinematography.cameras.length,cuts:p.cinematography.cuts.length}:null}`));
  // 5. hapus cache browser (localStorage + IndexedDB) lalu reload → harus pulih dari disk
  await c.ev(`(async()=>{localStorage.clear();await new Promise(r=>{const q=indexedDB.deleteDatabase('rigmo-docs');q.onsuccess=q.onerror=q.onblocked=()=>r()});return 1})()`);
  await reloadPage();
  await sleep(3000);
  put('after_cache_clear', await state());
  const docs = await T(`return T.S.docs.map(d=>d.docId+'|'+d.title)`);
  const userDoc = docs.find((d) => d.includes('Proyek Uji 2'))?.split('|')[0];
  if (userDoc) {
    await T(`await T.S.openDoc('${userDoc}');await T.raf(10);return 1`);
    await sleep(3000);
    put('user_doc_from_disk', await state());
  }
  await T(`await T.S.openDoc('pack:last_bloom');await T.raf(10);return 1`);
  await sleep(3000);
  put('bloom_from_disk', await T(`const S=T.S;const p=S.file.projects.find(p=>p.title==='Scene Uji Reload');return {scenes:S.file.projects.map(p=>p.title),uji:p?{dur:p.duration,cams:p.cinematography.cameras.length}:null}`));
  // 6. ekspor → impor (jadi project baru)
  put('export_import', await T(`const S=T.S;const before=S.file.projects.length;const txt=JSON.stringify(S.file);S.importRigmoText(txt);await T.raf(10);return {newDoc:S.docId,title:S.file.title,scenes:S.file.projects.length,sameCount:S.file.projects.length===before}`));
  await sleep(2000);
  // 7. pulihkan scene yatim (file cine palsu di disk)
  fs.writeFileSync(REPO + '/cine/prj_orphantest01.json', JSON.stringify({ projectId: 'prj_orphantest01', title: 'Scene Hilang 3 Jam', cinematography: { aspect: '16:9', passepartout: 0.86, guides: 'thirds', userEdited: true, savedAt: new Date().toISOString(), workCamera: { yaw: 0, pitch: 0.3, dist: 10, target: [0, 1, 0] }, cameras: [{ id: 'cam_o1', name: 'Cam O1', color: '#B8B8B8', visible: true, locked: false, eye: [5, 2, 5], aimMode: 'point', target: [0, 1, 0], followOffset: [0, 2, -5], followLocal: true, actorId: null, actorBone: 'pelvis', aimYawOffset: 0, aimPitchOffset: 0, smoothness: 0, focal: 35, roll: 0, projection: 'perspective', shake: 0, shakeFreq: 1, autoFocus: true, focusDist: 5, aperture: 0, motionBlur: 0, exposure: 0, transformKeys: [{ frame: 0, eye: [5, 2, 5], target: [0, 1, 0], roll: 0, ease: 'linear' }, { frame: 400, eye: [8, 2, 5], target: [0, 1, 0], roll: 0, ease: 'linear' }], lensKeys: [], shakeKeys: [], opticsKeys: [] }], cuts: [{ id: 'cut_o1', frame: 0, cameraId: 'cam_o1', label: 'Shot O1' }] } }));
  await reloadPage();
  await sleep(3000);
  put('orphans', await T(`return T.S.orphanScenes`));
  await menu('scene');
  await shot('06_scene_menu_orphan');
  put('m_recover', await item('^Pulihkan: Scene Hilang'));
  await sleep(800);
  put('recovered', await T(`const p=T.S.project;return {title:p.title,id:p.id,dur:p.duration,cams:p.cinematography.cameras.length,cuts:p.cinematography.cuts.length,orphans:T.S.orphanScenes.length}`));
  fs.rmSync(REPO + '/cine/prj_orphantest01.json', { force: true });
  // 8. hapus project user hasil impor
  const imp = await T(`return T.S.docs.filter(d=>!d.docId.startsWith('pack:')).map(d=>d.docId+'|'+d.title)`);
  put('user_docs', imp);
  await T(`await T.S.openDoc('${(imp[0] || '').split('|')[0]}');await T.raf(6);return 1`);
  await sleep(1500);
  await menu('project'); await item('^Hapus project'); await sleep(300);
  await shot('07_dialog_delete');
  await dialogOk('Hapus');
  await sleep(1500);
  put('after_delete', { state: await state(), diskProjects: fs.readdirSync(REPO + '/rigmo-data/projects') });
  await menu('project');
  await shot('08_project_menu_final');
  await c.key('Escape');
  put('logs', c.st.logs.slice(0, 20));
} catch (e) {
  put('ERROR', String(e?.stack || e));
}
await c.close();
