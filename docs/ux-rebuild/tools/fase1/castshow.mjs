// Karakter perempuan bawaan (badan perempuan) + contoh aset custom & kuda, tampak depan dan serong.
import fs from 'node:fs';
import { setup, results, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/castshow_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const shot = async (name) => {
  const r = await c.send('Page.captureScreenshot', { format: 'png', clip: { x: 80, y: 57, width: 1100, height: 618, scale: 1 } });
  fs.writeFileSync(`${out}/${name}.png`, Buffer.from(r.result.data, 'base64'));
};
const cam = (eye, target) => T(`const sp=window.__sp;const c=T.S.cameras[0];const y=T.E.terrain.heightAt(sp.x,sp.z,0);
  T.S.updateCameraTransform(c.id,{eye:[sp.x+${eye[0]},y+${eye[1]},sp.z+${eye[2]}],target:[sp.x+${target[0]},y+${target[1]},sp.z+${target[2]}],aimMode:'point'});
  T.S.setViewMode('viewfinder',false);T.G.viewportShading='material';T.S.seek(0);await T.raf(20);return 1`);
try {
  await T(`T.S.setStudioMode('animate');T.S.pause();T.S.createProject('Uji Pemeran Show');T.S.setStudioMode('animate');await T.raf(10);
    for(const a of [...T.S.project.aiStage.actors])T.S.removeCastMember(a.id);T.S.selectAnimActor(null);window.__sp=T.S.file.map.spawn;
    const sp=window.__sp;['clara','mara','rosa','bloom_ruth','ww_lizzie','mine_geo'].forEach((id,i)=>T.S.spawnHuman(id,{x:sp.x+(i-2.5)*0.85,z:sp.z,heading:0}));
    await T.raf(30);return 1`);
  await sleep(2500);
  await cam([0, 1.3, 5.6], [0, 1.0, 0]);
  await sleep(1500);
  await shot('16_perempuan_bawaan_depan');
  await cam([3.2, 1.3, 4.4], [0, 1.0, 0]);
  await sleep(1500);
  await shot('17_perempuan_bawaan_serong');
  // contoh aset custom: koboi gendut ber-duster, perempuan ideal bergaun, berotot pengawal, perempuan gendut + kuda custom
  await T(`for(const a of [...T.S.project.aiStage.actors])T.S.removeCastMember(a.id);
    const CA=await import(performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes('/src/studio/castAssets.ts')));
    const mk=(from,id,name,patch)=>{const a=structuredClone(CA.findCastAsset(from));Object.assign(a,{id,name},patch);CA.saveCastAsset(a);return id};
    const ids=[
      mk('walt','hum_show_1','Koboi Gendut',{body:'chubby',outfit:{base:{sleeves:'long',cuff:'shirt',legs:'long',shoes:'boots',collar:'trim',heel:true},pieces:['hat.bowler','duster','vest','belt.western','holster.left','star.sheriff']}}),
      mk('clara','hum_show_2','Penyanyi Ideal',{body:'femaleIdeal',shirt:'#3f5a8c',trim:'#e8d9b5',outfit:{base:{sleeves:'rolled',cuff:'none',legs:'long',shoes:'low',shoeColor:'#2b1d1d',collar:'shirt'},pieces:['dress.saloon','hair.rosaBun','tie.bow']}}),
      mk('jack','hum_show_3','Pengawal Berotot',{body:'muscular',outfit:{base:{sleeves:'long',cuff:'none',legs:'long',shoes:'boots',collar:'trim'},pieces:['hat.guard','uniform.guard','belt.guard','holster.right','badge.guard']}}),
      mk('rosa','hum_show_4','Ibu Peternak',{body:'femaleChubby',shirt:'#7c8b5a',trim:'#5a3a24',pants:'#4a4038',outfit:{base:{sleeves:'rolled',cuff:'none',legs:'long',shoes:'boots',collar:'trim'},pieces:['hat.clara','apron.ellis','hair.braid','belt.clara']}}),
    ];
    const sp=window.__sp;ids.forEach((id,i)=>T.S.spawnHuman(id,{x:sp.x+(i-1.5)*0.9,z:sp.z,heading:0}));
    const h=structuredClone(CA.findCastAsset('h_shadow'));Object.assign(h,{id:'hrs_show_1',name:'Kuda Hias',coat:'appaloosaLeopard',tack:{...h.tack,saddleStyle:'vaquero',blanketStyle:'turquoise_stripe',saddlebagStyle:'studded',bedrollStyle:'plaid_red',lantern:true},hair:{maneStyle:'braided',tailStyle:'braided',hairColor:'flaxen'}});
    CA.saveCastAsset(h);T.S.spawnHorse('hrs_show_1',{x:sp.x+3.6,z:sp.z-0.8,heading:-60});await T.raf(30);return 1`);
  await sleep(2500);
  await cam([0.8, 1.45, 6.4], [0.8, 1.0, 0]);
  await sleep(1500);
  await shot('18_aset_custom_depan');
  await cam([4.6, 1.4, 4.6], [0.8, 1.0, -0.2]);
  await sleep(1500);
  await shot('19_aset_custom_serong');
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
