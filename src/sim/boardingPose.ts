import { Quaternion, Vector3 } from 'three';
import { DIM, IDLE_HIP_H } from './dims';
import { lerp, smoothstep, solveTwoBone, wrapAngle } from './mathx';
import { DECK, LOW_GRAB } from './train';
import type { Traversal } from './traversal';
import { rebuildDerivedJoints, type WorldPose } from './worldPose';

const up = new Vector3(0, 1, 0), right = new Vector3(1, 0, 0), forward = new Vector3(0, 0, 1);
const rot = new Quaternion(), pole = new Vector3(), dir = new Vector3();

// Koordinat relatif ke pegangan atau pelana. +s ke kiri karakter, +d ke depan.
// Semua ujung anggota tubuh ditargetkan dalam meter, baru siku/lutut diselesaikan.
export class ContactPose {
  readonly dx: number;
  readonly dz: number;
  constructor(readonly pose: WorldPose, readonly x: number, readonly z: number, readonly yaw: number) {
    this.dx = Math.sin(yaw);
    this.dz = Math.cos(yaw);
  }
  point(v: Vector3, s: number, y: number, d: number) {
    return v.set(this.x + this.dz * s + this.dx * d, y, this.z - this.dx * s + this.dz * d);
  }
  root(s: number, y: number, d: number, bend: number, roll = 0, twist = 0) {
    const p = this.pose;
    this.point(p.pelvis, s, y, d);
    p.torsoQ.setFromAxisAngle(up, this.yaw + twist)
      .multiply(rot.setFromAxisAngle(forward, roll)).multiply(rot.setFromAxisAngle(right, bend));
    p.headQ.setFromAxisAngle(up, this.yaw + 0.58 * twist).multiply(rot.setFromAxisAngle(right, bend * 0.36));
    rebuildDerivedJoints(p);
  }
  arm(i: number, s: number, y: number, d: number) {
    const p = this.pose, hand = this.point(p.hand[i], s, y, d);
    const side = i ? -0.71 : 0.71;
    pole.set(side * this.dz - this.dx, -0.65, -side * this.dx - this.dz);
    solveTwoBone(p.shoulder[i], hand, DIM.upperArm, DIM.foreArm, pole, p.elbow[i], hand);
  }
  leg(i: number, s: number, surface: number, d: number, flare = 0, toeDown = 0) {
    const p = this.pose, foot = this.point(p.ankle[i], s, surface + DIM.ankleH, d);
    const side = (i ? -1 : 1) * (0.08 + flare);
    pole.set(this.dx + this.dz * side, 0.06, this.dz - this.dx * side);
    solveTwoBone(p.hip[i], foot, DIM.thigh, DIM.shin, pole, p.knee[i], foot);
    p.toe[i].copy(foot).addScaledVector(dir.set(this.dx, -toeDown, this.dz).normalize(), DIM.footLen);
  }
}

