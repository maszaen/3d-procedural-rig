/**
 * np01/lab/scientist.ts — Ilmuwan (karakter cast `nw_sales`) duduk di kursi lab, mengamati lewat mikroskop.
 * Tangan memegang knop fokus kasar di kedua sisi (IK, bola tangan menempel knop), memutar fokus pelan.
 * Akhir scene: bersandar, menoleh ke tabung otak (bookend). Deterministik terhadap waktu film.
 */
import * as THREE from 'three';
import { StickmanView } from '../../view';
import { FaceRig } from '../../face';
import type { Rig } from '../../rig';
import { createWorldPose, rebuildDerivedJoints } from '../../worldPose';
import { buildPose } from '../../vehicles/riderAnim';
import { CAST } from '../../../studio/cast';
import { Wardrobe } from '../../../studio/models';

export const SCIENTIST_LOOK = 'nw_sales';
const HAND_R = 0.03;
const sm = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

export interface ScientistBuild {
  view: StickmanView;
  head: THREE.Object3D;
  update: (t: number) => void;
}

/**
 * @param seatFrame Object3D di posisi kursi (dalam grup lab), lokal +z = arah menghadap mikroskop.
 * @param scope grup mikroskop utama (untuk titik knop & okuler).
 * @param lookBack waktu (s) mulai bersandar & menoleh ke tabung; `tankWorld` = titik tabung (dunia).
 */
export function buildScientist(seatFrame: THREE.Object3D, scope: THREE.Object3D, lookBack: [number, number], tankWorld: THREE.Vector3): ScientistBuild {
  const look = CAST.find((c) => c.id === SCIENTIST_LOOK) ?? CAST[0];
  const view = new StickmanView();
  const wardrobe = new Wardrobe(look, view);
  const wp = createWorldPose();
  const rig = {
    face: new FaceRig(),
    pose: {
      pelvis: new THREE.Vector3(),
      neckBase: new THREE.Vector3(),
      torsoQ: new THREE.Quaternion(),
      soleAnkle: [new THREE.Vector3(), new THREE.Vector3()],
      soleToe: [new THREE.Vector3(), new THREE.Vector3()],
    },
  } as unknown as Rig;
  view.group.name = 'NP01_Scientist';
  const S = look.scale;
  const knobL = new THREE.Vector3(), knobR = new THREE.Vector3(), lapL = new THREE.Vector3(), lapR = new THREE.Vector3();
  const inv = new THREE.Matrix4();

  const update = (t: number) => {
    seatFrame.updateWorldMatrix(true, false);
    scope.updateWorldMatrix(true, false);
    inv.copy(seatFrame.matrixWorld).invert();
    // knop fokus kasar (lokal mikroskop ±0.052, 0.12, −0.04) → tangan di sisi luar knop
    knobL.set(0.075, 0.12, -0.04).applyMatrix4(scope.matrixWorld).applyMatrix4(inv);
    knobR.set(-0.075, 0.12, -0.04).applyMatrix4(scope.matrixWorld).applyMatrix4(inv);
    // memutar fokus: tangan bergeser kecil melingkar di permukaan knop
    const turn = Math.sin(t * 0.9) * 0.012;
    knobL.y += turn; knobR.y -= turn;
    knobL.x += HAND_R * 0.6; knobR.x -= HAND_R * 0.6;
    // bersandar & menoleh ke tabung di akhir
    const back = sm(lookBack[0], lookBack[1], t);
    lapL.set(0.13, 0.86, 0.22);
    lapR.set(-0.13, 0.86, 0.22);
    const hL = knobL.clone().lerp(lapL, back), hR = knobR.clone().lerp(lapR, back);
    const tankLocal = tankWorld.clone().applyMatrix4(inv);
    const yawToTank = Math.atan2(tankLocal.x, tankLocal.z);
    const breathe = Math.sin(t * 1.25) * 0.006;
    const sample = {
      pelvis: [0, 0.762, 0] as [number, number, number],
      yaw: yawToTank * 0.45 * back,
      pitch: 0.6 * (1 - back) + 0.08 * back + breathe,
      head: 0.34 * (1 - back) - 0.05 * back + 0.01 * Math.sin(t * 0.7),
      hands: [hL.toArray(), hR.toArray()] as [[number, number, number], [number, number, number]],
      handW: [1, 1] as [number, number],
      feet: [[0.1, 0.3, 0.17], [-0.1, 0.3, 0.17]] as [[number, number, number], [number, number, number]],
      door: 0,
      sit: 1,
    };
    // kompensasi skala Wardrobe di sekitar pelvis
    const pel = new THREE.Vector3(...sample.pelvis);
    const un = (a: [number, number, number]) => pel.clone().add(new THREE.Vector3(...a).sub(pel).divideScalar(S)).toArray() as [number, number, number];
    sample.hands = [un(sample.hands[0]), un(sample.hands[1])];
    sample.feet = [un(sample.feet[0]), un(sample.feet[1])];
    buildPose(seatFrame, sample as unknown as Parameters<typeof buildPose>[1], wp);
    // kepala menoleh ke tabung saat bersandar
    if (back > 0) {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawToTank * 0.5 * back);
      wp.headQ.premultiply(q);
      rebuildDerivedJoints(wp);
    }
    view.applyWorldPose(wp, rig);
    (rig.pose.pelvis as THREE.Vector3).copy(wp.pelvis);
    (rig.pose.neckBase as THREE.Vector3).copy(wp.neckBase);
    (rig.pose.torsoQ as THREE.Quaternion).copy(wp.torsoQ);
    for (let i = 0; i < 2; i++) {
      rig.pose.soleAnkle[i].copy(wp.soleAnkle[i]);
      rig.pose.soleToe[i].copy(wp.soleToe[i]);
    }
    wardrobe.update(rig);
  };
  return { view, head: view.headGroup, update };
}
