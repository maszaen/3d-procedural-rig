// Rekam di scene dengan pemeran dari aset custom: pemain engine memakai kostum custom, take terpasang.
import fs from 'node:fs';
import { setup, results, startViaPicker, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/castrec_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
try {
  await T(`T.S.setStudioMode('animate');T.S.pause();T.S.createProject('Uji Rekam Pemeran');T.S.setStudioMode('animate');await T.raf(10);
    for(const a of [...T.S.project.aiStage.actors])T.S.removeCastMember(a.id);T.S.selectAnimActor(null);
    T.S.setSceneRecOpts({countdownSec:0,startFrom:'playhead',autoStop:'none',camera:'follow',others:'play',after:'hold',blend:8});
    const sp=T.S.file.map.spawn;return T.S.spawnHuman('hum_show_1',{x:sp.x,z:sp.z,heading:0})`);
  const fps = await T(`return await T.fps(3000)`);
  await T(`T.E.settings.timeScale=${Math.max(0.05, Math.min(1, +(fps / 24).toFixed(3)))};await T.seek(12,6);return 1`);
  put('start', await startViaPicker(c, 'Koboi Gendut'));
  await T(`return await T.waitPhase('recording',60000)`);
  put('engine_look_during_rec', await T(`return {look:T.E.playerLookId,wardrobe:!!T.E.view&&T.E.view.group.children.length}`));
  await c.key('w', 'down');
  await T(`return await T.waitFrame(12+36)`);
  await c.key('w', 'up');
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(500);
  put('takes', await T(`return T.takes(T.S.project.aiStage.actors[0].id)`));
  put('result', await T(`return T.S.sceneRecResult?.text ?? T.S.sceneRecResult ?? null`));
  put('engine_look_after', await T(`return T.E.playerLookId`));
  put('console', (c.logs ?? []).filter((l) => /EXC|ERR/.test(l)).slice(0, 5));
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
