/**
 * animGizmo.ts — Pegangan kontrol sendi di viewport (editor animasi aktor).
 *
 *  • Setiap kontrol aktor terpilih tampil sebagai titik: bola = kontrol geser (IK), cincin = kontrol putar.
 *  • Kontrol terpilih memunculkan gizmo: panah sumbu X/Y/Z (geser terkunci sumbu) dan/atau cincin X/Y/Z (putar).
 *  • Seret bola langsung = geser bebas sejajar layar. Semua digambar di atas scene (tanpa depth test).
 */
import * as THREE from 'three';
import type { AnimControlDef } from './animRig';

export type AnimGizmoHit =
  | { kind: 'handle'; control: string }
  | { kind: 'axis'; control: string; axis: 'x' | 'y' | 'z' }
  | { kind: 'ring'; control: string; axis: 'x' | 'y' | 'z' };

export interface AnimGizmoControl {
  def: AnimControlDef;
  pos: THREE.Vector3;
  /** orientasi sumbu lokal kontrol (frame channel) */
  frame: THREE.Quaternion;
  keyed: boolean;
}

const AXIS_COLOR = { x: 0xff3352, y: 0x8bdc00, z: 0x2890ff } as const;
const AXES = ['x', 'y', 'z'] as const;
const AXIS_DIR = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

function overlayMat(color: number, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false });
}

export class AnimGizmo {
  readonly group = new THREE.Group();
  private handles = new Map<string, THREE.Mesh>();
  private sphereGeo = new THREE.SphereGeometry(1, 16, 12);
  private ringGeo = new THREE.TorusGeometry(1, 0.13, 6, 40);
  private matMove = overlayMat(0xf4f4f4, 0.95);
  private matRot = overlayMat(0xffc457, 0.95);
  private matKeyed = overlayMat(0xffaf29, 1);
  private matSel = overlayMat(0x4ea1ff, 1);

  /** gizmo kontrol terpilih */
  private sel = new THREE.Group();
  private arrows: Record<'x' | 'y' | 'z', THREE.Group> = {} as never;
  private arrowHits: Record<'x' | 'y' | 'z', THREE.Mesh> = {} as never;
  private rings: Record<'x' | 'y' | 'z', THREE.Mesh> = {} as never;
  private ringHits: Record<'x' | 'y' | 'z', THREE.Mesh> = {} as never;
  private hover: AnimGizmoHit | null = null;

  constructor(scene: THREE.Scene) {
    this.group.name = 'animGizmo';
    this.group.renderOrder = 999;
    this.group.visible = false;
    scene.add(this.group);
    this.group.add(this.sel);
    const shaftGeo = new THREE.CylinderGeometry(0.035, 0.035, 1, 8);
    shaftGeo.translate(0, 0.5, 0);
    const coneGeo = new THREE.ConeGeometry(0.1, 0.26, 12);
    coneGeo.translate(0, 1.1, 0);
    const hitGeo = new THREE.CylinderGeometry(0.14, 0.14, 1.25, 6);
    hitGeo.translate(0, 0.62, 0);
    const ringHitGeo = new THREE.TorusGeometry(1, 0.32, 4, 32);
    for (const a of AXES) {
      const mat = overlayMat(AXIS_COLOR[a]);
      const g = new THREE.Group();
      g.add(new THREE.Mesh(shaftGeo, mat), new THREE.Mesh(coneGeo, mat));
      const hit = new THREE.Mesh(hitGeo, overlayMat(0xffffff, 0));
      hit.userData.axis = a;
      g.add(hit);
      // panah dibangun sepanjang +Y → putar ke sumbunya
      if (a === 'x') g.rotation.z = -Math.PI / 2;
      if (a === 'z') g.rotation.x = Math.PI / 2;
      this.arrows[a] = g;
      this.arrowHits[a] = hit;
      this.sel.add(g);
      const ring = new THREE.Mesh(this.ringGeo, overlayMat(AXIS_COLOR[a], 0.9));
      const rh = new THREE.Mesh(ringHitGeo, overlayMat(0xffffff, 0));
      rh.userData.axis = a;
      // torus default di bidang XY (normal Z)
      if (a === 'x') {
        ring.rotation.y = Math.PI / 2;
        rh.rotation.y = Math.PI / 2;
      }
      if (a === 'y') {
        ring.rotation.x = Math.PI / 2;
        rh.rotation.x = Math.PI / 2;
      }
      ring.scale.setScalar(1);
      this.rings[a] = ring;
      this.ringHits[a] = rh;
      this.sel.add(ring, rh);
    }
    this.group.traverse((o) => (o.renderOrder = 999));
  }

  private current: AnimGizmoControl[] = [];
  private selected: string | null = null;

