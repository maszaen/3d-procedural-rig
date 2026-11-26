/**
 * gizmos.ts — Visualisasi diagnostik & sinematografi 3D real-time:
 *  1) 5 pin sensor tinggi medan (terrain probes) sepanjang arah gerak badan
 *  2) Garis vektor condong badan (Inverted-Pendulum Lean) & arah kecepatan
 *  3) Cincin status pijakan kaki (hijau = terkunci di dunia / stance, biru/oranye = capture-point landing)
 *     + kurva busur ayun kaki 3D (planArc trajectory)
 *  4) Tiang & garis rute Waypoint dari naskah AI Sutradara
 *  5) Cincin bidang jarak fokus lensa (Focus Distance Plane Helper)
 */
import * as THREE from 'three';
import { DIM } from './dims';
import { Terrain } from './terrain';
import { Locomotion } from './locomotion';
import { Rig } from './rig';
import { Step } from './director';
import { lerp, smoothstep, TAU } from './mathx';

const ARC_SEGMENTS = 18;
const PROBE_OFFSETS = [-0.3, 0.0, 0.3, 0.65, 1.05];

export class SimGizmos {
  group = new THREE.Group();

  private gaitGroup = new THREE.Group();
  private waypointGroup = new THREE.Group();
  private focusRing: THREE.Mesh;

  private probePins: THREE.Mesh[] = [];
  private probeLines: THREE.Line[] = [];
  private leanLine: THREE.Line;
  private velLine: THREE.Line;

