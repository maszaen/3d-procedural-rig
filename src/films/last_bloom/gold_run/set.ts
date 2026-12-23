/** The Last Bloom · 01 · Gold Run: Ranger, Caleb, peti emas, debu dan asap di atas satu jam (`marks.ts`).
 *  Keretanya kereta asli peta (Copper Valley No. 27). Posisinya dikunci lewat track kereta di proyek. */
import * as T from 'three';
import { registerFilmSet, type FilmSet, type FilmSetActors, type FilmSetWorld } from '../../../studio/filmSets';
import { blendBakedWorldPoses, createWorldPose, rebuildDerivedJoints, type WorldPose } from '../../../sim/worldPose';
import { DIM } from '../../../sim/dims';
import { solveTwoBone } from '../../../sim/mathx';
import { blendHorseSnapshots } from '../../../sim/horseLocomotion';
import { DECK } from '../../../sim/train';
import { FaceRig, type Expression } from '../../../sim/face';
import { unpackRide, type HorseFrame } from './ride';
import { STUNT, stuntPose } from './stunt';
import { CHEST, goldBar, goldChest, satchel, strapMaterial } from '../../../assets/goldProps';
import { puffCloud, type Puff } from '../../../assets/puffs';
import { END, FPS, GOLD_RUN, SHOT, GRABS, LID, PRIZE, carS, clamp, ease, goldCar } from './marks';
import rideRows from './ride.json';

/** Tempat peti di dek: kiri dan depan terhadap tengah gerbong. */
export const CHEST_AT = { u: 0.8, v: 0.36 };
const DEG = Math.PI / 180;
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

/** Wajah: serius sepanjang pencurian, tegang saat meloncat, kaget sesaat saat melihat terowongan. */
const FACE: Array<[number, Expression]> = [
  [0, 'serious'], [27.4, 'tense'], [32.6, 'angry'], [34.4, 'serious'], [45, 'fear'], [47, 'tense'], [50.6, 'angry'], [52.4, 'tense'], [54.2, 'serious'],
];

