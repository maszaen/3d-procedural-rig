/**
 * cameraRig.ts — Kamera orbit ala Blender (ramah mouse & trackpad laptop) + lensa sinematik.
 *
 * Kontrol:   MMB / RMB / Alt+LMB drag = orbit • +Shift = pan • scroll = dolly (maju/mundur ke titik fokus)
 * Follow  :  titik fokus mengikuti karakter dengan penghalusan eksponensial (frame-rate independent).
 *
 * Model lensa: sensor tinggi 24 mm (full-frame 36×24). FOV vertikal ↔ focal length:
 *      FOV = 2·atan( sensor / (2·f) )        f = (sensor/2) / tan(FOV/2)
 * sehingga kedua slider terhubung (ubah satu → yang lain mengikuti).
 */
import * as THREE from 'three';

const WORLD_UP = new THREE.Vector3(0, 1, 0);
import { clamp, wrapAngle } from './mathx';

export const SENSOR_H = 24;
export const fovFromFocal = (f: number) => (2 * Math.atan(SENSOR_H / (2 * f)) * 180) / Math.PI;
export const focalFromFov = (fov: number) => SENSOR_H / 2 / Math.tan((fov * Math.PI) / 360);

export type Projection = 'perspective' | 'orthographic';

export class CameraRig {
  persp = new THREE.PerspectiveCamera(37.8, 16 / 9, 0.1, 300);
  ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
  camera: THREE.Camera = this.persp;
  projection: Projection = 'perspective';

  fov = fovFromFocal(35);
  near = 0.1;
  far = 300;
  aspect = 16 / 9;
  rollDeg = 0;
  shake = 0;
  smoothing = 0.25;
  follow = true;

  /* keadaan yang DIINGINKAN (diubah input) */
  target = new THREE.Vector3(0, 0.9, 0);
  /** Bila diisi (Mode Studio Free View), kamera beroperasi persis Blender Turntable: Orbit/Pan/Zoom di sekitar pivot + WASD geser pivot! */
  freeOrbitPivot: THREE.Vector3 | null = null;
  yaw = 0;
  pitch = 0.92; // ≈ 53° dari horizon: sudut top-down ala Dota 2 / Mobile Legends
  dist = 11.5;
  panOffset = new THREE.Vector3();

  /* keadaan yang DIHALUSKAN (dipakai render) */
  sTarget = new THREE.Vector3(0, 0.9, 0);
  sYaw = 0;
  sPitch = 0.92;
  sDist = 11.5;

  /**
   * Oklusi dinding: (asal, arah satuan, jarak maks) → jarak bebas pertama. Bila diisi, kamera perspektif
   * maju ke depan dinding yang menghalangi karakter (seketika), lalu mundur lagi perlahan setelah bebas.
   */
  occluder: ((o: THREE.Vector3, dir: THREE.Vector3, maxT: number) => number) | null = null;
  /** batas atas sudut pitch sementara (di dalam ruangan kamera turun ke belakang bahu, bukan dari atas) */
  pitchLimit = Infinity;
  private occDist = Infinity;
  /** disimpan agar API kompatibel dengan kode pemanggil lama (tidak lagi memutar yaw kamera otomatis) */
  allowLift = false;

  /* ── spectator (follow = false): kamera terbang bebas ala Minecraft ── */
  /** input gerak ternormalisasi: f = maju/mundur (searah pandang), r = kanan/kiri, u = naik/turun (vertikal dunia) */
  flyInput = { f: 0, r: 0, u: 0 };
  flyFast = false;
  /** kecepatan terbang dasar (m/s); scroll mengubahnya, Shift ×3 */
  flySpeed = 8;
  flyPos = new THREE.Vector3(0, 8, 12);
  private flyVel = new THREE.Vector3();
  private tA = new THREE.Vector3();
  private tB = new THREE.Vector3();
  private tC = new THREE.Vector3();
  private tD = new THREE.Vector3();
  private tPos = new THREE.Vector3();

  private fwd = new THREE.Vector3();
  private right = new THREE.Vector3();
  private up = new THREE.Vector3();
  private off = new THREE.Vector3();

  /** konstanta waktu (detik) dari slider smoothing 0..1 : τ = 1.2·s² */
  private tau() {
    return this.smoothing * this.smoothing * 1.2;
  }
  private alpha(dt: number, scale = 1) {
    const tau = this.tau() * scale;
    return tau < 1e-4 ? 1 : 1 - Math.exp(-dt / tau);
  }

  /** Drag mouse: follow = orbit di sekitar karakter; spectator = menoleh di tempat (mouse-look). */
  orbit(dx: number, dy: number) {
    this.yaw -= dx * 0.0055;
    this.pitch = clamp(this.pitch + dy * 0.0055, -1.5, 1.5);
  }

