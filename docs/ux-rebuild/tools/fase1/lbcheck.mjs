// Regresi Last Bloom S01: Caleb berkuda (Midnight 9,6 m/s) di f300 dengan opsi default "Ikut scene" →
// kecepatan scene diteruskan DAN ditahan tempomat sampai W/S/Ctrl; take terpasang, 0 anomali di sambungan.
import { setup, results, startViaPicker, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/lbcheck_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
try {
  await T(`if(T.S.project.id!=='last_bloom_s01')T.S.selectProject('last_bloom_s01');T.S.setStudioMode('animate');T.S.pause();
    T.S.setSceneRecOpts({countdownSec:0,startFrom:'playhead',autoStop:'none',camera:'follow',others:'play',after:'hold',blend:8,mount:'',startFoot:'scene',startHorse:'scene'});return 1`);
  const fps = await T(`return await T.fps(3000)`);
  await T(`T.E.settings.timeScale=${Math.max(0.05, Math.min(1, +(fps / 24).toFixed(3)))};await T.seek(300,8);return 1`);
  put('meta', await T(`return T.G.sceneRecMeta({kind:'actor',id:'caleb',name:'Caleb Hale'})`));
  put('start', await startViaPicker(c, 'Caleb Hale'));
  await T(`return await T.waitPhase('recording',60000)`);
  put('at_start', await T(`window.__hid=T.S.sceneRec.horseId;return {horse:T.S.sceneRec.horseId,ms:T.r3(T.E.horseLoco.speed),cruise:T.E.recCruise,pace:T.r3(T.E.horsePaceProgress),m:T.E.mountCtrl.state}`));
  const s = [];
  for (const f of [306, 312, 318, 324]) {
    await T(`return await T.waitFrame(${f})`);
    s.push(await T(`return {f:T.r3(T.S.exactFrame),ms:T.r3(T.E.horseLoco.speed),cruise:!!T.E.recCruise}`));
  }
  put('cruise', s);
  await c.key('Control', 'down');
  await T(`return await T.waitFrame(340)`);
  put('after_ctrl', await T(`return {f:T.r3(T.S.exactFrame),ms:T.r3(T.E.horseLoco.speed),cruise:!!T.E.recCruise}`));
  await c.key('Control', 'up');
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(600);
  put('result', await T(`return T.S.sceneRecResult?.text`));
  put('takes', await T(`return {caleb:T.takes('caleb').filter(t=>t.src==='scene'),horse:T.takes(window.__hid).filter(t=>t.src==='scene')}`));
  put('steps', await T(`const o=[];let p=null;for(let f=298;f<=312;f++){await T.seek(f,3);const w=T.pose('caleb');if(p)o.push(T.r3(Math.hypot(w.x-p.x,w.z-p.z)*100));p=w}return o`));
  put('issues', await T(`return await T.issues('caleb',296,330)`));
  put('logs', c.st.logs.slice(0, 10));
} catch (e) {
  put('ERROR', String(e?.stack || e));
}
await c.close();