export function stageGoldRun(world: FilmSetWorld): FilmSet {
  const set = new T.Group();
  set.name = 'The Last Bloom · Gold Run';
  world.scene.add(set);
  const ride = unpackRide(rideRows as number[][]);
  const pose = createWorldPose(), stunt = createWorldPose(), face = new FaceRig();
  const scratch: HorseFrame = structuredClone(ride[0].horse);

  // ── Peti emas di gerbong ──
  const chest = goldChest();
  set.add(chest.group);
  const lockHome = v3(-CHEST.w / 2 - 0.045, CHEST.h - 0.09, 0);
  const taken = [2, 4, 5].map((j) => chest.bars[18 + j]);
  const homes = taken.map((b) => ({ at: b.position.clone(), turn: b.quaternion.clone() }));
  const loose = taken.map(() => {
    const b = goldBar();
    set.add(b);
    return b;
  });

  const prize = goldBar();
  set.add(prize);

  // ── Tas selempang ──
  const bag = satchel();
  set.add(bag.group);
  const loop = [[0.15, 0, 0], [0.1, 0.11, 0.118], [0, 0.22, 0.13], [-0.085, 0.325, 0.085], [-0.108, 0.372, 0], [-0.085, 0.325, -0.09], [0, 0.22, -0.12], [0.1, 0.11, -0.108]];
  const strap = new T.Mesh(
    new T.TubeGeometry(new T.CatmullRomCurve3(loop.map(([x, y, z]) => v3(x, y, z)), true), 64, 0.009, 6, true),
    strapMaterial(),
  );
  strap.castShadow = true;
  set.add(strap);

  // ── Debu kuku dan rem, asap tembakan ──
  const dust: Puff[] = [], smoke: Puff[] = [], spark: Puff[] = [];
  let seed = 7;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let f = 1; f < ride.length; f++) {
    const a = ride[f - 1].horse, b = ride[f].horse, run = ride[f].speed;
    if (b.groundY > 1) continue;
    b.hooves.forEach((h, i) => {
      const down = a.hooves[i].y - a.groundY > 0.03 && h.y - b.groundY <= 0.03;
      const slide = ride[f].dust.slideIntensity > 0.2 && i > 1;
      if (!slide && (!down || run < 4)) return;
      const n = slide ? 4 : 2, sn = Math.sin(b.heading), c = Math.cos(b.heading);
      for (let k = 0; k < n; k++) dust.push({
        t0: f / FPS + rnd() * 0.04, life: 0.8 + rnd() * (slide ? 1.6 : 0.9), x: h.x + (rnd() - 0.5) * 0.2, y: b.groundY + 0.04, z: h.z + (rnd() - 0.5) * 0.2,
        vx: sn * run * (slide ? 0.5 : 0.16) + (rnd() - 0.5) * 1.3, vy: 0.5 + rnd() * (slide ? 1.2 : 0.8), vz: c * run * (slide ? 0.5 : 0.16) + (rnd() - 0.5) * 1.3,
        r0: 0.05, r1: (slide ? 0.55 : 0.28) + rnd() * 0.3, alpha: slide ? 0.42 : 0.26, seed: rnd(), drag: 2.6,
      });
    });
  }
  const muzzle = v3(), barrel = v3();
  const dustCloud = puffCloud(dust, 0xcdb58c, { max: 600 });
  set.add(dustCloud.mesh);
  let powder: ReturnType<typeof puffCloud> | undefined, flash: ReturnType<typeof puffCloud> | undefined;
  const blink = new T.PointLight(0xffc27a, 0, 5, 1.6);
  set.add(blink);

  const at = (u: number, y: number, v: number, t: number, out = v3()) => {
    const car = goldCar(t), c = Math.cos(car.yaw), s = Math.sin(car.yaw);
    return out.set(car.x + u * c + v * s, y, car.z - u * s + v * c);
  };
  const q = new T.Quaternion(), e = new T.Euler(), tmp = v3(), gx = v3(), gy = v3(), m = new T.Matrix4();

  return {
    update(t: number, cast: FilmSetActors) {
      const caleb = cast.actors.get('caleb'), ranger = cast.horses.get('ranger')?.model;
      if (!caleb || !ranger) return;
      const f = clamp(t * FPS, 0, END * FPS), i = Math.floor(f), j = Math.min(i + 1, ride.length - 1), u = f - i;
      const a = ride[i], b = ride[j], now = f / FPS;
      blendHorseSnapshots(a.horse, b.horse, u, scratch);
      ranger.applyLocomotionWorldIK(scratch);

      // Pose: pelana, lalu jalur aksi, lalu pelana lagi.
      const rider = blendBakedWorldPoses(a.rider, b.rider, u, pose);
      const free = ease(STUNT.from, STUNT.from + 0.12, now) * (1 - ease(STUNT.to - 0.3, STUNT.to, now));
      if (free < 1) look(rider, now, scratch);
      let p: WorldPose = rider;
      if (free > 0) {
        stuntPose(now, stunt);
        p = free < 1 ? blendBakedWorldPoses(rider, stunt, free, stunt) : stunt;
      }
      payoff(p, now, scratch);
      const held = now < STUNT.from + 0.35 || now > STUNT.to - 0.45;
      ranger.setReinHands(held ? p.hand : null);
      let mood: Expression = 'serious';
      for (const [from, name] of FACE) if (now >= from) mood = name;
      face.setExpression(mood);
      face.sampleAt(now);
      // Bibir menekan ke bawah. Tidak ada senyum di sepanjang pencurian.
      if (mood !== 'fear') Object.assign(face.p, { mouthCurve: -0.62, mouthW: 0.3, mouthSkew: 0, mouthOpen: mood === 'angry' ? 0.05 : 0 });
      face.version = 1000 * FACE.findIndex(([, name]) => name === mood) + Math.floor(now * FPS);
      const { view, wardrobe } = caleb;
      view.gunVisible = now > SHOT - 0.9 && now < SHOT + 0.62;
      view.applyWorldPose(p, { face });
      wardrobe?.updateWorld(p);
      view.contactShadow.visible = now > STUNT.from + 6.6 && now < STUNT.to - 1.5;
      view.contactShadow.position.y = DECK + 0.004;

      // ── Peti, tutup, gembok ──
      const car = goldCar(now);
      at(CHEST_AT.u, DECK, CHEST_AT.v, now, chest.group.position);
      chest.group.rotation.y = car.yaw;
      const lid = 0.45 * ease(LID, LID + 0.25, now) + 0.6 * ease(LID + 0.12, LID + 0.5, now) + 0.85 * ease(LID + 0.35, LID + 0.72, now);
      chest.lid.rotation.z = -(lid - 0.05 * Math.sin((now - LID - 0.72) * 17) * Math.exp(-Math.max(0, now - LID - 0.72) * 5) * (now > LID + 0.72 ? 1 : 0));
      const drop = Math.max(0, now - SHOT - 0.03), land = 0.29;
      chest.lock.position.copy(lockHome);
      chest.lock.rotation.set(0, 0, 0);
      if (drop > 0) {
        const s = Math.min(drop, land), after = Math.max(0, drop - land), hop = after < 0.18 ? 2.2 * after * (0.18 - after) * 4 : 0;
        chest.lock.position.set(lockHome.x - 0.36 * s - 0.1 * Math.min(after, 0.2), Math.max(0.02, lockHome.y - 4.9 * s * s + hop), 0.22 * s + 0.12 * Math.min(after, 0.2));
        chest.lock.rotation.set(9 * s, 0, 7 * s + 3 * Math.min(after, 0.25));
      }

      // ── Emas dari peti ke tangan ke tas ──
      bag.group.position.set(0.178, 0.045, 0.02).applyQuaternion(p.torsoQ).add(p.pelvis);
      bag.group.quaternion.copy(p.torsoQ).slerp(q.setFromEuler(e.set(0, Math.atan2(2 * (p.torsoQ.w * p.torsoQ.y + p.torsoQ.x * p.torsoQ.z), 1 - 2 * (p.torsoQ.y ** 2 + p.torsoQ.x ** 2)), 0)), 0.75);
      const full = GRABS.reduce((n, g) => n + ease(g.stow - 0.05, g.stow + 0.12, now), 0) / GRABS.length;
      bag.body.scale.set(1 + 0.28 * full, 1 + 0.06 * full, 1);
      bag.flap.rotation.z = 1.9 * GRABS.reduce((n, g) => Math.max(n, ease(g.stow - 0.5, g.stow - 0.2, now) * (1 - ease(g.stow + 0.12, g.stow + 0.42, now))), 0);
      strap.position.copy(p.pelvis);
      strap.quaternion.copy(p.torsoQ);
      // Setelah lolos: satu batang ditarik dari tas, dilihat, lalu disimpan lagi.
      prize.visible = now > PRIZE.out && now < PRIZE.back;
      if (prize.visible) {
        const free = ease(PRIZE.out, PRIZE.out + 0.3, now) * (1 - ease(PRIZE.back - 0.3, PRIZE.back, now));
        prize.position.copy(bag.group.localToWorld(gx.set(0, -0.06, 0))).lerp(gy.copy(p.hand[1]).add(tmp.set(0, 0.012, 0)), free);
        prize.quaternion.setFromEuler(e.set(0.25 * free, scratch.heading + 1.15 + 0.35 * Math.sin((now - PRIZE.out) * 1.7), -0.35 * free, 'YXZ'));
      }
      GRABS.forEach((g, k) => {
        const away = now >= g.take;
        taken[k].visible = !away;
        const bar = loose[k];
        bar.visible = away && now < g.stow + 0.04;
        if (!bar.visible) return;
        const lift = ease(g.take, g.take + 0.1, now), sink = ease(g.stow - 0.08, g.stow + 0.04, now);
        chest.group.localToWorld(tmp.copy(homes[k].at));
        bar.position.copy(p.hand[1]).addScaledVector(gy.set(0, 1, 0), -0.028).lerp(tmp, 1 - lift).lerp(bag.group.localToWorld(gx.set(0, -0.07, 0)), sink);
        q.copy(chest.group.quaternion).multiply(homes[k].turn);
        bar.quaternion.copy(q);
        bar.rotateX(0.5 * Math.sin(Math.PI * ease(g.take, g.stow, now)));
        bar.rotateY(1.2 * ease(g.take + 0.15, g.stow, now));
      });

      // ── Revolver: laras ke gembok, letusan, asap ──
      if (view.gunVisible) {
        chest.group.localToWorld(tmp.copy(lockHome));
        const aim = ease(SHOT - 0.42, SHOT - 0.12, now) * (1 - ease(SHOT + 0.2, SHOT + 0.45, now));
        barrel.subVectors(p.hand[1], p.elbow[1]).normalize().lerp(gx.subVectors(tmp, p.hand[1]).normalize(), aim).normalize();
        const kick = now > SHOT ? 0.62 * Math.exp(-(now - SHOT) * 9) : 0;
        barrel.y += kick;
        barrel.normalize();
        gx.set(0, 1, 0).cross(barrel).normalize();
        gy.crossVectors(barrel, gx);
        view.gun.quaternion.setFromRotationMatrix(m.makeBasis(gx, gy, barrel));
        muzzle.copy(p.hand[1]).addScaledVector(barrel, 0.215).addScaledVector(gy, 0.052);
      }
      blink.intensity = now >= SHOT && now < SHOT + 0.06 ? 3.2 : 0;
      if (now >= SHOT - 0.5 && !powder) {
        // Titik letusan dihitung sekali dari pose tepat pada bingkai tembakan.
        const s = stuntPose(SHOT), o = s.hand[1], c = goldCar(SHOT), vx = Math.sin(c.yaw) * 6.4, vz = Math.cos(c.yaw) * 6.4;
        const k = at(CHEST_AT.u - CHEST.w / 2 - 0.05, DECK + CHEST.h - 0.09, CHEST_AT.v, SHOT), d = k.clone().sub(o).normalize();
        for (let n = 0; n < 16; n++) smoke.push({ t0: SHOT + n * 0.006, life: 0.7 + rnd() * 0.9, x: o.x + d.x * 0.24, y: o.y + 0.05 + d.y * 0.24, z: o.z + d.z * 0.24,
          vx: vx + d.x * (1 + rnd() * 2.6) + (rnd() - 0.5), vy: d.y * 2 + rnd() * 1.4, vz: vz + d.z * (1 + rnd() * 2.6) + (rnd() - 0.5), r0: 0.03, r1: 0.16 + rnd() * 0.2, alpha: 0.42, seed: rnd(), drag: 1.7 });
        for (let n = 0; n < 5; n++) spark.push({ t0: SHOT, life: 0.085, x: o.x + d.x * (0.24 + n * 0.035), y: o.y + 0.05 + d.y * (0.24 + n * 0.035), z: o.z + d.z * (0.24 + n * 0.035), vx: 10 * Math.sin(c.yaw), vy: 0, vz: 10 * Math.cos(c.yaw), r0: 0.05 + 0.012 * n, r1: 0.1, alpha: 2.4, seed: rnd(), drag: 0 });
        for (let n = 0; n < 26; n++) spark.push({ t0: SHOT + 0.01, life: 0.16 + rnd() * 0.24, x: k.x, y: k.y, z: k.z, vx: 10 * Math.sin(c.yaw) - d.x * rnd() * 4 + (rnd() - 0.5) * 6, vy: 0.5 + rnd() * 3.4, vz: 10 * Math.cos(c.yaw) - d.z * rnd() * 4 + (rnd() - 0.5) * 6, r0: 0.014, r1: 0.004, alpha: 3, seed: rnd(), drag: 0.6 });
        powder = puffCloud(smoke, 0xe6e2d8, { max: 60 });
        flash = puffCloud(spark, 0xffc062, { max: 60, glow: true, shade: 1 });
        set.add(powder.mesh, flash.mesh);
      }
      blink.position.copy(muzzle);
      powder?.update(now);
      flash?.update(now);
      dustCloud.update(now);
    },
    hide() {
      world.scene.remove(set);
      set.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        o.geometry.dispose();
        for (const k of [o.material].flat()) k.dispose();
      });
    },
  };

  /** Tangan kanan merogoh tas di pinggul kiri lalu mengangkat emas ke depan dada. */
  function payoff(p: WorldPose, t: number, h: HorseFrame) {
    const w = ease(PRIZE.out - 0.5, PRIZE.out - 0.05, t) * (1 - ease(PRIZE.back, PRIZE.back + 0.5, t));
    if (w <= 0) return;
    const up = ease(PRIZE.out + 0.05, PRIZE.out + 0.55, t) * (1 - ease(PRIZE.back - 0.55, PRIZE.back - 0.05, t));
    const c = Math.cos(h.heading), s = Math.sin(h.heading);
    const local = (x: number, y: number, z: number) => v3(p.pelvis.x + x * c + z * s, p.pelvis.y + y, p.pelvis.z - x * s + z * c);
    const goal = p.hand[1].clone().lerp(local(0.13, 0.05, 0.13).lerp(local(-0.17, 0.235, 0.33), up), w);
    const pole = local(-0.6, -0.1, 0.1).sub(p.pelvis);
    solveTwoBone(p.shoulder[1], goal, DIM.upperArm, DIM.foreArm, pole, p.elbow[1], p.hand[1]);
    rebuildDerivedJoints(p);
  }

  /** Tatapan di pelana: ikuti kereta, jalan di depan, atau emas di tas. */
  function look(p: WorldPose, t: number, h: HorseFrame) {
    const aimAt = (x: number, y: number, z: number, w: number) => {
      if (w <= 0) return;
      const dx = x - p.headC.x, dy = y - p.headC.y, dz = z - p.headC.z;
      let yaw = Math.atan2(dx, dz) - h.heading;
      yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      yaw = clamp(yaw, -78 * DEG, 78 * DEG);
      const pitch = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -25 * DEG, 42 * DEG);
      p.headQ.slerp(q.setFromEuler(e.set(pitch, h.heading + yaw, 0, 'YXZ')), w);
    };
    const gold = goldCar(t);
    if (t < 13) {
      // Menunggu di jembatan: mata mengikuti lokomotif di seberang ngarai.
      const z = 28 - (carS(t) + 52);
      aimAt(85.2, 3, z, 1 - ease(11.5, 12.4, t));
    } else if (t < STUNT.from + 0.3) {
      aimAt(gold.x, 2.4, gold.z, 0.85 * ease(16, 17.4, t) * (1 - 0.8 * ease(18.2, 18.8, t) * (1 - ease(20.2, 21, t))));
    } else {
      const c = at(0, 2.6, 0, t);
      aimAt(c.x, c.y, c.z, 0.8 * ease(53, 53.7, t) * (1 - ease(55.4, 56.2, t)));
      const hand = p.pelvis;
      aimAt(hand.x + 0.5 * Math.sin(h.heading), hand.y, hand.z + 0.5 * Math.cos(h.heading), 0.8 * ease(55.6, 56.1, t) * (1 - ease(PRIZE.back, PRIZE.back + 0.5, t)));
    }
  }
}
registerFilmSet(GOLD_RUN, { build: stageGoldRun });