  /** Atur sudut orbit lewat jalur putar terpendek (dipakai oleh tombol Preset Kamera) */
  setAngles(yawRad: number, pitchRad: number, dist?: number, instant = false) {
    this.yaw = this.sYaw + wrapAngle(yawRad - this.sYaw);
    this.pitch = clamp(pitchRad, -1.45, 1.5);
    if (dist !== undefined) this.dist = clamp(dist, 0.6, 150);
    this.panOffset.set(0, 0, 0);
    if (instant) {
      this.sYaw = this.yaw;
      this.sPitch = this.pitch;
      if (dist !== undefined) this.sDist = this.dist;
    }
  }

  /** Pan di bidang layar: geser titik fokus sepanjang sumbu kanan & atas kamera, sebanding dengan lebar pandang. */
  pan(dx: number, dy: number, viewportH: number) {
    this.basis();
    if (this.freeOrbitPivot) {
      const worldPerPx = (2 * this.sDist * Math.tan((this.fov * Math.PI) / 360)) / Math.max(viewportH, 1);
      this.freeOrbitPivot
        .addScaledVector(this.right, -dx * worldPerPx)
        .addScaledVector(this.up, dy * worldPerPx);
      return;
    }
    if (!this.follow) {
      // spectator: geser kamera di bidang layar (2 cm per piksel)
      this.flyPos.addScaledVector(this.right, -dx * 0.02).addScaledVector(this.up, dy * 0.02);
      return;
    }
    const worldPerPx = (2 * this.sDist * Math.tan((this.fov * Math.PI) / 360)) / Math.max(viewportH, 1);
    const move = new THREE.Vector3()
      .addScaledVector(this.right, -dx * worldPerPx)
      .addScaledVector(this.up, dy * worldPerPx);
    if (this.follow) this.panOffset.add(move);
    else this.target.add(move);
  }

  /** Scroll = dolly multiplikatif (rasa sama di jarak dekat maupun jauh) */
  zoom(deltaY: number) {
    if (this.freeOrbitPivot) {
      this.dist = clamp(this.dist * Math.exp(deltaY * 0.0012), 0.5, 220);
      return;
    }
    // spectator: scroll = kecepatan terbang (seperti Minecraft)
    if (!this.follow) this.flySpeed = clamp(this.flySpeed * Math.exp(-deltaY * 0.0015), 1, 60);
    else this.dist = clamp(this.dist * Math.exp(deltaY * 0.0012), 0.6, 150);
  }

  setFollow(on: boolean) {
    if (on === this.follow) return;
    this.follow = on;
    this.flyVel.set(0, 0, 0);
    this.flyInput = { f: 0, r: 0, u: 0 };
    if (on) this.panOffset.set(0, 0, 0);
    else this.target.copy(this.sTarget);
  }

  placeSpectator(eye:[number,number,number], target:[number,number,number]) {
    this.flyPos.fromArray(eye);
    this.sTarget.fromArray(target);
    const offset = this.tD.copy(this.flyPos).sub(this.sTarget);
    const distance = Math.max(0.001,offset.length());
    this.setAngles(Math.atan2(offset.x, offset.z), Math.asin(offset.y / distance), distance, true);
    this.flyInput = { f: 0, r: 0, u: 0 };
    this.flyVel.set(0, 0, 0);
  }

  private basis() {
    this.off.set(
      Math.sin(this.sYaw) * Math.cos(this.sPitch),
      Math.sin(this.sPitch),
      Math.cos(this.sYaw) * Math.cos(this.sPitch)
    );
    this.fwd.copy(this.off).negate();
    this.right.set(Math.cos(this.sYaw), 0, -Math.sin(this.sYaw));
    this.up.crossVectors(this.right, this.fwd).normalize();
    if (this.up.y < 0) this.up.negate();
  }

  /** arah maju kamera di bidang tanah (untuk WASD relatif-kamera) — murni dari sYaw tanpa auto-rotate */
  groundForward(out: THREE.Vector2) {
    return out.set(-Math.sin(this.sYaw), -Math.cos(this.sYaw));
  }
  groundRight(out: THREE.Vector2) {
    return out.set(Math.cos(this.sYaw), -Math.sin(this.sYaw));
  }

  /** Getaran kamera deterministik: jumlah tiga sinus berfrekuensi tak-sepadan dari waktu simulasi. */
  private n(t: number, a: number, b: number, c: number, ph: number) {
    return 0.5 * Math.sin(t * a + ph) + 0.3 * Math.sin(t * b + ph * 2.3) + 0.2 * Math.sin(t * c + ph * 3.7);
  }

