/** Kunci · kereta, kunci, dan benda cerita lain yang berpindah tangan. Pemain, warga, dan benda lepas digambar panggungnya. */
import * as T from 'three';
import { glint, irisAt, irisOut, rays, twinkle } from 'rigmo/assets/cartoonFx';
import { henNest } from 'rigmo/assets/hen';
import { JAIL, jailWagon } from 'rigmo/assets/jailWagon';
import { bigKey, splat, suspenders, wig } from 'rigmo/assets/slapstick';
import { snore } from 'rigmo/sim/acting/moves';
import { growBump } from 'rigmo/studio/acting/gags';
import './a_buka';
import './b_tangan';
import { hair } from './c_karet';
import { keyLife, keyToss } from './d_jagung';
import { eggLife, eggSpot, lastEgg } from './e_telur';
import { door, lock, shade } from './f_bebas';
import { keyThrow, muck } from './g_kejar';
import { iris } from './h_tutup';
import './sela';
import './judul';
import './kuda';
import './pasar';
import { NEST, ORIGIN, cue, jack, keyHang, onWagon, show, stage, v, walt } from './panggung';

snore(walt, 6, show.length + 40, (t) => cue(t, 'dengkur', 0.6));

const DEG = Math.PI / 180, NEVER = 1e9, when = (mark: string) => show.marks.get(mark) ?? NEVER, unit = (x: number) => Math.min(1, Math.max(0, x));
/** Kapan kuncinya berkilau: semua tanda yang namanya diawali `kunci`. */
const GLINTS = [...show.marks].filter(([n]) => n.startsWith('kunci')).map(([, t]) => t).sort((a, b) => a - b);

