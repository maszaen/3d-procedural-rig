/**
 * animEditor.ts — Editor animasi aktor di viewport studio (mode Animate).
 *
 * Alur per frame (dipanggil RigmoStage.afterPose):
 *   1. `armHorses(true)` → kuda menerima offset keyframe user lewat `HorseModel.paramFilter` saat digambar.
 *   2. stage menggambar pose dasar (sim / cache / film set) seperti biasa.
 *   3. `armHorses(false)` lalu `applyHumans()` → pose dasar manusia (view.baseWP) + offset → digambar ulang.
 *   4. `updateGizmo()` → pegangan kontrol aktor terpilih.
 */
import * as THREE from 'three';
import { solveTwoBone } from '../../sim/mathx';
import { DIM } from '../../sim/dims';
import type { StickmanView } from '../../sim/view';
import type { Terrain } from '../../sim/terrain';
import { ProceduralHorseMove, ProceduralMove } from './proceduralMove';
import type { HorseLocoIKParams, HorseModel } from '../../sim/horseModel';
import { copyWorldPose, createWorldPose, rebuildDerivedJoints, type WorldPose } from '../../sim/worldPose';
import type { RigmoSession } from '../rigmoSession';
import {
  applyHorseAnim,
  applyHumanAnim,
  contactWeight,
  effectorOf,
  horseBodyMatrix,
  horseBodyState,
  horseDelta,
  isRiding,
  reachLimb,
  transformWorldPose,
  type AnimContact,
  type HorseBodyState,
  chKey,
  controlDef,
  createHumanFrames,
  HOOF_IDS,
  HORSE_CONTROLS,
  horseHeadingQuat,
  HUMAN_CONTROLS,
  humanControlFrame,
  humanControlPos,
  trackHasAnyValue,
  type AnimControlDef,
  type ChannelValues,
  type HorseIKParams,
  type HumanFrames,
} from './animRig';
import { AnimGizmo, type AnimGizmoControl, type AnimGizmoHit } from './animGizmo';
import { baseBlendingAt, packHorse, sampleBase, takeEnd, unpackHorse } from './takes';
import { checkHumanPose, type AnimIssue } from './animCheck';

const ZERO_ROOT = { 'root.tx': 0, 'root.ty': 0, 'root.tz': 0, 'root.ry': 0 };
function rootOnly(v: ChannelValues): ChannelValues {
  return Object.fromEntries(Object.keys(ZERO_ROOT).map((key) => [key, v[key] ?? 0]));
}

export interface AnimHumanSlot {
  id: string;
  view: StickmanView;
  wardrobe?: { updateWorld(wp: WorldPose): void };
}
export interface AnimHorseSlot {
  id: string;
  model: HorseModel;
}

/** Arah putar visual → tanda channel kuda (konvensi parameter HorseModel berbeda-beda). */
const HORSE_ROT_SIGN: Record<string, number> = {
  'body.rx': -1,
  'body.rz': 1,
  'neck.rx': 1,
  'neck.ry': 1,
  'head.rx': -1,
  'head.ry': 1,
  'head.rz': 1,
  'ears.rx': 1,
  'tail.rx': -1,
  'tail.ry': 1,
  'root.ry': 1,
};

interface DragState {
  pointerId: number;
  projectId: string;
  playhead: number;
  move?: ProceduralMove | ProceduralHorseMove;
  groundOffset?: THREE.Vector2;
  bodyMove: boolean;
  hit: AnimGizmoHit;
  actorId: string;
  def: AnimControlDef;
  rotSign: (ch: string) => number;
  start: ChannelValues;
  center: THREE.Vector3;
  frame: THREE.Quaternion;
  plane: THREE.Plane;
  startPt: THREE.Vector3;
  axisDir: THREE.Vector3;
  startScalar: number;
  accX: number;
  accY: number;
  first: boolean;
}

const _ray = new THREE.Raycaster();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q = new THREE.Quaternion();

export class AnimEditor {
  readonly gizmo: AnimGizmo;
  private finals = new Map<string, WorldPose>();
  private frames: HumanFrames = createHumanFrames();
  private framesActor: string | null = null;
  private drag: DragState | null = null;
  private selectedBase = createWorldPose();
  private destination = new THREE.Mesh(
    new THREE.RingGeometry(0.105, 0.13, 32),
    new THREE.MeshBasicMaterial({ color: 0x6dcaff, side: THREE.DoubleSide, depthTest: false, depthWrite: false })
  );

  constructor(
    private session: RigmoSession,
    scene: THREE.Scene,
    private getTerrain: () => Terrain,
    private movePair: (id: string) => { horseId: string; riderId: string | null; riderBase: WorldPose | null } | null
  ) {
    this.gizmo = new AnimGizmo(scene);
    this.destination.rotation.x = -Math.PI / 2;
    this.destination.visible = false;
    this.destination.renderOrder = 999;
    this.gizmo.group.add(this.destination);
  }

  get dragging() {
    return !!this.drag;
  }

  /* ───────── 1. Penerapan pose ───────── */

  /** Keadaan badan kuda frame ini: setelah take/pose (dasar) dan setelah offset user (akhir). */
  private horseState = new Map<string, { base: HorseIKParams; final: HorseBodyState; model: HorseModel }>();

  private get horseMove() {
    return this.drag?.move instanceof ProceduralHorseMove ? this.drag.move : null;
  }

  /** Parameter kuda (take/pose → offset) untuk frame `f`; null bila tak ada data dasar selain procedural. */
  private horseParamsAt(id: string, p: HorseIKParams, f: number): { base: HorseIKParams; final: HorseIKParams } {
    const tr = this.session.animTrack(id);
    let base = p;
    if (tr && !tr.muted && (tr.takes?.length || tr.poseKeys?.length)) {
      this.horseUnder.length = 0;
      packHorse(p, this.horseUnder);
      if (sampleBase('horse', tr.takes, tr.poseKeys, this.session.project.actorAnim?.clips, f, null, this.horseBuf, { packed: this.horseUnder })) {
        base = unpackHorse(this.horseBuf, 0, base);
      }
    }
    const v = this.session.animValues(id, f);
    // selalu salinan: parameter bisa berasal dari buffer cache yang dipakai ulang antar kuda
    return { base, final: applyHorseAnim(base, v, this.session.animSel?.actorId === id) };
  }