export function boardingPose(p: Traversal, t: number, out: WorldPose) {
  const { startY, top, heading, land } = p, { start, yaw, slow, low, run } = p.board!;
  const rail = p.kind === 'rail', balcony = p.kind === 'balcony', gate = p.kind === 'mantle';
  const ease = (a: number, b: number) => smoothstep(a, b, t);
  const pulse = (a: number, b: number) => Math.sin(Math.PI * ease(a, b));
  const b = new ContactPose(out, p.x, p.z, heading);
  const sx = start.x - p.x, sz = start.z - p.z;
  const fromD = sx * b.dx + sz * b.dz, fromS = sx * b.dz - sz * b.dx;
  const outer = !balcony && !gate;
  const anticipation = slow ? pulse(0.094, 0.189) : pulse(0, 0.158);
  const releaseGround = slow ? 0.148 : 0.087;
  const stride = ease(0, slow ? 0.126 : 0.221);
  const takeoff = ease(releaseGround, slow ? 0.26 : 0.223);
  const spring = slow ? 0.025 : 0.24 - 0.065 * smoothstep(1, 5, run);
  const reach = slow ? ease(0.021, 0.116) : ease(0.095, 0.218);
  const settle = pulse(0.884, 1);
  // Saat berhenti, tangan lebih dulu memegang palang bawah yang terjangkau.
  const hang = Math.max(startY + 0.91, top - 0.706);
  const braced = startY + 0.922;
  const base = slow ? lerp(startY + IDLE_HIP_H, braced, stride) : startY + IDLE_HIP_H;
  let y = lerp(base - spring * anticipation, hang + 0.047, takeoff)
    - 0.047 * ease(0.232, 0.281);
  // Beri jarak selebar kepala dan tangga luar hingga bahu melewati lantai.
  const outside = outer ? -0.59 : -0.403;
  let d = lerp(fromD, lerp(outside, -0.326, takeoff * takeoff), stride);
  let s = fromS * (1 - stride);
  let bend = (slow ? 0.309 : 0.73) * anticipation + 0.21 * takeoff, roll = 0;
  let twist = wrapAngle(yaw - heading) * (1 - ease(0, 0.19));
  const pull = ease(0.284, 0.427);
  const rightSwing = pulse(0.352, 0.626);
  const press = ease(0.492, 0.606);
  const leftDrive = ease(0.628, 0.763);
  const leap = ease(0.793, 0.934);
  const stepIn = ease(0.518, 0.877);
  const landY = DECK + IDLE_HIP_H;
  if (rail) {
    // Lengan mengangkat dada sebelum pijakan pertama. Ujung kaki kanan
    // bertumpu di bibir dek selama lutut melurus dan pinggul naik.
    y += (top - 0.206 - hang) * pull;
    d += 0.014 * pull;
    s -= 0.135 * rightSwing;
    roll = 0.265 * rightSwing - 0.149 * pulse(0.598, 0.795);
    twist += 0.24 * rightSwing;
    y += 0.335 * press;
    d += 0.195 * press;
    const hipOverLeft = pulse(0.575, 0.814);
    s += 0.104 * hipOverLeft;
    y += 0.573 * leftDrive;
    d += 0.105 * leftDrive;
    const coil = pulse(0.737, 0.821);
    y = lerp(y - 0.105 * coil, landY, leap) + 0.288 * pulse(0.791, 0.936) - 0.204 * settle;
    d = lerp(d, land, leap);
    bend += 0.55 * pull + 0.322 * press + 0.38 * coil;
    bend = bend * (1 - ease(0.618, 0.857)) + 0.48 * settle;
  } else if (balcony || gate) {
    // Tangga samping dan bukaan buritan. Tumpu satu kaki sebelum melangkah masuk.
    y = lerp(y, DECK + 0.235, ease(0.268, 0.48));
    y = lerp(y, landY, ease(0.494, 0.83)) - 0.089 * pulse(0.79, 1);
    d = lerp(d, land, ease(0.389, 0.931));
    bend = (bend + 0.52 * pulse(0.232, 0.788)) * (1 - ease(0.72, 1));
    roll = 0.128 * pulse(0.301, 0.654);
  } else {
    // Tarik langsung pada pegangan kiri/belakang lalu lewati palang
    // dengan satu lutut lebih dulu, kaki kedua mengikuti setelah pinggul lewat.
    y += (top - 0.193 - hang) * pull;
    y = lerp(y, top + 0.563, ease(0.428, 0.622));
    y = lerp(y, landY, ease(0.672, 0.925)) - 0.171 * settle;
    d = lerp(d + 0.012 * pull, land, stepIn);
    s -= 0.081 * rightSwing;
    twist += 0.42 * pulse(0.414, 0.798);
    roll = 0.245 * pulse(0.327, 0.771);
    bend = (bend + 0.592 * pull + 0.38 * pulse(0.4, 0.747)) * (1 - ease(0.61, 0.919)) + 0.4 * settle;
  }
  b.root(s, y, d, bend, roll, twist);
  out.groundY = lerp(startY, DECK, ease(0.424, 0.905));

  for (let i = 0; i < 2; i++) {
    const sign = i ? -1 : 1, delay = i ? 0 : 0.091;
    const release = rail ? ease(0.591 + delay * 0.51, 0.717 + delay * 0.42)
      : ease(0.468 + delay, 0.655 + delay);
    const hold = reach * (1 - release);
    const swing = slow ? 0 : pulse(0, 0.167);
    const balance = rail ? pulse(0.678, 0.956) : pulse(0.564, 0.906);
    // Genggam dari bawah dahulu. Ketika kaki mendorong, satu tangan
    // tetap menahan palang bawah sampai tangan lainnya dekat pegangan atas.
    const change = slow ? ease(0.157 + delay * 0.595, 0.238 + delay * 0.49) : 1;
    const gripHeight = lerp(low - 0.023, top, change);
    const gripD = outer ? -LOW_GRAB.outset * (1 - change) : 0;
    const handY = y - 0.201 + 0.283 * swing + 0.357 * balance;
    const handD = d + 0.078 - swing * 0.55 + 0.172 * pulse(0.088, 0.213)
      - 0.436 * pulse(0.67, 0.823) + 0.315 * pulse(0.813, 0.99);
    b.arm(i, lerp(s + sign * (0.197 + 0.273 * balance), sign * (balcony ? 0.439 : 0.241), hold),
      lerp(handY, gripHeight + 0.035, hold), lerp(handD, gripD, hold));

    const step = ease(0.007 + delay * 0.43, slow ? 0.124 : 0.151);
    const plantD = lerp(fromD, Math.min(-0.39, fromD + 0.58), step);
    let fd = lerp(plantD, -0.415, takeoff), fy = startY;
    let fs = fromS * (1 - stride) + sign * 0.098, flare = 0;
    if (slow) fd = lerp(fd, lerp(outside, -0.415, takeoff), stride);
    const flight = pulse(releaseGround, 0.417);
    fy += 0.13 * pulse(0.008 + delay * 0.5, 0.1 + delay * 0.206) * smoothstep(0.62, 1.68, -fromD);
    fd -= (0.226 + delay) * flight;
    if (rail) {
      if (i === 1) {
        // Sisi kanan: ujung sepatu (panjang 16 cm) bertumpu di bibir dek.
        const hook = ease(0.352, 0.489);
        fy = lerp(fy, DECK, hook) + 0.051 * pulse(0.423, 0.489);
        fd = lerp(fd, -0.254, hook);
        const follow = ease(0.632, 0.76);
        fy = lerp(fy, top, follow) + 0.096 * pulse(0.646, 0.76);
        fd = lerp(fd, -0.072, follow);
        flare = 1.84 * pulse(0.331, 0.597);
        fs -= 0.326 * pulse(0.337, 0.603);
      } else {
        fy = lerp(fy, top, ease(0.48, 0.621)) + 0.131 * pulse(0.536, 0.622);
        fd = lerp(fd, -0.078, ease(0.536, 0.621));
        flare = 1.73 * pulse(0.402, 0.701);
        fs += 0.253 * pulse(0.415, 0.633);
      }
      fd = lerp(fd, land, ease(0.804, 0.933));
      fy = lerp(fy, DECK, ease(0.836, 0.934)) + 0.181 * pulse(0.796, 0.916);
    } else if (balcony || gate) {
      const stair = balcony ? (i ? 0.711 : 1.292) : DECK;
      fy = lerp(fy, stair, ease(0.166 + delay, 0.292 + delay));
      fy = lerp(fy, DECK, ease(0.36 + delay, 0.54 + delay));
      fd = lerp(fd, -0.09, ease(0.15, 0.28));
      fd = lerp(fd, land, ease(0.422 + delay, 0.785 + delay));
      fy += 0.129 * pulse(0.432 + delay, 0.764 + delay);
    } else {
      const cross = ease(0.49 + delay, 0.718 + delay);
      fy = lerp(fy, top + 0.149, ease(0.326 + delay, 0.55 + delay));
      fy = lerp(fy, DECK, ease(0.65 + delay, 0.82 + delay));
      fd = lerp(fd, land, cross);
      flare = 1.71 * pulse(0.295 + delay, 0.724 + delay);
      fs += sign * 0.258 * pulse(0.3 + delay, 0.7 + delay);
    }
    b.leg(i, fs, fy, fd, flare, 0.79 * flight);
  }
  rebuildDerivedJoints(out);
}