  private footRings: [THREE.Mesh, THREE.Mesh];
  private footRingMats: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial];
  private landRings: [THREE.Mesh, THREE.Mesh];
  private swingArcs: [THREE.Line, THREE.Line];

  private lastScriptKey = '';
  private tmpForward = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
    this.group.add(this.gaitGroup, this.waypointGroup);

    // 1. Lima pin sensor tinggi medan (presisi monokrom + aksen #ff5500)
    const pinGeo = new THREE.SphereGeometry(0.032, 12, 10);
    for (let i = 0; i < PROBE_OFFSETS.length; i++) {
      const isCenter = i === 1;
      const color = isCenter ? 0xff5500 : 0xa1a1aa;
      const pin = new THREE.Mesh(pinGeo, new THREE.MeshBasicMaterial({ color }));
      const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const line = new THREE.Line(
        lineGeo,
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.45 })
      );
      this.gaitGroup.add(pin, line);
      this.probePins.push(pin);
      this.probeLines.push(line);
    }

    // 2. Vektor condong badan (#ff5500) & vektor kecepatan (putih tipis)
    this.leanLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0xff5500 })
    );
    this.velLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0xe4e4e7 })
    );
    this.gaitGroup.add(this.leanLine, this.velLine);

    // 3. Cincin kontak kaki, target pendaratan (capture point), & kurva busur ayun
    const ringGeo = new THREE.RingGeometry(0.085, 0.115, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const landGeo = new THREE.RingGeometry(0.055, 0.085, 24);
    landGeo.rotateX(-Math.PI / 2);

    const m0 = new THREE.MeshBasicMaterial({ color: 0xe4e4e7, side: THREE.DoubleSide, transparent: true, opacity: 0.65, depthWrite: false });
    const m1 = m0.clone();
    this.footRingMats = [m0, m1];
    this.footRings = [new THREE.Mesh(ringGeo, m0), new THREE.Mesh(ringGeo, m1)];

    const lm0 = new THREE.MeshBasicMaterial({ color: 0xff5500, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false });
    const lm1 = lm0.clone();
    this.landRings = [new THREE.Mesh(landGeo, lm0), new THREE.Mesh(landGeo, lm1)];

    const mkArc = () => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= ARC_SEGMENTS; i++) pts.push(new THREE.Vector3());
      return new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0xff5500, transparent: true, opacity: 0.7 })
      );
    };
    this.swingArcs = [mkArc(), mkArc()];

    this.gaitGroup.add(
      this.footRings[0],
      this.footRings[1],
      this.landRings[0],
      this.landRings[1],
      this.swingArcs[0],
      this.swingArcs[1]
    );

    // 4. Cincin bantu jarak fokus lensa kamera (Focus Distance Plane)
    this.focusRing = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.43, 44),
      new THREE.MeshBasicMaterial({ color: 0xff5500, side: THREE.DoubleSide, transparent: true, opacity: 0.75, depthWrite: false })
    );
    this.focusRing.visible = false;
    this.group.add(this.focusRing);
  }

  update(
    terrain: Terrain,
    loco: Locomotion,
    rig: Rig,
    camera: THREE.Camera,
    camTarget: THREE.Vector3,
    opts: {
      showGaitGizmos: boolean;
      showWaypoints: boolean;
      showFocusPlane: boolean;
      focusDist: number;
      steps: Step[];
      activeStepIndex: number;
    }
  ) {
    // ── A. Sensor Medan, Condong Badan, & Lintasan Kaki ──
    this.gaitGroup.visible = opts.showGaitGizmos;
    if (opts.showGaitGizmos) {
      const sp = loco.speed;
      const dirX = sp > 0.12 ? loco.vx / sp : Math.sin(loco.heading);
      const dirZ = sp > 0.12 ? loco.vz / sp : Math.cos(loco.heading);

      for (let i = 0; i < PROBE_OFFSETS.length; i++) {
        const d = PROBE_OFFSETS[i];
        const px = loco.x + dirX * d;
        const pz = loco.z + dirZ * d;
        const py = terrain.heightAt(px, pz);
        this.probePins[i].position.set(px, py + 0.042, pz);
        const attr = this.probeLines[i].geometry.attributes.position as THREE.BufferAttribute;
        attr.setXYZ(0, px, py, pz);
        attr.setXYZ(1, px, loco.pelvisY, pz);
        attr.needsUpdate = true;
      }

      // Garis sumbu condong dari titik tanah di bawah badan menuju atas kepala yang condong
      const cs = Math.cos(loco.heading);
      const sn = Math.sin(loco.heading);
      const headLocal = rig.pose.headC;
      const headWX = loco.x + headLocal.x * cs + headLocal.z * sn;
      const headWZ = loco.z - headLocal.x * sn + headLocal.z * cs;
      const lAttr = this.leanLine.geometry.attributes.position as THREE.BufferAttribute;
      lAttr.setXYZ(0, loco.x, loco.groundS.value + 0.02, loco.z);
      lAttr.setXYZ(1, headWX + loco.lean.x.value * 0.55, headLocal.y + 0.28, headWZ + loco.lean.z.value * 0.55);
      lAttr.needsUpdate = true;

      // Garis vektor kecepatan aktual di permukaan tanah
      const vAttr = this.velLine.geometry.attributes.position as THREE.BufferAttribute;
      vAttr.setXYZ(0, loco.x, loco.groundS.value + 0.05, loco.z);
      vAttr.setXYZ(1, loco.x + loco.vx * 0.32, loco.groundS.value + 0.05, loco.z + loco.vz * 0.32);
      vAttr.needsUpdate = true;

      // Cincin kaki & kurva busur ayun
      for (let i = 0; i < 2; i++) {
        const leg = loco.legs[i];
        const gFoot = terrain.heightAt(leg.ankle.x, leg.ankle.z);
        this.footRings[i].position.set(leg.ankle.x, gFoot + 0.014, leg.ankle.z);
        if (loco.flight) {
          this.footRingMats[i].color.setHex(0xf97316);
          this.footRingMats[i].opacity = 0.85;
        } else if (leg.mode === 'stance') {
          this.footRingMats[i].color.setHex(0x10b981);
          this.footRingMats[i].opacity = 0.8;
        } else {
          this.footRingMats[i].color.setHex(0x38bdf8);
          this.footRingMats[i].opacity = 0.45;
        }

        const swinging = leg.mode === 'swing' || leg.mode === 'settle';
        this.landRings[i].visible = swinging;
        this.swingArcs[i].visible = swinging;
        if (swinging) {
          const gLand = Math.max(0, leg.land.y - DIM.ankleH);
          this.landRings[i].position.set(leg.land.x, gLand + 0.018, leg.land.z);
          const aAttr = this.swingArcs[i].geometry.attributes.position as THREE.BufferAttribute;
          for (let k = 0; k <= ARC_SEGMENTS; k++) {
            const s = k / ARC_SEGMENTS;
            const e = s - Math.sin(TAU * s) / TAU;
            const px = loco.x + lerp(leg.relLo.x, leg.relLand.x, e);
            const pz = loco.z + lerp(leg.relLo.z, leg.relLand.z, e);
            const b = smoothstep(0, 0.3, s);
            const b2 = smoothstep(0.65, 1, s);
            const ax = lerp(lerp(leg.lo.x, px, b), leg.land.x, b2);
            const az = lerp(lerp(leg.lo.z, pz, b), leg.land.z, b2);
            const ay = lerp(leg.lo.y, leg.land.y, s * s * (3 - 2 * s)) + leg.H * Math.sin(Math.PI * s);
            aAttr.setXYZ(k, ax, ay - DIM.ankleH * 0.5, az);
          }
          aAttr.needsUpdate = true;
        }
      }
    }

    // ── B. Tiang & Jalur Waypoint Naskah AI Sutradara ──
    this.waypointGroup.visible = opts.showWaypoints;
    if (opts.showWaypoints) {
      const key = `${opts.activeStepIndex}|${JSON.stringify(opts.steps)}`;
      if (key !== this.lastScriptKey) {
        this.lastScriptKey = key;
        this.rebuildWaypoints(terrain, opts.steps, opts.activeStepIndex);
      }
    }

    // ── C. Cincin Bidang Jarak Fokus Lensa (Focus Distance Helper) ──
    this.focusRing.visible = opts.showFocusPlane;
    if (opts.showFocusPlane) {
      this.tmpForward.subVectors(camTarget, camera.position).normalize();
      this.focusRing.position.copy(camera.position).addScaledVector(this.tmpForward, opts.focusDist);
      this.focusRing.lookAt(camera.position);
    }
  }

  private rebuildWaypoints(terrain: Terrain, steps: Step[], activeIdx: number) {
    while (this.waypointGroup.children.length > 0) {
      this.waypointGroup.remove(this.waypointGroup.children[0]);
    }
    const pts: THREE.Vector3[] = [];
    steps.forEach((st, idx) => {
      if (st.do !== 'moveTo' && st.do !== 'teleport') return;
      const wy = terrain.heightAt(st.x, st.z);
      const isCurrent = idx === activeIdx;
      const color = isCurrent ? 0xf59e0b : st.do === 'teleport' ? 0xa855f7 : 0x38bdf8;
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: isCurrent ? 0.95 : 0.62,
      });
      const r = isCurrent ? 0.25 : 0.16;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.036, 20), mat);
      base.position.set(st.x, wy + 0.025, st.z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.52, 8), mat);
      pole.position.set(st.x, wy + 0.28, st.z);
      this.waypointGroup.add(base, pole);
      pts.push(new THREE.Vector3(st.x, wy + 0.12, st.z));
    });

    if (pts.length >= 2) {
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
      );
      this.waypointGroup.add(line);
    }
  }
}