stage.add((set) => {
  const wagon = jailWagon(), nest = henNest(), key = bigKey();
  wagon.group.matrixAutoUpdate = false;
  nest.position.set(NEST[0], NEST[1] - 0.46, NEST[2]);
  wagon.group.add(nest);
  set.add(wagon.group, key);
  const stains = muck.filter((m) => m.r > 0).map((m, i) => { const o = splat(m.color, m.r, i + 11), y = m.at[1] + JAIL.floor; o.position.set(m.at[0], y, m.at[2]); o.visible = false; wagon.group.add(o); return { o, t: m.t, y }; });
  // Bayangan gerombolan: penghalang matahari yang tidak terlihat.
  const cloak = new T.Mesh(new T.BoxGeometry(9, 0.1, 6), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  cloak.castShadow = true;
  const mane = wig(), strap = suspenders(), bigEgg = lastEgg(), shine = rays(), glow = new T.PointLight(0xffd884, 0, 4, 1.4), spark = glint(), flash = glint(), ring = irisOut(key.position);
  mane.position.set(0, 0.3, -0.02); mane.scale.setScalar(1.05); mane.rotation.set(0.5, 0, 0);
  set.add(cloak, bigEgg.group, shine, glow, spark, flash, ring.m);

  const turn = new T.Quaternion(), e = new T.Euler();
  /** Di pinggang Walt, ikut kereta. */
  const hang = (t: number) => { const k = keyHang(t), m = onWagon(t); key.position.copy(k.at).applyMatrix4(m); key.quaternion.setFromRotationMatrix(m).multiply(turn.setFromEuler(e.set(k.turn * DEG, 0, k.pull * DEG))); };
  /** Kunci: di pinggang, di paruh, di perut, di telur, lalu di tangan Jack, di gembok, terlempar, dan kembali ke pinggang. */
  const placeKey = (t: number, bird: { root: T.Group; head: T.Group }) => {
    key.visible = !(t >= keyLife.gone && t < eggLife.open);
    key.scale.setScalar(1);
    if (t < keyLife.beak) hang(t);
    else if (t < keyLife.gone) {
      const toss = keyToss(t);
      bird.root.updateMatrixWorld(true);
      bird.head.localToWorld(key.position.set(0, -0.004, 0.1));
      if (toss) {
        // Melayang di atas paruh, berputar di titik tengahnya, lalu masuk dengan gigi kunci lebih dulu.
        key.quaternion.setFromEuler(e.set(0, 0.5, toss.turn)); key.scale.setScalar(toss.size);
        key.position.add(v(0, toss.up, 0)).add(v(0, 0.15 * toss.size, 0).applyQuaternion(key.quaternion));
      } else key.quaternion.setFromEuler(e.set(0.2 * Math.sin(t * 0.5), 0.5, 0));
    } else if (t < eggLife.take) {
      key.position.copy(eggSpot(t)).add(v(0, 0.2 + 0.05 * Math.min(1, (t - eggLife.open) / 8), 0));
      key.quaternion.setFromEuler(e.set(0, t * 0.12, 0));
    } else if (keyThrow.path && t >= keyThrow.land) hang(t);
    else if (keyThrow.path && t >= keyThrow.from) {
      const a = t - keyThrow.from;
      key.position.copy(keyThrow.path(t)); key.scale.setScalar(1 + 1.5 * Math.sin(Math.PI * Math.min(1, a / (keyThrow.land - keyThrow.from))));
      key.quaternion.setFromEuler(e.set(a * 0.55, 0.4, a * 0.2));
    } else if ((t >= lock.insert - 9 && t < lock.drop) || (t >= lock.back && t < keyThrow.from - 8)) {
      // Di lubang gembok: menempel, lalu diputar.
      const again = t >= lock.back, turnAt = again ? lock.back + 8 : lock.open - 3;
      key.position.set(JAIL.lock[0] - 0.33 + 0.06 * unit((t - (again ? lock.back : lock.insert - 3)) / 3), JAIL.lock[1] - 0.01, JAIL.lock[2] - 0.02).applyMatrix4(onWagon(t));
      key.quaternion.setFromEuler(e.set(unit((t - turnAt) / 3) * 1.6, 0, Math.PI / 2));
    } else {
      key.position.copy(jack.part('R', t)).add(v(0, 0.05, 0));
      key.quaternion.setFromEuler(e.set(0, 0.6 + 0.2 * Math.sin(t * 0.2), Math.PI));
    }
  };
  return {
    update(t, on) {
      wagon.group.matrix.copy(onWagon(t));
      wagon.group.matrixWorldNeedsUpdate = true;
      wagon.door.rotation.y = -door.at(t) * DEG;
      placeKey(t, on.hens.get('hen')!);
      for (const m of stains) { m.o.visible = t >= m.t; if (m.o.visible) { const a = t - m.t; m.o.scale.set(Math.min(1, 0.45 + a / 3), Math.min(1.25, 0.4 + a / 3 + a * 0.002), 1); m.o.position.y = m.y - 0.0016 * Math.min(a, 160); } }
      // Merayap dari kaki ke muka.
      cloak.visible = t >= shade.from && t < shade.to;
      cloak.position.set(ORIGIN[0] - 1.2, 3.0, ORIGIN[2] + 9.2 - 6.4 * unit((t - shade.from) / (shade.full - shade.from)));
      twinkle(spark, key.position.clone().add(v(0, -0.02, 0)), t - (GLINTS.filter((g) => g <= t).pop() ?? NEVER), 0.17, stage.lens(t));
      twinkle(flash, jack.part('head', t, [-0.06, 0.06, 0.2]), t - when('kilau'), 0.2, stage.lens(t));
      bigEgg.set(t);
      const lit = unit((t - eggLife.open) / 5) * (1 - unit((t - eggLife.take - 26) / 8));
      shine.visible = lit > 0.01; shine.position.copy(key.position).add(v(0, -0.12, -0.06)); shine.scale.setScalar(1.15 * lit * (1 + 0.06 * Math.sin(t * 0.6))); shine.material.rotation = t * 0.03;
      glow.position.copy(key.position).add(v(0.05, 0, 0.25)); glow.intensity = 0.7 * lit;
      // Penutup film bisu: lubangnya mengecil ke kunci, menunggu, lalu menutup.
      ring.set(irisAt(t, iris));
      // Wig Rosa: di kepala Jack topinya mengalah, lalu wignya pindah ke Dusty.
      const horse = on.horses?.get('dusty')?.model, hat = on.actors.get('jack')?.view.headGroup.getObjectByName('Hat'), jacket = (on.actors.get('benny')?.wardrobe as { jacket?: T.Group } | undefined)?.jacket, bun = on.actors.get('rosa')?.view.headGroup.getObjectByName('Hair');
      if (horse) { if (mane.parent !== horse.headGroup) horse.headGroup.add(mane); mane.visible = t >= hair.horse; }
      if (hat) hat.visible = !(t >= hair.land && t < hair.off);
      if (bun) bun.visible = false;
      if (jacket) { if (strap.parent !== jacket) jacket.add(strap); strap.visible = t < when('karet lepas'); }
    },
    hide() { mane.removeFromParent(); strap.removeFromParent(); },
  };
});
// Benjol di kening Jack mengangkat topinya. Yang kedua muncul setelah kepalanya kena atap.
growBump(stage, 'jack', when('benjol'), { lift: true });
growBump(stage, 'jack', when('benjol 2'), { r: 0.036, at: [0.052, 0.094, 0.14], tilt: [0.95, 0, -0.34], peak: 1.3, settle: 0.77 });
stage.open();
