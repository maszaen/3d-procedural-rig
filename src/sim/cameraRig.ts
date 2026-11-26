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
  private occDist = Infinity;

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

  orbit(dx: number, dy: number) {
    this.yaw -= dx * 0.0055;
    this.pitch = clamp(this.pitch + dy * 0.0055, -1.45, 1.5);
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
    const worldPerPx = (2 * this.sDist * Math.tan((this.fov * Math.PI) / 360)) / Math.max(viewportH, 1);
    const move = new THREE.Vector3()
      .addScaledVector(this.right, -dx * worldPerPx)
      .addScaledVector(this.up, dy * worldPerPx);
    if (this.follow) this.panOffset.add(move);
    else this.target.add(move);
  }

  /** Scroll = dolly multiplikatif (rasa sama di jarak dekat maupun jauh) */
  zoom(deltaY: number) {
    this.dist = clamp(this.dist * Math.exp(deltaY * 0.0012), 0.6, 150);
  }

  setFollow(on: boolean) {
    if (on === this.follow) return;
    this.follow = on;
    if (on) this.panOffset.set(0, 0, 0);
    else this.target.copy(this.sTarget);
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

  /** arah maju kamera di bidang tanah (untuk WASD relatif-kamera) */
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

  update(dt: number, simTime: number, followPoint: THREE.Vector3) {
    const k = this.alpha(dt);
    const kO = this.alpha(dt, 0.6);
    const want = this.follow ? this.off.copy(followPoint).add(this.panOffset) : this.target;
    this.sTarget.lerp(want, k);
    this.sYaw += (this.yaw - this.sYaw) * kO;
    this.sPitch += (this.pitch - this.sPitch) * kO;
    this.sDist += (this.dist - this.sDist) * kO;

    this.basis();
    const cam = this.camera === this.persp ? this.persp : this.ortho;
    let camDist = this.sDist;
    if (this.occluder && cam === this.persp) {
      const PAD = 0.3;
      const free = this.occluder(this.sTarget, this.off, this.sDist + PAD);
      const occWant = free < this.sDist + PAD ? Math.max(0.6, free - PAD) : this.sDist;
      // masuk seketika (tak pernah menembus dinding), keluar halus τ ≈ 0.35 s
      this.occDist = occWant < this.occDist ? occWant : this.occDist + (occWant - this.occDist) * (1 - Math.exp(-dt / 0.35));
      camDist = Math.min(this.sDist, this.occDist);
    }
    const pos = new THREE.Vector3().copy(this.sTarget).addScaledVector(this.off, camDist);

    const s = this.shake;
    const t = simTime;
    if (s > 0) {
      pos.x += s * 0.05 * this.n(t, 3.1, 7.3, 13.7, 0.5);
      pos.y += s * 0.05 * this.n(t, 2.3, 6.1, 11.9, 1.7);
      pos.z += s * 0.05 * this.n(t, 2.9, 5.3, 12.3, 2.9);
    }
    cam.position.copy(pos);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.sTarget);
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
