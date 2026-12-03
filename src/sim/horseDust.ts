/**
 * horseDust.ts — Sistem Partikel Debu Tanah 3D Ringan & Bergaya Toon untuk Rem & Manuver Kuda (`Rigmo Max`).
 *
 * Proporsional Kecepatan (sesuai fisika realistis):
 *   • Rem Cepat / Western Sliding Stop (`speed >= 4.2 m/s`): kepulan debu lebat menyembur dari kedua kuku belakang yang menyeret tanah!
 *   • Rem Sedang / Belokan Sentripetal Kencang (`2.4..4.2 m/s`): kepulan tipis secukupnya (tidak berlebihan).
 *   • Rem Lambat / Jalan Santai (`< 2.2 m/s`): nyaris tanpa debu.
 */
import * as THREE from 'three';
import type { SceneTheme } from './world';

interface DustPuff {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshLambertMaterial;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
}

const MAX_PUFFS = 80;

export class HorseDustVFX {
  readonly group = new THREE.Group();
  private geo: THREE.IcosahedronGeometry;
  private puffs: DustPuff[] = [];
  private cursor = 0;
  private lightColor = new THREE.Color(0xcfb48e);
  private darkColor = new THREE.Color(0x7c7267);
  private activeColor = new THREE.Color(0xcfb48e);
  private emitAccum = 0;

  constructor() {
    this.group.name = 'HorseDustVFX';
    this.geo = new THREE.IcosahedronGeometry(0.11, 1);

    for (let i = 0; i < MAX_PUFFS; i++) {
      const mat = new THREE.MeshLambertMaterial({
        color: this.activeColor.clone(),
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      this.group.add(mesh);
      this.puffs.push({
        active: false,
        mesh,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.6,
        startScale: 0.4,
        endScale: 2.0,
        baseOpacity: 0.5,
      });
    }
  }

  setTheme(theme: SceneTheme) {
    this.activeColor.copy(theme === 'dark' ? this.darkColor : this.lightColor);
    for (const p of this.puffs) {
      p.mat.color.copy(this.activeColor);
    }
  }

  emitPuff(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    startScale: number,
    endScale: number,
    life: number,
    opacity: number
  ) {
    const p = this.puffs[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PUFFS;
    p.active = true;
    p.age = 0;
    p.life = Math.max(0.18, life);
    p.startScale = startScale;
    p.endScale = endScale;
    p.baseOpacity = opacity;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(startScale);
    p.mesh.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
    p.mat.color.copy(this.activeColor);
    p.mat.opacity = opacity;
    p.mesh.visible = true;
  }

  /**
   * Emisi debu otomatis berdasarkan status kuku & intensitas rem/skid kuda:
   *  • `slideIntensity` (`0..1`): tinggi saat Sliding Stop kencang -> semburan debu lebat di kuku belakang (`HL`, `HR`)!
   *  • `brakeIntensity` (`0..1`): sedang saat rem biasa -> debu ringan secukupnya.
   *  • `gallopIntensity` (`0..1`): sangat halus saat sprint kencang / belok tajam sentripetal.
   */
  updateFromHorse(
    dt: number,
    hooves: ReadonlyArray<{ x: number; y: number; z: number }>,
    vx: number,
    vz: number,
    slideIntensity: number,
    brakeIntensity: number,
    gallopIntensity: number
  ) {
    const rate = slideIntensity * 54 + brakeIntensity * 10 + gallopIntensity * 8;
    if (rate > 0.5) {
      this.emitAccum += rate * dt;
      while (this.emitAccum >= 1) {
        this.emitAccum -= 1;
        if (slideIntensity > 0.18) {
          // Western Sliding Stop: semburan debu dari kuku belakang yang menyeret tanah (`i=2, 3`)
          const hi = Math.random() < 0.82 ? (Math.random() < 0.5 ? 2 : 3) : Math.random() < 0.5 ? 0 : 1;
          const h = hooves[hi];
          const jx = (Math.random() - 0.5) * 0.18;
          const jz = (Math.random() - 0.5) * 0.18;
          const spdKick = 0.22 + slideIntensity * 0.35;
          this.emitPuff(
            h.x + jx,
            h.y + 0.06,
            h.z + jz,
            -vx * 0.16 + (Math.random() - 0.5) * 0.95,
            0.55 + Math.random() * 0.85 * slideIntensity,
            -vz * 0.16 + (Math.random() - 0.5) * 0.95,
            0.48 + slideIntensity * 0.32,
            2.1 + slideIntensity * 1.9 + Math.random() * 0.7,
            0.52 + Math.random() * 0.38,
            Math.min(0.68, 0.28 + spdKick)
          );
        } else if (brakeIntensity > 0.12) {
          // Rem sedang/lambat: sedikit debu ringan (tidak berlebihan!)
          const hi = Math.floor(Math.random() * 4);
          const h = hooves[hi];
          this.emitPuff(
            h.x + (Math.random() - 0.5) * 0.14,
            h.y + 0.04,
            h.z + (Math.random() - 0.5) * 0.14,
            -vx * 0.10 + (Math.random() - 0.5) * 0.45,
            0.28 + Math.random() * 0.35,
            -vz * 0.10 + (Math.random() - 0.5) * 0.45,
            0.32,
            1.15 + Math.random() * 0.45,
            0.38 + Math.random() * 0.22,
            0.18 + brakeIntensity * 0.14
          );
        } else if (gallopIntensity > 0.15) {
          // Debu halus sesekali di kuku belakang saat gallop kencang / banting belok sentripetal
          const hi = Math.random() < 0.65 ? (Math.random() < 0.5 ? 2 : 3) : Math.random() < 0.5 ? 0 : 1;
          const h = hooves[hi];
          this.emitPuff(
            h.x + (Math.random() - 0.5) * 0.12,
            h.y + 0.04,
            h.z + (Math.random() - 0.5) * 0.12,
            -vx * 0.08 + (Math.random() - 0.5) * 0.5,
            0.32 + Math.random() * 0.35,
            -vz * 0.08 + (Math.random() - 0.5) * 0.5,
            0.28,
            1.05 + Math.random() * 0.4,
            0.34 + Math.random() * 0.18,
            0.16 + gallopIntensity * 0.12
          );
        }
      }
    } else {
      this.emitAccum = 0;
    }

    for (const p of this.puffs) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const u = p.age / p.life;
      const damp = Math.exp(-dt * 2.8);
      p.vx *= damp;
      p.vz *= damp;
      p.vy *= Math.exp(-dt * 1.8);
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const sc = p.startScale + (p.endScale - p.startScale) * (1 - (1 - u) * (1 - u));
      p.mesh.scale.setScalar(sc);
      p.mesh.rotation.y += dt * 1.4;
      const fadeIn = Math.min(1, u / 0.14);
      const fadeOut = (1 - u) * (1 - u);
      p.mat.opacity = p.baseOpacity * fadeIn * fadeOut;
    }
  }

  clear() {
    this.emitAccum = 0;
    for (const p of this.puffs) {
      p.active = false;
      p.mesh.visible = false;
    }
  }

  dispose() {
    this.geo.dispose();
    for (const p of this.puffs) {
      p.mat.dispose();
    }
  }
}
