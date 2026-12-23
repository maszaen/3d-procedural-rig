import { setup, results, startViaPicker, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/coat_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
try {
  const q = `const info=(m)=>({coat:m.getCoat?.(),body:m.coatBodyMat?{c:m.coatBodyMat.color?.getHexString(),map:!!m.coatBodyMat.map,em:m.coatBodyMat.emissive?.getHexString()}:null,theme:m.theme??m.curTheme??null});`;
  put('scene', await T(`if(T.S.project.id!=='last_bloom_s01')T.S.selectProject('last_bloom_s01');T.S.setStudioMode('animate');T.S.pause();await T.seek(300,8);${q}
    const h=T.G.horseSlots.get('midnight');let mats=[];h.model.group.traverse(o=>{if(o.isMesh&&mats.length<6)mats.push(o.name+':'+(o.material?.name||'')+':'+(o.material?.color?.getHexString?.()||''))});
    return {spec:T.S.project.aiStage.horses.map(x=>({id:x.id,coat:x.coat})),slot:info(h.model),eng:info(T.E.horseView),mats}`));
  await T(`T.S.setSceneRecOpts({countdownSec:5,startFrom:'playhead',autoStop:'none',camera:'follow',others:'play',after:'hold',blend:8});return 1`);
  await startViaPicker(c, 'Caleb Hale');
  await T(`return await T.waitPhase('countdown',60000)`);
  await sleep(1500);await c.shot(out+'/v2_20_coat_countdown.jpg');put('rec', await T(`${q}let mats=[];T.E.horseView.group.traverse(o=>{if(o.isMesh&&mats.length<6)mats.push(o.name+':'+(o.material?.name||'')+':'+(o.material?.color?.getHexString?.()||''))});return {eng:info(T.E.horseView),mats,vis:T.E.horseView.group.visible}`));
  await c.key('Backspace');
  await T(`return await T.waitPhase(null,20000)`);
  put('after', await T(`${q}return {eng:info(T.E.horseView)}`));
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