  armHorses(horses: Iterable<AnimHorseSlot>, on: boolean) {
    if (on) {
      if (this.drag && !this.validDrag(this.drag)) this.drag = null;
      this.horseState.clear();
      // Hitung IK penunggang sebelum memasang filter tampilan agar tidak menerapkan offset dua kali.
      this.horseMove?.preview(performance.now());
    }
    for (const h of horses) {
      if (!on) {
        h.model.paramFilter = null;
        continue;
      }
      const id = h.id;
      const model = h.model;
      h.model.paramFilter = (p: HorseLocoIKParams) => {
        const move = this.horseMove;
        const r = move?.horseId === id
          ? { base: move.pose, final: applyHorseAnim(move.pose, { ...this.session.animValues(id), ...ZERO_ROOT }, true) }
          : this.horseParamsAt(id, p as unknown as HorseIKParams, this.session.exactFrame);
        this.horseState.set(id, { base: r.base, final: horseBodyState(r.final), model });
        return r.final as unknown as HorseLocoIKParams;
      };
    }
  }

  private horseBuf: number[] = [];
  /** Parameter procedural kuda (packed) sebagai sumber blend masuk/keluar take. */
  private horseUnder: number[] = [];
  private baseBufs = new Map<string, WorldPose>();
  private followBuf = createWorldPose();
  private _m4 = new THREE.Matrix4();

  /**
   * Pose akhir manusia di frame `f`: dasar (take/pose key → procedural `procBase`) → ikut kuda yang ditunggangi
   * → offset kontrol → kontak. `horses` = keadaan badan kuda di frame itu. Mengembalikan kuda yang ditunggangi.
   */
  private evalHuman(
    actorId: string,
    f: number,
    procBase: WorldPose | null,
    horses: Map<string, { base: HorseBodyState; final: HorseBodyState }>,
    out: WorldPose,
    frames?: HumanFrames
  ): { changed: boolean; ridingHorse: string | null } | null {
    const tr = this.session.animTrack(actorId);
    const v = this.session.animValues(actorId, f);
    let changed = trackHasAnyValue(v);
    let base = procBase;
    if (tr && !tr.muted && (tr.takes?.length || tr.poseKeys?.length)) {
      let buf = this.baseBufs.get(actorId);
      if (!buf) this.baseBufs.set(actorId, (buf = createWorldPose()));
      if (sampleBase('human', tr.takes, tr.poseKeys, this.session.project.actorAnim?.clips, f, buf, null, procBase ? { wp: procBase } : null)) {
        base = buf;
        changed = true;
      }
    }
    const mount = horses === this.horseState && this.horseMove?.rider?.id === actorId ? this.horseMove : null;
    if (mount) {
      base = mount.riderPose;
      changed = true;
    }
    if (!base) return null;
    // penunggang ikut kuda yang diedit (constraint pelana)
    let riding: string | null = null;
    for (const [hid, hs] of horses) {
      if (mount ? hid !== mount.horseId : !isRiding(base.pelvis, hs.base)) continue;
      riding = hid;
      const b = hs.base;
      const fi = hs.final;
      if (b.x !== fi.x || b.z !== fi.z || b.groundY !== fi.groundY || b.heading !== fi.heading || b.barrelY !== fi.barrelY || b.bodyPitchDeg !== fi.bodyPitchDeg || b.bodyRollDeg !== fi.bodyRollDeg) {
        copyWorldPose(this.followBuf, base);
        transformWorldPose(this.followBuf, horseDelta(b, fi, this._m4));
        this.followBuf.groundY += fi.groundY - b.groundY;
        base = this.followBuf;
        changed = true;
      }
      break;
    }
    if (frames) copyWorldPose(this.selectedBase, base);
    const move = frames && this.drag?.actorId === actorId && this.drag.move;
    if (move instanceof ProceduralMove) {
      move.preview(performance.now());
      // Simulasi sudah berada di koordinat dunia. Offset sendi tetap bisa ditumpuk di atas langkah.
      applyHumanAnim(move.pose, { ...v, ...ZERO_ROOT }, out, frames);
      changed = true;
    } else applyHumanAnim(base, trackHasAnyValue(v) ? v : {}, out, frames);
    if (tr?.contacts?.length && this.applyContacts(tr.contacts, f, out, horses)) changed = true;
    // blend masuk/keluar take (juga pose key hasil bake blend): interpolasi dua pose bisa melewati badan/leher kuda → tangan didorong keluar
    if ((tr?.takes?.length || tr?.poseKeys?.length) && baseBlendingAt(tr!.takes, tr!.poseKeys, this.session.project.actorAnim?.clips, f) && this.keepLimbsOutOfHorses(out)) changed = true;
    return { changed, ridingHorse: riding };
  }

  private _armTgt = new THREE.Vector3();
  private _legA = new THREE.Vector3();
  private _legP = new THREE.Vector3();
  private _legK = new THREE.Vector3();
  private _legM = new THREE.Vector3();
  private _legPole = new THREE.Vector3();
  private _legInv = new THREE.Matrix4();
  private _legShift = new THREE.Vector3();

  /**
   * Tangan & kaki yang masuk ke volume kuda mana pun (badan, pelana, leher) didorong ke permukaan + jarak aman,
   * lalu lengan/tungkai di-IK ulang. Kaki didorong ke sisi kuda tempat pinggulnya berada (tidak menyapu pelana).
   */
  private keepLimbsOutOfHorses(out: WorldPose): boolean {
    let any = false;
    for (const { model } of this.horseState.values()) {
      if (!model.group.visible) continue;
      const lb = model.lastBaseIK as { x: number; z: number } | null;
      if (lb && Math.hypot(lb.x - out.pelvis.x, lb.z - out.pelvis.z) > 4) continue;
      for (let i = 0; i < 2; i++) {
        const c = i === 0 ? 'hand_L' : 'hand_R';
        this._armTgt.copy(out.hand[i]);
        if (!model.pushPointOutsideHorseBody(this._armTgt, 0.05, i === 0 ? 1 : -1)) continue;
        reachLimb(out, c, this._armTgt);
        any = true;
      }
      this._legInv.copy(model.bodyGroup.matrixWorld).invert();
      for (let i = 0; i < 2; i++) if (this.keepLegOutOfHorse(out, i as 0 | 1, model)) any = true;
    }
    if (any) {
      this._hip0.copy(out.hip[0]);
      this._hip1.copy(out.hip[1]);
      rebuildDerivedJoints(out);
      out.hip[0].copy(this._hip0);
      out.hip[1].copy(this._hip1);
    }
    return any;
  }

