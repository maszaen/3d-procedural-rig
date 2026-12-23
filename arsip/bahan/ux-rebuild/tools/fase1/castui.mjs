// Tab Pemeran lewat UI: Add menu → spawn → salin aset → ubah badan/kostum/warna → pakai ke pemeran; kuda; reload.
import fs from 'node:fs';
import { setup, results, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/castui_results.json');
let c = await setup(out);
let T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const shot = async (name, clip) => {
  const r = await c.send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) });
  fs.writeFileSync(`${out}/${name}.png`, Buffer.from(r.result.data, 'base64'));
};
const click = (js) => T(`const el=(()=>{${js}})();if(!el)return 'MISSING';el.click();await T.raf(4);return 'ok'`);
const byText = (sel, text) => `return [...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>e.innerText.trim().startsWith(${JSON.stringify(text)}))`;
// pilih item BlenderSelect di dalam wadah
const pick = async (wrapSel, label) => {
  const a = await click(`return document.querySelector(${JSON.stringify(wrapSel)})?.querySelector('[data-bl-select] button')`);
  await sleep(200);
  const b = await click(`const w=document.querySelector(${JSON.stringify(wrapSel)});return [...w.querySelectorAll('[data-bl-select] div button')].find(e=>e.innerText.trim().startsWith(${JSON.stringify(label)}))`);
  await sleep(250);
  return a + '/' + b;
};
const panelRect = () => T(`const p=document.querySelector('[data-cast-panel]');const sc=p.parentElement;const b=sc.getBoundingClientRect();return {x:Math.round(b.x),y:Math.round(b.y),width:Math.round(b.width),height:Math.round(b.height)}`);
try {
  await T(`T.S.setStudioMode('animate');T.S.pause();T.S.createProject('Uji Pemeran UI');T.S.setStudioMode('animate');await T.raf(10);
    for(const a of [...T.S.project.aiStage.actors])T.S.removeCastMember(a.id);return 1`);
  // 1. menu Add → Manusia (Pemeran)
  await click(byText('button', 'Add'));
  await sleep(300);
  put('add_menu_item', await click(`return document.querySelector('[data-add-cast="Manusia"]')`));
  await sleep(500);
  put('panel_open', await T(`return !!document.querySelector('[data-cast-panel]')`));
  // 2. pilih Walt → Tambah ke scene
  put('pick_walt', await pick('[data-cast-pick]', 'Walt · Sheriff'));
  put('spawn_walt', await click(byText('[data-cast-panel] button', 'Tambah ke scene')));
  await sleep(600);
  put('actors_after_spawn', await T(`return T.S.project.aiStage.actors.map(a=>[a.id,a.character,a.x,a.z,a.heading])`));
  // 3. salin jadi aset baru "Koboi Gendut"
  await click(byText('[data-cast-panel] button', 'Salin jadi aset baru'));
  await sleep(300);
  await T(`const i=document.querySelector('[data-cast-copy] input');i.focus();i.select();return 1`);
  await c.send('Input.insertText', { text: 'Koboi Gendut' });
  await click(byText('[data-cast-copy] button', 'Simpan aset'));
  await sleep(500);
  put('copied', await T(`const CA=await import(performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes('/src/studio/castAssets.ts')));
    return CA.customCastAssets().map(a=>[a.id,a.name,a.kind,a.body])`));
  // 4. ubah badan, topi, tambah rompi & warna baju
  put('body', await pick('[data-cast-body]', 'Gendut'));
  put('hat', await T(`const rows=[...document.querySelectorAll('[data-cast-panel] .flex.gap-\\\\[6px\\\\]')];return rows.length`));
  // topi: baris "Topi" di section Kostum
  const hatRow = `[...document.querySelectorAll('[data-cast-panel] div')].find(d=>d.children.length===2&&d.children[0].innerText==='Topi')`;
  await T(`window.__hatRow=${hatRow};window.__hatRow.setAttribute('data-test-hat','1');return 1`);
  put('hat_pick', await pick('[data-test-hat]', 'Topi bowler (Doc)'));
  put('outer_add', await pick('[data-cast-cat="outer"]', 'Mantel debu panjang'));
  put('asset_after_edit', await T(`const CA=await import(performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes('/src/studio/castAssets.ts')));
    const a=CA.customCastAssets().find(x=>x.name==='Koboi Gendut');return {body:a.body,pieces:a.outfit.pieces}`));
  // 5. pakai ke pemeran Walt di scene
  const actorId = await T(`return T.S.project.aiStage.actors[0].id`);
  await T(`T.S.selectAnimActor(${JSON.stringify(actorId)});await T.raf(4);return 1`);
  put('apply', await click(byText('[data-cast-member-actions] button', 'Pakai aset terpilih')));
  await sleep(800);
  put('actor_uses_custom', await T(`const a=T.S.project.aiStage.actors[0];const s=T.G.slots.get(a.id);return {character:a.character,lookSig:s?.lookSig,wardrobe:!!s?.wardrobe,embedded:(T.S.file.castAssets||[]).map(x=>x.name)}`));
  // kamera ke aktor + screenshot
  await T(`const a=T.S.project.aiStage.actors[0];const c=T.S.cameras[0];const y=T.E.terrain.heightAt(a.x,a.z,0);
    const r=(a.heading||0)*Math.PI/180;T.S.updateCameraTransform(c.id,{eye:[a.x+Math.sin(r)*2.6+1.2,y+1.3,a.z+Math.cos(r)*2.6],target:[a.x,y+1.0,a.z],aimMode:'point'});
    T.S.setViewMode('viewfinder',false);T.G.viewportShading='material';T.S.seek(0);await T.raf(20);return 1`);
  await sleep(1500);
  await shot('10_ui_manusia');
  const pr = await panelRect();
  await shot('11_panel_manusia', pr);
  // 6. kuda: bagian Kuda, Shadow, tambah, salin, ubah bulu/selimut/surai, pakai
  await click(byText('[data-cast-panel] button', 'Kuda'));
  await sleep(300);
  put('pick_shadow', await pick('[data-cast-pick]', 'Shadow'));
  put('spawn_horse', await click(byText('[data-cast-panel] button', 'Tambah ke scene')));
  await sleep(600);
  await click(byText('[data-cast-panel] button', 'Salin jadi aset baru'));
  await sleep(300);
  await T(`const i=document.querySelector('[data-cast-copy] input');i.focus();i.select();return 1`);
  await c.send('Input.insertText', { text: 'Kuda Uji' });
  await click(byText('[data-cast-copy] button', 'Simpan aset'));
  await sleep(500);
  const rowAttr = async (label, attr) => T(`const d=[...document.querySelectorAll('[data-cast-panel] div')].find(d=>d.children.length===2&&d.children[0].innerText===${JSON.stringify(label)});if(!d)return 'MISSING';d.setAttribute(${JSON.stringify(attr)},'1');return 1`);
  await rowAttr('Bulu', 'data-t-coat');
  put('coat', await pick('[data-t-coat]', 'Golden Palomino'));
  await rowAttr('Selimut', 'data-t-blanket');
  put('blanket', await pick('[data-t-blanket]', 'Biru kavaleri'));
  await rowAttr('Surai', 'data-t-mane');
  put('mane', await pick('[data-t-mane]', 'Kepang'));
  const horseId = await T(`return T.S.project.aiStage.horses[0].id`);
  await T(`T.S.selectAnimActor(${JSON.stringify(horseId)});await T.raf(4);return 1`);
  put('apply_horse', await click(byText('[data-cast-member-actions] button', 'Pakai aset terpilih')));
  await sleep(800);
  put('horse_spec', await T(`const h=T.S.project.aiStage.horses[0];const s=T.G.horseSlots.get(h.id);return {coat:h.coat,model:s.model.getCoat(),blanket:h.tack?.blanketStyle,mane:h.hair?.maneStyle,asset:h.asset}`));
  await T(`const h=T.S.project.aiStage.horses[0];const c=T.S.cameras[0];const y=T.E.terrain.heightAt(h.x,h.z,0);
    T.S.updateCameraTransform(c.id,{eye:[h.x+3.6,y+1.8,h.z+3.2],target:[h.x,y+1.2,h.z],aimMode:'point'});T.S.seek(0);await T.raf(20);return 1`);
  await sleep(1500);
  await shot('12_ui_kuda');
  await shot('13_panel_kuda', await panelRect());
  put('console_errors', c.logs?.filter?.((l) => l.startsWith('EXC') || l.startsWith('ERR')).slice(0, 5) ?? null);
  // 7. reload: aset custom & pemeran tetap
  await T(`T.S.saveNow&&await T.S.saveNow();return 1`);
  await sleep(1500);
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