const knee = new Vector3(), probe = new Vector3();

export function roofPose(p: Traversal, t: number, out: WorldPose) {
  const { edge, top, land, startY } = p;
  const b = new ContactPose(out, p.x, p.z, p.heading);
  const ease = (a: number, c: number) => smoothstep(a, c, t);
  const pulse = (a: number, c: number) => Math.sin(Math.PI * ease(a, c));
  // Dek ke pegangan atap terlalu tinggi untuk satu lompatan. Gunakan anak
  // tangga pada ruas pagar terdekat dan ayun kedua tangan saat menekuk lutut.
  const center = p.center ?? 0;
  const rung = center + (center < 0 ? 0.91 : -0.77);
  const step = ease(0, 0.159);
  const wind = pulse(0.046, 0.216);
  const jump = ease(0.154, 0.273);
  const hang = top - 0.737;
  const pull = ease(0.302, 0.453);
  const push = ease(0.451, 0.558);
  const plant = ease(0.471, 0.562);
  const crawl = ease(0.652, 0.855);
  const stand = ease(0.863, 1);
  const s = lerp(rung * step, center, crawl) - 0.064 * pulse(0.426, 0.686);
  let d = lerp(0, edge - 0.174, step);
  d -= 0.105 * jump;
  d += 0.119 * push;
  d = lerp(d, land, crawl);
  const surface = (side: number, depth: number) => {
    b.point(probe, side, top, depth);
    const h = p.frame?.roof?.(probe.x, probe.z);
    return h != null && Number.isFinite(h) ? h : top;
  };
  const kneeSide = rung - 0.172, kneeD = edge + 0.18;
  const kneeY = surface(kneeSide, kneeD) + DIM.limbR;
  let y = lerp(startY + IDLE_HIP_H, 1.967 + 0.89, step) - 0.22 * wind;
  y = lerp(y, hang, jump) - 0.037 * pulse(0.264, 0.322);
  y = lerp(y, top - 0.132, pull);
  y = lerp(y, kneeY + 0.294, push);
  y = lerp(y, top + 0.354, crawl);
  y = lerp(y, top + IDLE_HIP_H, stand);
  const bend = (0.63 * wind + 0.154 * jump + 0.428 * pull + 0.736 * push
    + 0.142 * pulse(0.563, 0.792)) * (1 - stand);
  b.root(s, y, d, bend, 0.124 * pulse(0.407, 0.684), -0.165 * pulse(0.564, 0.748));
  out.groundY = lerp(startY, top, crawl);
  for (let i = 0; i < 2; i++) {
    const sign = i ? -1 : 1;
    // Setelah lutut kanan menahan beban, tangan kanan maju lalu mengunci.
    // Baru tangan kiri boleh meninggalkan bibir atap dan menarik dada maju.
    const offset = i ? 0 : 0.102;
    const reach = ease(0.14, 0.266);
    const advance = ease(0.568 + offset, 0.669 + offset);
    const extend = ease(0.745 + offset * 0.55, 0.851);
    const contact = reach * (1 - ease(0.842 + offset * 0.22, 0.986));
    const hs = lerp(lerp(rung, center, 0.37 * advance), center, extend) + sign * 0.216;
    const hd = lerp(edge + 0.054 + (i ? 0.55 : 0.886) * advance, edge + 1.194, extend);
    const palm = surface(hs, hd) + 0.041 + 0.097 * pulse(0.566 + offset, 0.673 + offset);
    b.arm(i, lerp(s + sign * 0.201, hs, contact), lerp(y - 0.19 + 0.282 * wind, palm, contact),
      lerp(d + 0.049 - 0.49 * wind + 0.241 * pulse(0.143, 0.289), hd, contact));

    const climb = ease(i ? 0 : 0.082, i ? 0.13 : 0.212);
    const kneeUp = i ? plant : ease(0.575, 0.766);
    const fold = ease(i ? 0.656 : 0.714, i ? 0.818 : 0.858);
    const fs = lerp(rung * climb, center, fold) + sign * 0.098;
    let fd = lerp(0, edge + (i ? 0.074 : -0.302), climb) - 0.39 * jump;
    let fy = startY + (i ? 0.407 : 0.03) * climb + 0.111 * pulse(0.01, 0.13);
    fy = lerp(fy, top - 0.192, kneeUp);
    fy = lerp(fy, top, fold) + 0.232 * pulse(0.563 + offset, 0.829 + offset * 0.34);
    fd = lerp(fd, land, fold);
    b.leg(i, fs, fy, fd, 0.664 * pulse(0.384, 0.784), 0.85 * pulse(0.196, 0.523));
    if (i === 1) {
      // Pin lutut pada satu titik selama memindah kedua tangan. Hitung
      // pergelangan dari lutut agar panjang paha dan betis tidak berubah.
      const lock = plant * (1 - ease(0.665, 0.779));
      b.point(knee, kneeSide, kneeY, kneeD);
      knee.sub(out.hip[i]).setLength(DIM.thigh).add(out.hip[i]);
      dir.set(-b.dx, 0.044, -b.dz).setLength(DIM.shin).add(knee);
      const foot = out.ankle[i];
      foot.lerp(dir, lock);
      pole.subVectors(out.knee[i], out.hip[i]).lerp(dir.subVectors(knee, out.hip[i]), lock);
      solveTwoBone(out.hip[i], foot, DIM.thigh, DIM.shin, pole, out.knee[i], foot);
      out.toe[i].copy(foot).addScaledVector(dir.set(b.dx, -0.91 * lock, b.dz).normalize(), DIM.footLen);
    }
  }
  rebuildDerivedJoints(out);
}