  /** Satu tungkai keluar dari volume kuda (port `HorsePassengerController.solveLegOutsideHorse`). */
  private keepLegOutOfHorse(out: WorldPose, i: 0 | 1, model: HorseModel): boolean {
    const pad = 0.048;
    const hip = out.hip[i];
    const sideX = this._legP.copy(hip).applyMatrix4(this._legInv).x;
    const side = Math.abs(sideX) > 1e-3 ? Math.sign(sideX) : i === 0 ? 1 : -1;
    const ank = this._legA.copy(out.ankle[i]);
    let hit = model.pushPointOutsideHorseBody(ank, pad, side);
    if (model.pushPointOutsideHorseBody(this._legK.copy(out.knee[i]), pad, side)) hit = true;
    if (model.pushPointOutsideHorseBody(this._legM.lerpVectors(out.knee[i], out.ankle[i], 0.5), pad, side)) hit = true;
    if (!hit) return false;
    const ankle0 = this._legShift.copy(out.ankle[i]);
    // arah lutut awal = lutut sekarang relatif titik tengah pinggul–pergelangan
    this._legM.addVectors(hip, ank).multiplyScalar(0.5);
    this._legPole.subVectors(out.knee[i], this._legM);
    if (this._legPole.lengthSq() < 1e-6) this._legPole.set(0, 0, 1).applyQuaternion(out.torsoQ);
    this._legPole.normalize();
    for (let it = 0; it < 4; it++) {
      solveTwoBone(hip, ank, DIM.thigh, DIM.shin, this._legPole, out.knee[i], out.ankle[i]);
      const k = this._legK.copy(out.knee[i]);
      const hitK = model.pushPointOutsideHorseBody(k, pad, side);
      const sh = this._legP.lerpVectors(out.knee[i], out.ankle[i], 0.5);
      const hitS = model.pushPointOutsideHorseBody(sh, pad, side);
      if (!hitK && !hitS) break;
      const ref = hitK ? k : sh;
      this._legM.addVectors(hip, ank).multiplyScalar(0.5);
      this._legPole.subVectors(ref, this._legM);
      if (this._legPole.lengthSq() > 1e-6) this._legPole.normalize();
      // pergelangan ikut bergeser searah dorongan
      const src = hitK ? out.knee[i] : this._legM.lerpVectors(out.knee[i], out.ankle[i], 0.5);
      ank.x += (ref.x - src.x) * 0.55;
      ank.y += Math.max(0, ref.y - src.y) * 0.45;
      ank.z += (ref.z - src.z) * 0.55;
      model.pushPointOutsideHorseBody(ank, pad, side);
    }
    // ujung kaki & tumit ikut pergelangan
    this._legShift.subVectors(out.ankle[i], ankle0);
    out.toe[i].add(this._legShift);
    out.heel[i].add(this._legShift);
    return true;
  }

  private _hip0 = new THREE.Vector3();
  private _hip1 = new THREE.Vector3();
  /** Kunci tangan/kaki ke titik dunia / kuda. True bila ada kontak aktif. */
  private applyContacts(contacts: AnimContact[], f: number, out: WorldPose, horses: Map<string, { final: HorseBodyState }>): boolean {
    let any = false;
    for (const c of contacts) {
      const w = contactWeight(c, f);
      if (w <= 0) continue;
      _v.set(c.p[0], c.p[1], c.p[2]);
      if (c.space === 'horse') {
        const hs = c.horseId ? horses.get(c.horseId) : undefined;
        if (!hs) continue;
        _v.applyMatrix4(horseBodyMatrix(hs.final, this._m4));
      }
      const eff = effectorOf(out, c.control);
      reachLimb(out, c.control, _v2.copy(eff).lerp(_v, w));
      any = true;
    }
    if (any) {
      // bangun ulang telapak/kuk bahu, tapi pertahankan garis pinggul hasil kontrol dada
      this._hip0.copy(out.hip[0]);
      this._hip1.copy(out.hip[1]);
      rebuildDerivedJoints(out);
      out.hip[0].copy(this._hip0);
      out.hip[1].copy(this._hip1);
    }
    return any;
  }

  /** Kuda yang ditunggangi aktor di frame terakhir yang digambar. */
  ridingOf = new Map<string, string | null>();
  private lastLive = new Map<string, { f: number; wp: WorldPose }>();