  /**
   * Uji oklusi kerucut (frustum cone) dari titik tepat di karakter (`origin`, radius 0.00m di karakter!)
   * melebar ke bukaan lensa `±0.16m` HANYA di ujung posisi kamera (`maxT`).
   *  - Karena di sisi karakter tidak ada offset samping/depan sama sekali, saat karakter mendekati atau menempel
   *    ke tembok di depan/sampingnya, sinar TIDAK PERNAH menyerempet tembok tersebut!
   *  - Kamera hanya ditarik maju bila tembok benar-benar berada DI ANTARA karakter dan lensa kamera, DAN baik garis
   *    pandang badan maupun kepala sama-sama tertutup tembok (atau lensa kamera itu sendiri menabrak tembok).
   */
  private probe(origin: THREE.Vector3, dir: THREE.Vector3, maxT: number) {
    if (!this.occluder) return maxT;
    const right = this.tA.set(dir.z, 0, -dir.x);
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
    right.normalize();
    const up = this.tB.crossVectors(right, dir).normalize();

    // 1) Uji garis pandang dari dada (`origin`) DAN kepala (`origin + 0.52m Y`):
    //    Bila kamera berada tinggi (mis. sudut top-down 53°) dan masih melihat kepala karakter dengan bebas di atas tembok,
    //    serta posisi kamera sendiri di langit tidak menabrak tembok, JANGAN tarik kamera turun ke tembok!
    const dChest = this.occluder(origin, dir, maxT);
    const headOrigin = this.tC.copy(origin).setY(origin.y + 0.52);
    const camGoal = this.tD.copy(origin).addScaledVector(dir, maxT);
    const headToCam = camGoal.sub(headOrigin);
    const headMaxT = headToCam.length();
    let dHead = maxT;
    if (headMaxT > 1e-4) {
      headToCam.multiplyScalar(1 / headMaxT);
      const rawHead = this.occluder(headOrigin, headToCam, headMaxT);
      dHead = rawHead >= headMaxT - 1e-3 ? maxT : (rawHead / headMaxT) * maxT;
    }

    // Hanya anggap karakter terhalang tembok bila KEDUA garis pandang (dada & kepala) terputus tembok!
    let best = Math.max(dChest, dHead);

    // 2) Perlindungan badan lensa kamera sendiri: cek kerucut tipis (radius 0.16m di ujung kamera) agar near-plane
    //    kamera tidak memotong masuk ke permukaan tembok yang berada tepat di belakang kamera.
    const camR = 0.16;
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const corner = this.tD
        .copy(origin)
        .addScaledVector(dir, best)
        .addScaledVector(right, a * camR)
        .addScaledVector(up, b * camR)
        .sub(origin);
      const cLen = corner.length();
      if (cLen < 1e-4) continue;
      corner.multiplyScalar(1 / cLen);
      const hitD = this.occluder(origin, corner, cLen);
      // Kerucut tepi lensa hanya memendekkan jarak bila menabrak di dekat posisi kamera itu sendiri (`hitD > cLen - 0.85`),
      // BUKAN menyerempet sudut tembok di dekat bahu karakter!
      if (hitD < cLen - 1e-3 && hitD > cLen - 0.85) {
        best = Math.min(best, (hitD / cLen) * best);
      }
    }
    return best;
  }

  update(dt: number, simTime: number, followPoint: THREE.Vector3) {
    const kO = this.alpha(dt, 0.6);
    this.sYaw += (this.yaw - this.sYaw) * kO;
    const cam = this.camera === this.persp ? this.persp : this.ortho;
    const pos = this.tPos;

    if (this.freeOrbitPivot) {
      /* ── BLENDER STUDIO FREE VIEW: Turntable Orbit + Pan + Wheel Dolly + WASD Pivot Glide ── */
      this.sPitch += (clamp(this.pitch, -1.45, 1.48) - this.sPitch) * kO;
      this.sDist += (this.dist - this.sDist) * kO;
      this.basis();
      if (this.flyInput.f !== 0 || this.flyInput.r !== 0 || this.flyInput.u !== 0) {
        const sp = Math.max(5, this.sDist * 0.85) * (this.flyFast ? 2.5 : 1);
        const flatFwd = this.tB.set(-Math.sin(this.sYaw), 0, -Math.cos(this.sYaw));
        this.freeOrbitPivot
          .addScaledVector(flatFwd, this.flyInput.f * sp * dt)
          .addScaledVector(this.right, this.flyInput.r * sp * dt)
          .addScaledVector(WORLD_UP, this.flyInput.u * sp * dt);
      }
      this.sTarget.lerp(this.freeOrbitPivot, Math.min(1, dt * 18));
      pos.copy(this.sTarget).addScaledVector(this.off, this.sDist);
      this.occDist = Infinity;
    } else if (!this.follow) {
      /* ── SPECTATOR (gaya Minecraft): kamera terbang bebas, rotasi di tempat, tembus dinding ── */
      this.sPitch += (this.pitch - this.sPitch) * kO;
      this.sDist += (this.dist - this.sDist) * kO;
      this.basis();
      const sp = this.flySpeed * (this.flyFast ? 3 : 1);
      const want = this.tA
        .copy(this.fwd)
        .multiplyScalar(this.flyInput.f)
        .addScaledVector(this.right, this.flyInput.r)
        .addScaledVector(WORLD_UP, this.flyInput.u);
      if (want.lengthSq() > 1) want.normalize();
      want.multiplyScalar(sp);
      // percepatan & pengereman halus (ikut slider Smoothing)
      const tv = Math.max(0.05, 0.08 + this.tau() * 0.6);
      this.flyVel.lerp(want, 1 - Math.exp(-dt / tv));
      this.flyPos.addScaledVector(this.flyVel, dt);
      pos.copy(this.flyPos);
      this.sTarget.copy(this.flyPos).addScaledVector(this.fwd, this.sDist);
      this.occDist = Infinity;
    } else {
      /* ── FOLLOW: orbit murni di sekitar karakter, maju lurus saat terhalang dinding (TANPA geser/putar yaw sendiri!) ── */
      const k = this.alpha(dt);
      this.sTarget.lerp(this.tA.copy(followPoint).add(this.panOffset), k);
      this.sPitch += (Math.min(this.pitch, this.pitchLimit) - this.sPitch) * kO;
      this.sDist += (this.dist - this.sDist) * kO;
      this.basis();
      let camDist = this.sDist;
      if (this.occluder && cam === this.persp) {
        const PAD = 0.32;
        const free = this.probe(this.sTarget, this.off, this.sDist + PAD);
        const occWant = free < this.sDist + PAD ? Math.max(0.28, free - PAD) : this.sDist;
        // Masuk halus cepat (tau=0.055s) agar tidak patah/loncat 1-frame namun tetap tidak menembus dinding; mundur kembali halus (tau=0.28s)
        if (!Number.isFinite(this.occDist)) this.occDist = this.sDist;
        const kIn = 1 - Math.exp(-dt / 0.055);
        const kOut = 1 - Math.exp(-dt / 0.28);
        this.occDist += (occWant - this.occDist) * (occWant < this.occDist ? kIn : kOut);
        camDist = Math.min(this.sDist, this.occDist);
      }
      pos.copy(this.sTarget).addScaledVector(this.off, camDist);
      // posisi spectator ikut kamera saat ini → saat follow dimatikan, kamera terbang dari tempat yang sama
      this.flyPos.copy(pos);
      this.flyVel.set(0, 0, 0);
    }

    const s = this.shake;
    const t = simTime;
    if (s > 0) {
      pos.x += s * 0.05 * this.n(t, 3.1, 7.3, 13.7, 0.5);
      pos.y += s * 0.05 * this.n(t, 2.3, 6.1, 11.9, 1.7);
      pos.z += s * 0.05 * this.n(t, 2.9, 5.3, 12.3, 2.9);
    }
    cam.position.copy(pos);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.tA.copy(pos).add(this.fwd));
    if (s > 0) {
      cam.rotateY(s * 0.012 * this.n(t, 2.1, 5.3, 11.7, 0.9));
      cam.rotateX(s * 0.012 * this.n(t, 2.7, 6.1, 13.1, 2.1));
      cam.rotateZ(s * 0.01 * this.n(t, 1.7, 4.3, 9.1, 3.3));
    }
    cam.rotateZ((this.rollDeg * Math.PI) / 180);

    if (cam === this.persp) {
      this.persp.fov = this.fov;
      this.persp.aspect = this.aspect;
      this.persp.near = this.near;
      this.persp.far = this.far;
      this.persp.updateProjectionMatrix();
    } else {
      const hh = this.sDist * Math.tan((this.fov * Math.PI) / 360);
      this.ortho.left = -hh * this.aspect;
      this.ortho.right = hh * this.aspect;
      this.ortho.top = hh;
      this.ortho.bottom = -hh;
      this.ortho.near = this.near;
      this.ortho.far = this.far;
      this.ortho.updateProjectionMatrix();
    }
  }

  setProjection(p: Projection) {
    this.projection = p;
    this.camera = p === 'perspective' ? this.persp : this.ortho;
  }

  distanceTo(p: THREE.Vector3) {
    return this.camera.position.distanceTo(p);
  }
}
