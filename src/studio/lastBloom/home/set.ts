import * as T from 'three';
import { FaceRig } from '../../../sim/face';
import { copyWorldPose, createWorldPose } from '../../../sim/worldPose';
import { registerFilmSet, type FilmSetActors, type FilmSetWorld } from '../../filmSets';
import type { V3 } from '../../scene';
import { sampler } from '../sample';
import { castPaths, frames, gate, kitchen, support, v } from './blocking';
import lines from './lines.json';
export const homeId = 'last_bloom_s02',
  eye: V3 = [-4.4, 1.7, -46.65],
  pole: V3 = [-6.62, 1.66, -44.85];
function broadside() {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 1024;
  const g = c.getContext('2d')!;
  const paper = g.createRadialGradient(390, 460, 132, 387, 487, 640);
  paper.addColorStop(0, '#fff0b5');
  paper.addColorStop(0.85, '#e8c06b');
  paper.addColorStop(1, '#b67c35');
  g.fillStyle = paper;
  g.fillRect(0, 0, 768, 1024);
  const ink = '#3b2016';
  g.fillStyle = g.strokeStyle = ink;
  for (let i = 1; i < 12000; i++) g.fillRect((i * 97.93) % 768, (i * i * 1.74) % 1024, 1, 1);
  for (const d of [25, 39]) {
    g.lineWidth = d === 25 ? 8 : 3;
    g.strokeRect(d, d, 768 - 2 * d, 1024 - 2 * d);
  }
  function title(str: string, y: number, size: number) {
    g.font = size + 'px rye, Georgia, serif';
    g.textAlign = 'center';
    g.fillText(str, 384, y, 655);
  }
  title('WANTED', 193, 143);
  for (const y of [219, 755, 875]) g.fillRect(63, y, 642, 6);
  title('CALEB HALE', 731, 80);
  title('$1,000', 860, 113);
  title('★   REWARD   ★', 961, 69);
  function oval(x: number, y: number, w: number, h: number, fill = ink) {
    g.fillStyle = fill;
    g.beginPath();
    g.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
    g.fill();
  }
  g.save();
  oval(384, 442, 228, 193, '#be8c48');
  g.clip();
  for (let y = 240; y < 655; y += 7) {
    g.fillStyle = ink;
    g.fillRect(125, y, 525, 1.5);
  }
  oval(384, 656, 192, 117);
  oval(386, 455, 91, 118);
  oval(386, 452, 77, 91, '#ecb465');
  oval(386, 421, 78, 30);
  oval(350, 449, 18, 6);
  oval(422, 449, 18, 6);
  oval(384, 510, 24, 4);
  oval(384, 354, 103, 92);
  oval(384, 394, 208, 32);
  oval(384, 560, 111, 34, '#922e15');
  g.beginPath();
  g.moveTo(280, 568);
  g.lineTo(480, 553);
  g.lineTo(360, 646);
  g.fill();
  g.restore();
  for (const x of [61, 707]) oval(x, 62, 11, 11);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function props(set: T.Group) {
  function mesh(parent: T.Group, geo: T.BufferGeometry, color: number, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color }));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  mesh(set, new T.CylinderGeometry(0.098, 0.155, 7), 0x654330, pole[0], 3.5, pole[2]);
  mesh(set, new T.BoxGeometry(0.16, 0.18, 2), 0x654330, pole[0], 6.47, pole[2]);
  for (const z of [-0.76, 0.76]) {
    mesh(set, new T.CylinderGeometry(0.06, 0.06, 0.25), 0x6a6659, pole[0], 6.66, pole[2] + z);
    mesh(set, new T.BoxGeometry(108, 0.017, 0.017), 0x363333, 0, 6.75, pole[2] + z);
  }
  const map = broadside(),
    notice = new T.Mesh(new T.PlaneGeometry(0.81, 1.08), new T.MeshBasicMaterial({ map, side: T.DoubleSide }));
  notice.position.set(...pole);
  notice.lookAt(...eye);
  notice.translateZ(0.157);
  set.add(notice);
  const cup = new T.Group();
  set.add(cup);
  mesh(cup, new T.CylinderGeometry(0.067, 0.058, 0.14, 32, 1, true), 0x176974).material.side = T.DoubleSide;
  mesh(cup, new T.CylinderGeometry(0.057, 0.057, 0.006), 0x113639, 0, -0.067);
  mesh(cup, new T.TorusGeometry(0.066, 0.005, 8, 32), 0xfff4d4, 0, 0.07).rotation.x = Math.PI / 2;
  mesh(cup, new T.TorusGeometry(0.041, 0.009, 8, 24), 0x20636b, -0.085, 0);
  for (const [x, y, z, power] of [
    [-16, 2.9, -55.85, 6],
    [-15, 2.7, -51, 3.4],
  ]) {
    const light = new T.PointLight(0xffdeb1, power, 6);
    light.position.set(x, y, z);
    set.add(light);
  }
  return { map, cup };
}
const release = kitchen(419)
  .hand[1].clone()
  .add(v(0.09, 0, 0));