  applyHumans(slots: Iterable<AnimHumanSlot>) {
    if (this.drag && !this.validDrag(this.drag)) this.drag = null;
    const selId = this.session.animSel?.rig === 'human' ? this.session.animSel.actorId : null;
    this.framesActor = null;
    const f = this.session.exactFrame;
    this.syncIssueRev();
    // kuda sudah diposekan untuk frame ini, tapi matriks dunianya baru diperbarui saat render → perbarui sekarang
    // agar cek tembus kuda & dorongan tangan memakai posisi kuda frame INI, bukan frame yang tampil sebelumnya
    for (const { model } of this.horseState.values()) model.group.updateMatrixWorld(true);
    // pose akhir hanya berlaku untuk aktor yang benar-benar dievaluasi frame INI — sisa frame/proyek lain dibuang
    // (id aktor bisa sama antar proyek: pose basi pernah membuat subjek rekam diambil alih di posisi proyek lain)
    const stale = (id: string) => {
      this.finals.delete(id);
      this.ridingOf.delete(id);
    };
    for (const s of slots) {
      if (!s.view.group.visible || !s.view.baseFace) {
        stale(s.id);
        continue;
      }
      const tracked = !!this.session.animTrack(s.id);
      const anyHorseEdit = [...this.horseState.values()].some((h) => h.base.x !== h.final.x || h.base.z !== h.final.z || h.base.barrelY !== h.final.barrelY || h.base.heading !== h.final.heading || h.base.bodyPitchDeg !== h.final.bodyPitchDeg || h.base.bodyRollDeg !== h.final.bodyRollDeg);
      if (!tracked && s.id !== selId && !anyHorseEdit && !this.session.animPreview && this.horseMove?.rider?.id !== s.id) {
        stale(s.id);
        continue;
      }
      let out = this.finals.get(s.id);
      if (!out) this.finals.set(s.id, (out = createWorldPose()));
      const r = this.evalHuman(s.id, f, s.view.baseWP, this.horseState, out, s.id === selId ? this.frames : undefined);
      if (!r) {
        stale(s.id);
        continue;
      }
      if (s.id === selId) this.framesActor = s.id;
      this.ridingOf.set(s.id, r.ridingHorse);
      if (r.changed) {
        s.view.applyWorldPose(out, s.view.baseFace, 'idle', true);
        s.wardrobe?.updateWorld(out);
      }
      // pemeriksaan anomali live (frame bulat saja)
      if ((tracked || s.id === selId) && Math.abs(f - Math.round(f)) < 1e-3) {
        const fi = Math.round(f);
        const last = this.lastLive.get(s.id);
        const prev = last && last.f === fi - 1 ? last.wp : null;
        const horse = r.ridingHorse ? this.horseState.get(r.ridingHorse)?.model ?? null : null;
        this.recordIssues(this.live, s.id, fi, checkHumanPose(out, prev, { heightAt: this.heightAt, horse }));
        const keep = last?.wp ?? createWorldPose();
        copyWorldPose(keep, out);
        this.lastLive.set(s.id, { f: fi, wp: keep });
        this.cacheFrame(s.id, fi, out);
      }
    }
  }

  /**
   * Batas anatomi sendi: offset channel dibatasi ke rentang yang membuat sudut sendi akhir tetap di dalam batas
   * (dihitung dari pose dasar frame ini untuk aktor terpilih). Channel tanpa batas tidak diubah.
   */
  clampJointValues(actorId: string, values: ChannelValues): ChannelValues {
    const range = this.jointRanges(actorId);
    if (!range) return values;
    let out: ChannelValues | null = null;
    for (const k in values) {
      const r = range[k];
      if (!r) continue;
      const c = Math.max(r[0], Math.min(r[1], values[k]));
      if (c !== values[k]) (out ??= { ...values })[k] = +c.toFixed(4);
    }
    return out ?? values;
  }

  /** Rentang offset sah per channel sendi (aktor manusia terpilih / kuda) untuk frame yang sedang tampil. */
  jointRanges(actorId: string): Record<string, [number, number]> | null {
    if (actorId === this.framesActor) return this.frames.range;
    return this.horseState.get(actorId)?.model.jointInfo?.range ?? null;
  }

  /** Sudut sendi akhir per channel (derajat) untuk panel. */
  jointAngles(actorId: string): Record<string, number> | null {
    if (actorId === this.framesActor) return this.frames.angle;
    return this.horseState.get(actorId)?.model.jointInfo?.angle ?? null;
  }

  /** Pose akhir aktor manusia yang terakhir digambar (bila sedang dievaluasi). */
  finalPose(actorId: string): WorldPose | null {
    return this.finals.get(actorId) ?? null;
  }

  /** Keadaan badan kuda akhir frame ini. */
  horseFinalState(horseId: string): HorseBodyState | null {
    return this.horseState.get(horseId)?.final ?? null;
  }

  /* ───────── 1b. Anomali ───────── */

  /** Tinggi tanah (diisi stage dari terrain engine). */
  heightAt: (x: number, z: number, refY: number) => number = (_x, _z, refY) => refY;
  private live = new Map<string, Map<number, AnimIssue[]>>();
  private scanned = new Map<string, Map<number, AnimIssue[]>>();
  private issueRev = -1;
  /** naik setiap daftar anomali berubah (untuk UI) */
  issuesVersion = 0;

  private issueProject = '';
  private syncIssueRev() {
    // ganti proyek → hasil scan proyek lama (id aktor bisa sama) tidak boleh ikut tampil
    const pid = this.session.file.activeProjectId;
    if (pid !== this.issueProject) {
      this.issueProject = pid;
      this.finals.clear();
      this.ridingOf.clear();
      this.scanned.clear();
      this.issueRev = -1;
    }
    if (this.session.editRev === this.issueRev) return;
    this.issueRev = this.session.editRev;
    this.live.clear();
    this.lastLive.clear();
    this.frameCache.clear();
    this.issuesVersion++;
  }

  /* ───────── 1c. Onion skin ───────── */

  /** Pose akhir yang sudah pernah tampil per frame (untuk ghost di rentang procedural). Dibuang saat ada edit. */
  private frameCache = new Map<string, Map<number, WorldPose>>();
  private cacheFrame(actorId: string, f: number, wp: WorldPose) {
    let m = this.frameCache.get(actorId);
    if (!m) this.frameCache.set(actorId, (m = new Map()));
    let w = m.get(f);
    if (!w) {
      if (m.size > 3000) m.delete(m.keys().next().value as number);
      m.set(f, (w = createWorldPose()));
    }
    copyWorldPose(w, wp);
  }

  private onionGroup: THREE.LineSegments | null = null;
  private onionGeo = new THREE.BufferGeometry();
  private onionTmp = createWorldPose();

  /** Pose akhir aktor di frame bulat `f` untuk ghost: dari take/pose key (dihitung) atau cache frame yang pernah tampil. */
  private poseAtForOnion(actorId: string, f: number, horseSlots: Map<string, AnimHorseSlot>): WorldPose | null {
    const tr = this.session.animTrack(actorId);
    if (tr && (tr.takes?.length || tr.poseKeys?.length)) {
      const hs = new Map<string, { base: HorseBodyState; final: HorseBodyState }>();
      for (const [hid, h] of horseSlots) {
        const ht = this.session.animTrack(hid);
        const tmpl = (h.model.lastBaseIK ?? h.model.lastIK) as unknown as HorseIKParams | null;
        if (!tmpl || !ht || !(ht.takes?.length || ht.poseKeys?.length)) continue;
        if (!sampleBase('horse', ht.takes, ht.poseKeys, this.session.project.actorAnim?.clips, f, null, this.horseBuf)) continue;
        const r = this.horseParamsAt(hid, tmpl, f);
        hs.set(hid, { base: horseBodyState(r.base), final: horseBodyState(r.final) });
      }
      const r = this.evalHuman(actorId, f, null, hs, this.onionTmp);
      if (r) return this.onionTmp;
    }
    return this.frameCache.get(actorId)?.get(f) ?? null;
  }