  /** Gambar ulang pegangan untuk aktor terpilih (dipanggil tiap frame setelah pose akhir dihitung). */
  update(controls: AnimGizmoControl[] | null, selected: string | null, camera: THREE.Camera, dragging: AnimGizmoHit | null) {
    if (!controls) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    this.current = controls;
    this.selected = selected;
    const camPos = camera.getWorldPosition(new THREE.Vector3());
    const seen = new Set<string>();
    for (const c of controls) {
      seen.add(c.def.id);
      let m = this.handles.get(c.def.id);
      const rotOnly = c.def.kind === 'rotate';
      if (!m) {
        m = new THREE.Mesh(rotOnly ? this.ringGeo : this.sphereGeo, this.matMove);
        m.userData.control = c.def.id;
        m.renderOrder = 1000;
        this.group.add(m);
        this.handles.set(c.def.id, m);
      }
      const d = Math.max(0.5, camPos.distanceTo(c.pos));
      const isSel = c.def.id === selected;
      const isHover = this.hover?.kind === 'handle' && this.hover.control === c.def.id;
      m.position.copy(c.pos);
      if (rotOnly) {
        m.quaternion.copy(c.frame).multiply(_qRingFlat);
        m.scale.setScalar(Math.min(0.085, d * (c.def.id === 'chest' ? 0.025 : 0.014)) * (isHover ? 1.2 : 1));
      } else {
        m.quaternion.identity();
        m.scale.setScalar(d * (c.def.id === 'root' ? 0.011 : 0.0085) * (isHover ? 1.35 : 1));
      }
      m.material = isSel ? this.matSel : c.keyed ? this.matKeyed : rotOnly ? this.matRot : this.matMove;
    }
    for (const [id, m] of this.handles) m.visible = seen.has(id);

    const sc = controls.find((c) => c.def.id === selected);
    this.sel.visible = !!sc;
    if (!sc) return;
    const d = Math.max(0.5, camPos.distanceTo(sc.pos));
    this.sel.position.copy(sc.pos);
    this.sel.quaternion.copy(sc.frame);
    const hasT = (a: string) => sc.def.channels.some((ch) => ch.axis === a && ch.unit === 'm');
    const hasR = (a: string) => sc.def.channels.some((ch) => ch.axis === a && ch.unit === 'deg');
    const arrowLen = d * 0.085;
    const ringR = d * 0.07;
    for (const a of AXES) {
      const showA = sc.def.kind !== 'rotate' && hasT(a);
      this.arrows[a].visible = showA;
      this.arrows[a].scale.setScalar(arrowLen);
      const activeA = (dragging?.kind === 'axis' && dragging.axis === a) || (this.hover?.kind === 'axis' && this.hover.axis === a);
      for (const ch of this.arrows[a].children) {
        const mm = (ch as THREE.Mesh).material as THREE.MeshBasicMaterial;
        if (ch !== this.arrowHits[a]) mm.color.setHex(activeA ? 0xffffff : AXIS_COLOR[a]);
      }
      const showR = sc.def.kind !== 'move' && hasR(a);
      this.rings[a].visible = showR;
      this.ringHits[a].visible = showR;
      this.rings[a].scale.setScalar(ringR);
      this.ringHits[a].scale.setScalar(ringR);
      const activeR = (dragging?.kind === 'ring' && dragging.axis === a) || (this.hover?.kind === 'ring' && this.hover.axis === a);
      (this.rings[a].material as THREE.MeshBasicMaterial).color.setHex(activeR ? 0xffffff : AXIS_COLOR[a]);
    }
  }

  setHover(h: AnimGizmoHit | null) {
    this.hover = h;
  }

  /** Cari bagian gizmo/pegangan di bawah kursor. Gizmo kontrol terpilih didahulukan. */
  raycast(ray: THREE.Raycaster): AnimGizmoHit | null {
    if (!this.group.visible) return null;
    this.group.updateMatrixWorld(true);
    if (this.sel.visible && this.selected) {
      const parts: THREE.Object3D[] = [];
      for (const a of AXES) {
        if (this.arrows[a].visible) parts.push(this.arrowHits[a]);
        if (this.ringHits[a].visible) parts.push(this.ringHits[a]);
      }
      const hits = ray.intersectObjects(parts, false);
      // pegangan kontrol lain yang lebih dekat tetap bisa dipilih bila tepat kena bolanya
      if (hits.length) {
        const o = hits[0].object;
        const axis = o.userData.axis as 'x' | 'y' | 'z';
        const isArrow = AXES.some((a) => this.arrowHits[a] === o);
        const handleHit = this.pickHandle(ray);
        if (handleHit && handleHit.id !== this.selected && handleHit.dist < hits[0].distance) {
          return { kind: 'handle', control: handleHit.id };
        }
        return { kind: isArrow ? 'axis' : 'ring', control: this.selected, axis };
      }
    }
    const h = this.pickHandle(ray);
    return h ? { kind: 'handle', control: h.id } : null;
  }

  private pickHandle(ray: THREE.Raycaster): { id: string; dist: number } | null {
    let best: { id: string; dist: number; miss: number } | null = null;
    for (const c of this.current) {
      const m = this.handles.get(c.def.id);
      if (!m || !m.visible) continue;
      // toleransi piksel: bola/cincin diperbesar 1.8× untuk hit
      const r = m.scale.x * (c.def.kind === 'rotate' ? 1.15 : 1.8);
      const miss = ray.ray.distanceToPoint(m.position);
      if (miss > r) continue;
      const dist = ray.ray.origin.distanceTo(m.position);
      const score = miss / r;
      if (!best || score < best.miss - 0.15 || (Math.abs(score - best.miss) <= 0.15 && dist < best.dist)) {
        best = { id: c.def.id, dist, miss: score };
      }
    }
    return best ? { id: best.id, dist: best.dist } : null;
  }

  axisDir(axis: 'x' | 'y' | 'z', frame: THREE.Quaternion, out = new THREE.Vector3()) {
    return out.copy(AXIS_DIR[axis]).applyQuaternion(frame);
  }

  dispose() {
    this.group.parent?.remove(this.group);
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        (o.material as THREE.Material).dispose();
      }
    });
    this.sphereGeo.dispose();
    this.ringGeo.dispose();
  }
}

/** cincin pegangan kontrol putar tergeletak mendatar (normal = sumbu Y frame) */
const _qRingFlat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