const fall = Math.sqrt((2 * (release.y - 0.425)) / 9.81);
export function cupAt(cup: T.Group, f: number, hand: T.Vector3) {
  const t = Math.max(0, (f - 419) / 24),
    after = Math.max(0, t - fall);
  cup.position.copy(f < 419 ? hand : release);
  if (f < 419) cup.position.x += 0.09;
  else {
    cup.position.y -= 4.905 * Math.min(t, fall) ** 2;
    cup.position.y += Math.max(0, after * (1.17 - 4.905 * after));
    cup.position.x -= 0.22 * Math.min(t, fall) + 0.12 * (1 - Math.exp(-4 * after));
    cup.position.z -= 0.13 * Math.min(t, fall);
  }
  cup.rotation.z =
    0.035 * Math.sin(f * 1.58) * Math.min(1, Math.max(0, (f - 345) / 40)) * (1 - Math.min(t * 12, 1)) -
    Math.min(Math.PI / 2, 3.7 * t);
}
export function stageHome(world: FilmSetWorld) {
  const set = new T.Group();
  set.name = 'Oak Avenue · Hale house';
  world.scene.add(set);
  const { map, cup } = props(set);
  const names = ['caleb', 'billy', 'ruth'],
    faces = names.map((name) => {
      const face = new FaceRig();
      face.setScript(
        lines.filter((l) => l.name === name).map((l) => ({ text: l.text, start: l.f / 24, duration: l.dur })),
      );
      return { face };
    });
  const samples = [sampler(), sampler()],
    caleb = createWorldPose();
  const paint = new Map<T.MeshStandardMaterial, T.Color>();
  let tracks: ReturnType<typeof castPaths>;
  function update(t: number, cast: FilmSetActors) {
    const horses = ['midnight', 'sunny'].map((n) => cast.horses.get(n)?.model);
    if (!horses[0] || !horses[1]) return;
    if (!tracks) {
      horses[0].group.traverse((o) => {
        if (o instanceof T.Mesh && o.material?.map && o.material.color && !paint.has(o.material)) {
          paint.set(o.material, o.material.color.clone());
          o.material.color.setHex(0x423e49);
        }
      });
      tracks = castPaths(horses[0], horses[1]);
    }
    const f = T.MathUtils.clamp(24 * t, 0, frames),
      i = Math.floor(f),
      j = i === gate - 1 ? i : Math.min(i + 1, frames);
    const h = tracks.map(({ hooves }, k) => samples[k].horse(hooves[i], hooves[j], f - i));
    const poses = tracks.map(({ poses }, k) => samples[k].rider(poses[i], poses[j], f - i));
    const ruth = kitchen(f);
    poses.push(ruth);
    poses[0] = copyWorldPose(caleb, poses[0]);
    support(caleb, ruth, f);
    cupAt(cup, f, ruth.hand[1]);
    horses.forEach((horse, k) => horse!.applyLocomotionWorldIK(h[k]));
    names.forEach((name, k) => {
      const actor = cast.actors.get(name);
      if (!actor) return;
      const { face } = faces[k];
      face.setExpression(
        k === 2
          ? f < 344
            ? 'attentive'
            : f < 417
              ? 'tense'
              : 'sad'
          : k === 1
            ? f < 418
              ? 'attentive'
              : 'fear'
            : f < 355
              ? 'focus'
              : 'tense',
      );
      face.sampleAt(t);
      actor.view.applyWorldPose(poses[k], faces[k]);
      actor.wardrobe?.updateWorld(poses[k]);
    });
    return { poses, h, cup: cup.position };
  }
  return {
    update,
    hide() {
      for (const [m, c] of paint) m.color.copy(c);
      world.scene.remove(set);
      map.dispose();
      set.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
    },
  };
}
registerFilmSet(homeId, { build: stageHome });