  updateOnion(humans: Map<string, AnimHumanSlot>, horseSlots: Map<string, AnimHorseSlot>, visible: boolean) {
    const o = this.session.animOnion;
    const sel = this.session.animSel;
    if (!this.onionGroup) {
      const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false });
      this.onionGroup = new THREE.LineSegments(this.onionGeo, mat);
      this.onionGroup.renderOrder = 998;
      this.onionGroup.frustumCulled = false;
      this.gizmo.group.parent?.add(this.onionGroup);
    }
    if (!visible || !o.on || !sel || sel.rig !== 'human' || !humans.get(sel.actorId)?.view.group.visible) {
      this.onionGroup.visible = false;
      return;
    }
    const f0 = Math.round(this.session.exactFrame);
    const pos: number[] = [];
    const col: number[] = [];
    const seg = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Color) => {
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    };
    const bg = new THREE.Color(0x1b1b1b);
    for (let k = -o.count; k <= o.count; k++) {
      if (!k) continue;
      const f = f0 + k * o.step;
      if (f < 0 || f > this.session.project.duration) continue;
      const wp = this.poseAtForOnion(sel.actorId, f, horseSlots);
      if (!wp) continue;
      // masa lalu = merah, masa depan = hijau; makin jauh makin pudar (dicampur ke gelap)
      const c = new THREE.Color(k < 0 ? 0xff5a5a : 0x5aff8a).lerp(bg, (Math.abs(k) - 1) / Math.max(1, o.count) * 0.6);
      seg(wp.pelvis, wp.neckBase, c);
      seg(wp.neckBase, wp.headC, c);
      seg(wp.hip[0], wp.hip[1], c);
      seg(wp.shoulder[0], wp.shoulder[1], c);
      for (let i = 0; i < 2; i++) {
        seg(wp.shoulder[i], wp.elbow[i], c);
        seg(wp.elbow[i], wp.hand[i], c);
        seg(wp.hip[i], wp.knee[i], c);
        seg(wp.knee[i], wp.ankle[i], c);
        seg(wp.ankle[i], wp.toe[i], c);
      }
    }
    this.onionGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.onionGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.onionGeo.computeBoundingSphere();
    this.onionGroup.visible = pos.length > 0;
  }

  private recordIssues(map: Map<string, Map<number, AnimIssue[]>>, actorId: string, f: number, issues: AnimIssue[]) {
    let m = map.get(actorId);
    if (!m) map.set(actorId, (m = new Map()));
    const had = m.get(f);
    if (!issues.length) {
      if (had) {
        m.delete(f);
        this.issuesVersion++;
      }
      return;
    }
    if (!had || had.length !== issues.length) this.issuesVersion++;
    m.set(f, issues);
  }

  /** Anomali per frame (scan rentang take/pose + yang terlihat live). */
  issuesOf(actorId: string): Map<number, AnimIssue[]> {
    const out = new Map<number, AnimIssue[]>(this.scanned.get(actorId) ?? []);
    for (const [f, a] of this.live.get(actorId) ?? []) out.set(f, a);
    return out;
  }

  /**
   * Scan penuh rentang yang pose dasarnya diketahui tanpa simulasi (take terpasang & pose key bake).
   * `horseModels` dipakai untuk memposekan kuda sementara (cek tembus kuda), lalu dikembalikan.
   */
  scanActor(actorId: string, horseSlots: Map<string, AnimHorseSlot>) {
    const tr = this.session.animTrack(actorId);
    this.scanned.delete(actorId);
    if (!tr || tr.rig !== 'human') return;
    const ranges: Array<[number, number]> = [];
    for (const t of tr.takes ?? []) ranges.push([Math.max(0, t.f0), Math.min(this.session.project.duration, takeEnd(t))]);
    if (tr.poseKeys?.length) ranges.push([tr.poseKeys[0].f, tr.poseKeys[tr.poseKeys.length - 1].f]);
    if (!ranges.length) return;
    const saved = new Map<string, { ik: HorseLocoIKParams | null; base: HorseLocoIKParams | null }>();
    for (const [id, h] of horseSlots) saved.set(id, { ik: h.model.lastIK, base: h.model.lastBaseIK });
    const res = new Map<number, AnimIssue[]>();
    const cur = createWorldPose();
    const prev = createWorldPose();
    const frames = new Set<number>();
    for (const [a, b] of ranges) for (let f = Math.ceil(a); f <= b; f++) frames.add(f);
    let havePrev = -2;
    for (const f of [...frames].sort((x, y) => x - y).slice(0, 4000)) {
      const hs = new Map<string, { base: HorseBodyState; final: HorseBodyState }>();
      const models = new Map<string, HorseIKParams>();
      for (const [hid, h] of horseSlots) {
        const ht = this.session.animTrack(hid);
        const tmpl = (h.model.lastBaseIK ?? h.model.lastIK) as unknown as HorseIKParams | null;
        if (!tmpl || !ht || !(ht.takes?.length || ht.poseKeys?.length)) continue;
        if (!sampleBase('horse', ht.takes, ht.poseKeys, this.session.project.actorAnim?.clips, f, null, this.horseBuf)) continue;
        const r = this.horseParamsAt(hid, tmpl, f);
        hs.set(hid, { base: horseBodyState(r.base), final: horseBodyState(r.final) });
        models.set(hid, r.final);
      }
      // jendela blend take bergantung pada pose procedural (hasil simulasi) yang tidak tersedia saat scan →
      // frame ini diperiksa live saat tampil, bukan ditebak dari take saja
      if (baseBlendingAt(tr.takes, tr.poseKeys, this.session.project.actorAnim?.clips, f)) {
        havePrev = -2;
        continue;
      }
      // kuda diposekan DULU (matriks frame ini), baru pose manusia dihitung & dicek terhadapnya
      for (const [hid, prm] of models) {
        const hm = horseSlots.get(hid)!.model;
        hm.applyLocomotionWorldIK(prm as unknown as HorseLocoIKParams);
        hm.group.updateMatrixWorld(true);
      }
      const r = this.evalHuman(actorId, f, null, hs, cur);
      if (!r) continue;
      let horse: HorseModel | null = null;
      if (r.ridingHorse && models.has(r.ridingHorse)) horse = horseSlots.get(r.ridingHorse)!.model;
      const issues = checkHumanPose(cur, havePrev === f - 1 ? prev : null, { heightAt: this.heightAt, horse });
      if (issues.length) res.set(f, issues);
      copyWorldPose(prev, cur);
      havePrev = f;
    }
    // kembalikan pose kuda yang tampil
    for (const [id, h] of horseSlots) {
      const sv = saved.get(id);
      if (sv?.ik) h.model.applyLocomotionWorldIK(sv.ik);
      h.model.lastBaseIK = sv?.base ?? null;
    }
    this.scanned.set(actorId, res);
    this.issuesVersion++;
  }

  /** Titik fokus dari pose yang BENAR-BENAR digambar (film set / cache / sim) — bukan posisi sim. */
  focusPoint(
    actorId: string,
    humans: Map<string, AnimHumanSlot>,
    horses: Map<string, AnimHorseSlot>
  ): { x: number; y: number; z: number; heading: number; dist: number; lift: number } | null {
    const hs = humans.get(actorId);
    if (hs) {
      const wp = this.finals.get(actorId) ?? hs.view.baseWP;
      _v.set(0, 0, 1).applyQuaternion(wp.torsoQ);
      return { x: wp.pelvis.x, y: wp.neckBase.y, z: wp.pelvis.z, heading: Math.atan2(_v.x, _v.z), dist: 2.8, lift: 0.35 };
    }
    const ik = horses.get(actorId)?.model.lastIK;
    if (ik) return { x: ik.x, y: ik.barrelY + 0.2, z: ik.z, heading: ik.heading, dist: 4.6, lift: 1.5 };
    return null;
  }

  /* ───────── 2. Gizmo ───────── */

  private controlsFor(humans: Map<string, AnimHumanSlot>, horses: Map<string, AnimHorseSlot>): AnimGizmoControl[] | null {
    const sel = this.session.animSel;
    if (!sel) return null;
    const tr = this.session.animTrack(sel.actorId);
    const f = this.session.frame;
    const keyedCtl = (id: string) => {
      if (!tr) return false;
      for (const k in tr.ch) if (k.startsWith(id + '.') && tr.ch[k].some((x) => x.f === f)) return true;
      return false;
    };
    const moveControls = (pos: THREE.Vector3, frame: THREE.Quaternion): AnimGizmoControl[] => {
      const root = controlDef(sel.rig, 'root')!;
      return [{
        def: { ...root, kind: 'move', channels: root.channels.filter((c) => c.unit === 'm' && (!this.session.animProcedural || c.axis !== 'y')) },
        pos, frame, keyed: keyedCtl('root'),
      }];
    };
    if (sel.rig === 'human') {
      const slot = humans.get(sel.actorId);
      const wp = this.finals.get(sel.actorId);
      if (!slot || !wp || this.framesActor !== sel.actorId || !slot.view.group.visible) return null;
      if (this.session.animMove) return moveControls(wp.pelvis.clone(), this.frames.root.clone());
      return HUMAN_CONTROLS.map((def) => ({
        def,
        pos: humanControlPos(wp, def.id, new THREE.Vector3()),
        frame: humanControlFrame(this.frames, def.id).clone(),
        keyed: keyedCtl(def.id),
      }));
    }
    const h = horses.get(sel.actorId);
    const ik = h?.model.lastIK;
    if (!h || !ik || !h.model.group.visible) return null;
    const m = h.model;
    m.group.updateMatrixWorld(true);
    const frame = horseHeadingQuat(ik.heading, new THREE.Quaternion());
    if (this.session.animMove) {
      const heading = this.horseState.get(sel.actorId)?.base.heading ?? ik.heading;
      return moveControls(new THREE.Vector3(ik.x, ik.barrelY, ik.z), horseHeadingQuat(heading, frame));
    }
    const pos = (id: string): THREE.Vector3 => {
      const p = new THREE.Vector3();
      switch (id) {
        case 'root':
          return p.set(ik.x, ik.groundY + 0.03, ik.z);
        case 'body':
          return m.bodyGroup.getWorldPosition(p).add(_v.set(0, 0.42, 0));
        case 'spine':
          return m.bodyGroup.getWorldPosition(p);
        case 'neck':
          return m.neckGroup.getWorldPosition(p);
        case 'head':
          return m.headGroup.getWorldPosition(p);
        case 'ears':
          return m.earLeftGroup.getWorldPosition(p).lerp(m.earRightGroup.getWorldPosition(_v), 0.5).add(_v.set(0, 0.16, 0));
        case 'ear_L':
          return m.earLeftGroup.getWorldPosition(p);
        case 'ear_R':
          return m.earRightGroup.getWorldPosition(p);
        case 'tail':
          return m.tailGroup.getWorldPosition(p);
      }
      const [part, side] = id.split('_');
      const k = HOOF_IDS.findIndex((hoof) => hoof === 'hoof_' + side);
      const joints = m.getComputedJoints();
      const which = part === 'hoof' ? 'hoof' : part === 'fetlock' ? 'fetlock' :
        part === 'carpus' || part === 'hock' ? 'mid' : 'top';
      return p.copy(joints[which][k]).applyMatrix4(m.group.matrixWorld);
    };
    return HORSE_CONTROLS.filter((def) => !ik.rag || !/^(shoulder|carpus|hip|hock|fetlock)_/.test(def.id))
      .map((def) => ({ def, pos: pos(def.id), frame: frame.clone(), keyed: keyedCtl(def.id) }));
  }

  private lastControls: AnimGizmoControl[] | null = null;

  updateGizmo(humans: Map<string, AnimHumanSlot>, horses: Map<string, AnimHorseSlot>, camera: THREE.Camera, visible: boolean) {
    const move = this.drag?.move;
    this.destination.visible = !!move;
    if (move) this.destination.position.copy(move.target);
    this.lastControls = visible ? this.controlsFor(humans, horses) : null;
    this.gizmo.update(this.lastControls, this.session.animControl, camera, this.drag?.hit ?? null);
  }

  /* ───────── 3. Interaksi ───────── */

  /**
   * Klik kiri di viewport. Urutan: gizmo/pegangan aktor terpilih → badan aktor/kuda (pilih) → kosong.
   * `pickActor` disuplai stage (raycast badan). Mengembalikan true bila klik dikonsumsi.
   */
  pointerDown(
    e: PointerEvent,
    ndc: THREE.Vector2,
    camera: THREE.Camera,
    domEl: HTMLElement,
    pickActor: (ray: THREE.Raycaster) => string | null,
    allowEmptyDeselect: boolean
  ): boolean {
    _ray.setFromCamera(ndc, camera);
    const sel = this.session.animSel;
    if (this.drag) return true;
    const moving = sel && sel.rig !== 'train' && this.session.animMove;
    const clicked = moving ? pickActor(_ray) : null;
    const pair = moving && this.session.animProcedural ? this.movePair(sel.actorId) : null;
    const partner = !!clicked && (clicked === pair?.riderId || clicked === pair?.horseId);
    if (clicked && clicked !== sel?.actorId && !partner) {
      this.session.selectAnimActor(clicked);
      return true;
    }
    if (sel && sel.rig !== 'train' && this.lastControls && (sel.rig !== 'human' || this.framesActor === sel.actorId)) {
      const hit = this.gizmo.raycast(_ray);
      if (hit) {
        if (hit.kind === 'handle' && hit.control !== this.session.animControl) this.session.selectAnimControl(hit.control);
        this.beginDrag(hit, sel.actorId, sel.rig, camera, e.pointerId, ndc);
        if (this.drag) domEl.setPointerCapture(e.pointerId);
        return true;
      }
    }
    const actor = moving ? clicked : pickActor(_ray);
    if (actor) {
      if (moving && sel.rig !== 'train' && (actor === sel.actorId || partner) && (sel.rig === 'horse' || this.framesActor === sel.actorId)) {
        this.beginDrag({ kind: 'handle', control: 'root' }, sel.actorId, sel.rig, camera, e.pointerId, ndc);
        if (this.drag) domEl.setPointerCapture(e.pointerId);
        return true;
      }
      if (actor !== sel?.actorId) this.session.selectAnimActor(actor);
      return false; // biarkan stage tetap memproses (double-click = fokus kamera)
    }
    if (sel && allowEmptyDeselect) {
      if (this.session.animControl) this.session.selectAnimControl(null);
      else this.session.selectAnimActor(null);
    }
    return false;
  }

  private validDrag(d: DragState) {
    const s = this.session;
    return !s.playing && !s.sceneRec && s.studioMode === 'animate' && s.file.activeProjectId === d.projectId &&
      s.frame === d.playhead && s.animSel?.actorId === d.actorId && s.animControl === d.def.id &&
      d.bodyMove === s.animMove && (!d.bodyMove || !!d.move === s.animProcedural);
  }

  private beginDrag(hit: AnimGizmoHit, actorId: string, rig: 'human' | 'horse', camera: THREE.Camera, pointerId: number, ndc: THREE.Vector2) {
    const def = controlDef(rig, hit.control);
    const ctl = this.lastControls?.find((c) => c.def.id === hit.control);
    if (!def || !ctl) return;
    const all = this.session.animValues(actorId);
    const start: ChannelValues = {};
    for (const c of def.channels) start[chKey(def.id, c.id)] = all[chKey(def.id, c.id)] ?? 0;
    const camDir = camera.getWorldDirection(new THREE.Vector3());
    const center = ctl.pos.clone();
    const axisDir = new THREE.Vector3();
    let plane = new THREE.Plane().setFromNormalAndCoplanarPoint(camDir.clone().negate(), center);
    let startScalar = 0;
    if (hit.kind === 'axis') {
      this.gizmo.axisDir(hit.axis, ctl.frame, axisDir);
      startScalar = projectRayOnLine(_ray.ray, center, axisDir);
    } else if (hit.kind === 'ring') {
      this.gizmo.axisDir(hit.axis, ctl.frame, axisDir);
      plane = new THREE.Plane().setFromNormalAndCoplanarPoint(axisDir, center);
    }
    const startPt = new THREE.Vector3();
    if (!_ray.ray.intersectPlane(plane, startPt)) startPt.copy(center);
    let move: DragState['move'];
    let groundOffset: THREE.Vector2 | undefined;
    const s = this.session;
    if (s.animMove && s.animProcedural) {
      const pair = this.movePair(actorId);
      const horse = pair && this.horseState.get(pair.horseId);
      const blocked = s.animPreview?.frame === s.frame && s.animPreview.projectId === s.file.activeProjectId
        ? 'Simpan pratinjau dengan I atau pindah frame sebelum bergerak.'
        : [actorId, pair?.horseId, pair?.riderId].some((id) => id && s.animTrack(id)?.muted)
          ? 'Aktifkan track yang akan digerakkan terlebih dahulu.'
        : pair && (!horse?.model.group.visible || (pair.riderId && !pair.riderBase)) ? 'Tunggu hingga kuda dan penunggang tampil.'
        : horse?.base.rag ? 'Tunggu hingga kuda berdiri sebelum bergerak.' : '';
      if (blocked) {
        s.animNotice = blocked;
        s.notify();
        return;
      }
      if (pair && horse) {
        const { horseId, riderId, riderBase } = pair;
        const base = applyHorseAnim(horse.base, rootOnly(s.animValues(horseId)));
        let rider = null;
        if (riderId && riderBase) {
          const tr = s.animTrack(riderId);
          const wp = copyWorldPose(createWorldPose(), riderBase);
          if (tr) sampleBase('human', tr.takes, tr.poseKeys, s.project.actorAnim?.clips, s.exactFrame, wp, null, { wp: riderBase });
          transformWorldPose(wp, horseDelta(horse.base, base));
          wp.groundY += base.groundY - horse.base.groundY;
          rider = { id: riderId, start: wp, model: horse.model };
        }
        move = new ProceduralHorseMove(this.getTerrain(), horseId, base, s.animHorsePace, rider);
      } else {
        move = new ProceduralMove(this.getTerrain(), applyHumanAnim(this.selectedBase, rootOnly(start), createWorldPose()), s.animMovePace);
      }
      startPt.copy(move.target);
      if (hit.kind === 'handle') {
        // Proyeksikan kursor relatif terhadap kaki, agar menyeret dada tidak memindahkan tujuan ke cakrawala.
        const p = move.target.clone().project(camera);
        groundOffset = new THREE.Vector2(p.x - ndc.x, p.y - ndc.y);
        plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), move.target);
      }
    }
    this.drag = {
      pointerId,
      projectId: s.file.activeProjectId,
      playhead: s.frame,
      bodyMove: s.animMove,
      move,
      groundOffset,
      hit,
      actorId,
      def,
      // tanda cincin: dari definisi channel (sendi), kontrol kuda lama dari tabel HORSE_ROT_SIGN
      rotSign: (ch: string) => def.channels.find((c) => chKey(def.id, c.id) === ch)?.sign ?? (rig === 'horse' ? HORSE_ROT_SIGN[ch] : undefined) ?? 1,
      start,
      center,
      frame: ctl.frame.clone(),
      plane,
      startPt,
      axisDir,
      startScalar,
      accX: 0,
      accY: 0,
      first: true,
    };
  }

  pointerMove(ndc: THREE.Vector2, camera: THREE.Camera, dx: number, dy: number, pointerId: number): boolean {
    const d = this.drag;
    if (!d) {
      if (this.session.animSel && this.lastControls) {
        _ray.setFromCamera(ndc, camera);
        this.gizmo.setHover(this.gizmo.raycast(_ray));
      }
      return false;
    }
    if (d.pointerId !== pointerId) return true;
    if (!this.validDrag(d)) {
      this.drag = null;
      return true;
    }
    _ray.setFromCamera(d.groundOffset ? ndc.clone().add(d.groundOffset) : ndc, camera);
    if (d.move) {
      const p = new THREE.Vector3();
      if (d.hit.kind === 'axis') {
        p.copy(d.startPt).addScaledVector(d.axisDir, projectRayOnLine(_ray.ray, d.center, d.axisDir) - d.startScalar);
      } else if (!_ray.ray.intersectPlane(d.plane, p)) return true;
      d.move.aim(p.x, p.z, performance.now());
      return true;
    }
    const next: ChannelValues = {};
    const has = (ch: string) => ch in d.start;
    const { hit, def } = d;
    const id = def.id;

    if (hit.kind === 'axis') {
      const s = projectRayOnLine(_ray.ray, d.center, d.axisDir);
      const ch = chKey(id, 't' + hit.axis);
      if (has(ch)) next[ch] = d.start[ch] + (s - d.startScalar);
    } else if (hit.kind === 'ring') {
      const cur = new THREE.Vector3();
      if (_ray.ray.intersectPlane(d.plane, cur)) {
        const a = _v.subVectors(d.startPt, d.center);
        const b = _v2.subVectors(cur, d.center);
        if (a.lengthSq() > 1e-10 && b.lengthSq() > 1e-10) {
          const ang = Math.atan2(new THREE.Vector3().crossVectors(a, b).dot(d.axisDir), a.dot(b));
          const ch = chKey(id, 'r' + hit.axis);
          if (has(ch)) next[ch] = d.start[ch] + d.rotSign(ch) * ((ang * 180) / Math.PI);
        }
      }
    } else if (def.kind === 'rotate') {
      // Horizontal = toleh (Y) atau abduksi (Z), vertikal = tekuk (X).
      d.accX += dx;
      d.accY += dy;
      const yawCh = chKey(id, 'ry');
      const pitchCh = chKey(id, 'rx');
      const rollCh = chKey(id, 'rz');
      if (has(yawCh)) next[yawCh] = d.start[yawCh] + d.rotSign(yawCh) * d.accX * 0.45;
      if (has(pitchCh)) next[pitchCh] = d.start[pitchCh] + d.rotSign(pitchCh) * d.accY * 0.45;
      if (!has(yawCh) && has(rollCh)) next[rollCh] = d.start[rollCh] + d.rotSign(rollCh) * d.accX * 0.45;
    } else {
      // seret bola = geser bebas sejajar layar, dikonversi ke frame kontrol
      const cur = new THREE.Vector3();
      if (_ray.ray.intersectPlane(d.plane, cur)) {
        const delta = cur.sub(d.startPt).applyQuaternion(_q.copy(d.frame).invert());
        for (const ax of ['x', 'y', 'z'] as const) {
          const ch = chKey(id, 't' + ax);
          if (has(ch)) next[ch] = d.start[ch] + delta[ax];
        }
      }
    }
    for (const k in next) next[k] = +next[k].toFixed(4);
    if (Object.keys(next).length) {
      this.session.setAnimValues(d.actorId, next, { history: d.first });
      d.first = false;
    }
    return true;
  }

  pointerUp(e: PointerEvent): boolean {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return false;
    this.drag = null;
    if (d.move && e.type !== 'pointercancel' && this.validDrag(d) && d.move.finish()) {
      if (d.move instanceof ProceduralHorseMove) this.session.placeHorseMove(d.move, d.playhead);
      else this.session.placeProceduralMove(d.actorId, d.playhead, d.move.samples);
    }
    return true;
  }

  dispose() {
    this.destination.geometry.dispose();
    this.destination.material.dispose();
    this.gizmo.dispose();
  }
}

/** Skalar titik pada garis (origin + t·dir) yang paling dekat dengan sinar. */
function projectRayOnLine(ray: THREE.Ray, origin: THREE.Vector3, dir: THREE.Vector3): number {
  const w0 = _v.subVectors(origin, ray.origin);
  const a = dir.dot(dir);
  const b = dir.dot(ray.direction);
  const c = ray.direction.dot(ray.direction);
  const d = dir.dot(w0);
  const e = ray.direction.dot(w0);
  const den = a * c - b * b;
  if (Math.abs(den) < 1e-8) return 0;
  return (b * e - c * d) / den;
}
