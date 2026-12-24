/**
 * Kanal angka untuk Graph Editor. Kamera, gerak, dan look menyimpan key dengan cara berbeda, di sini ketiganya
 * menjadi bentuk yang sama: titik (frame, nilai) dan kurva di antaranya.
 */
import { controlDef, controlsOf, evalKeys, layerCh, upsertKey, type AnimInterp, type AnimKey } from '../anim/animRig';
import type { EvaluatedCameraPose } from '../cameraEval';
import { camKeysOf, FOCAL, makeCurve, type BezierTuple, type CamChannel, type ChannelCurves, type CurveSpec, type RigmoCamera } from '../rigmoFormat';
import type { KeyRef, RigmoSession } from '../rigmoSession';
import { LOOK_PARAMS, type LookId, type NumberParam } from '../../look/params';
import { lookKeyAt } from '../../look/look';

export interface Point {
  id: string;
  f: number;
  v: number;
  /** Nilainya mengikuti aktor atau otomatis: hanya waktunya yang bisa digeser. */
  locked?: boolean;
  /** Penahan otomatis di tepi edit lokal. */
  pin?: boolean;
}
export interface Channel {
  id: string;
  label: string;
  group: string;
  color: string;
  unit: string;
  points: Point[];
  /** Kurva dari titik ke-i ke titik berikutnya. null = halus otomatis. */
  curves: Array<CurveSpec | null>;
  min?: number;
  max?: number;
}
export interface PointRef {
  ch: string;
  id: string;
}
export interface PointDrag {
  /** Geser dari posisi awal. `dv` per kanal, karena tinggi tiap kanal bisa berbeda. */
  move(df: number, dv: (ch: string) => number): void;
  /** Titik yang sama sesudah digeser. */
  refs(df: number): PointRef[];
}
export interface ChannelSource {
  channels: Channel[];
  /** Nilai sebenarnya kanal-kanal ini pada tiap frame. */
  sample(ids: string[], frames: number[]): number[][];
  drag(refs: PointRef[]): PointDrag;
  /** Kurva sesudah titik-titik ini. */
  setCurve(refs: PointRef[], curve: CurveSpec): void;
  add(ch: string, f: number, v: number): void;
  /** Titik baru tepat di kurva. Bentuknya tidak berubah, ruasnya hanya dibelah. */
  insert(ch: string, f: number): PointRef | null;
  remove(refs: PointRef[]): void;
}

export const find = (s: ChannelSource, r: PointRef) => {
  const ch = s.channels.find((c) => c.id === r.ch), i = ch ? ch.points.findIndex((p) => p.id === r.id) : -1;
  return ch && i >= 0 ? { ch, i, p: ch.points[i], next: ch.points[i + 1] as Point | undefined } : null;
};

/* ═══════════════ Bezier ═══════════════ */

const custom = (b: BezierTuple): CurveSpec => ({ preset: 'custom', bezier: b.map((v) => +v.toFixed(6)) as BezierTuple });
const THIRDS: BezierTuple = [1 / 3, 1 / 3, 2 / 3, 2 / 3];

/** Ruas sesudah titik ke-i sebagai bezier. Yang halus otomatis dihitung dari kemiringan di kedua ujungnya. null = tahan. */
export function bezierOf(source: ChannelSource, c: Channel, i: number): BezierTuple | null {
  const a = c.points[i], b = c.points[i + 1], curve = c.curves[i];
  if (!a || !b || curve?.preset === 'hold') return null;
  if (curve) return curve.preset === 'linear' || curve.preset === 'smoothPath' ? THIRDS : curve.bezier;
  const dv = b.v - a.v, span = b.f - a.f, h = span / 200;
  if (Math.abs(dv) < 1e-6) return [1 / 3, 0, 2 / 3, 1];
  const [[, up, , dn]] = source.sample([c.id], [a.f, a.f + h, b.f - 1e-3, b.f - h]);
  return [1 / 3, ((up - a.v) / h) * (span / 3) / dv, 2 / 3, 1 - ((b.v - dn) / h) * (span / 3) / dv];
}

/** Belah kurva di bagian waktu `t`. Dua potongannya disambung sama persis dengan asalnya. */
export function splitCurve(curve: CurveSpec, t: number): [CurveSpec, CurveSpec] {
  if (curve.preset === 'hold' || curve.preset === 'linear' || curve.preset === 'smoothPath') return [structuredClone(curve), structuredClone(curve)];
  const [x1, y1, x2, y2] = curve.bezier;
  let lo = 0, hi = 1;
  for (let n = 0; n < 40; n++) {
    const u = (lo + hi) / 2, w = 1 - u;
    if (3 * w * w * u * x1 + 3 * w * u * u * x2 + u ** 3 < t) lo = u;
    else hi = u;
  }
  const mix = (a: number, b: number) => a + (b - a) * lo;
  // Titik kendali kiri dan kanan, lalu dihitung ulang sebagai bagian 0..1 dari ruasnya masing-masing.
  const cut = (p1: number, p2: number) => {
    const a = mix(0, p1), m = mix(p1, p2), d = mix(p2, 1), b = mix(a, m), c = mix(m, d), s = mix(b, c), flat = (v: number) => (Math.abs(v) < 1e-6 ? 1 : v);
    return { left: [a / flat(s), Math.abs(s) < 1e-6 ? 1 : b / s], right: [Math.abs(1 - s) < 1e-6 ? 0 : (c - s) / (1 - s), Math.abs(1 - s) < 1e-6 ? 1 : (d - s) / (1 - s)] };
  };
  const x = cut(x1, x2), y = cut(y1, y2);
  return [custom([x.left[0], y.left[0], x.left[1], y.left[1]]), custom([x.right[0], y.right[0], x.right[1], y.right[1]])];
}

/** Gagang yang sudah dihapus menempel di titiknya sendiri, jadi tidak digambar. */
export const noHandle = (b: BezierTuple, side: 0 | 1) => (side ? b[2] === 1 && b[3] === 1 : b[0] === 0 && b[1] === 0);

/** Hapus atau kembalikan gagang titik-titik ini. `side` kosong = keduanya. */
export function setHandles(source: ChannelSource, refs: PointRef[], on: boolean, only?: 0 | 1) {
  for (const r of refs) {
    const at = find(source, r);
    for (const side of [0, 1] as const) {
      const i = at ? at.i - side : -1, bz = at && i >= 0 && (only === undefined || only === side) ? bezierOf(source, at.ch, i) : null;
      if (!at || !bz || noHandle(bz, side) !== on) continue;
      const end: [number, number] = on ? (side ? [2 / 3, 2 / 3] : [1 / 3, 1 / 3]) : side ? [1, 1] : [0, 0];
      source.setCurve([{ ch: r.ch, id: at.ch.points[i].id }], custom(side ? [bz[0], bz[1], ...end] : [...end, bz[2], bz[3]]));
      // Kedua sisi satu titik bisa ada di ruas yang berbeda, tapi titik berikutnya bisa berbagi ruas yang sama.
      at.ch.curves[i] = custom(side ? [bz[0], bz[1], ...end] : [...end, bz[2], bz[3]]);
    }
  }
}

/** Menyeret titik. Gagang yang dibentuk sendiri ikut bergeser utuh, jadi lengkung di sekitar titiknya tidak rusak. */
export function dragPoints(source: () => ChannelSource, refs: PointRef[]): PointDrag {
  const s = source(), drag = s.drag(refs), mine = new Set(refs.map((r) => `${r.ch}|${r.id}`));
  const held = refs.flatMap((r) => {
    const at = find(s, r);
    return at ? [at.i - 1, at.i].filter((i) => at.ch.curves[i]?.preset === 'custom' && at.ch.points[i + 1]).map((i) => {
      const a = at.ch.points[i], b = at.ch.points[i + 1], [x1, y1, x2, y2] = at.ch.curves[i]!.bezier, df = b.f - a.f, dv = b.v - a.v;
      return { ch: r.ch, a: a.id, b: b.id, moved: [mine.has(`${r.ch}|${a.id}`), mine.has(`${r.ch}|${b.id}`)], bz: [x1, y1, x2, y2] as BezierTuple, out: [x1 * df, y1 * dv], in: [(x2 - 1) * df, (y2 - 1) * dv] };
    }) : [];
  });
  return {
    move(df, dv) {
      drag.move(df, dv);
      if (!held.length) return;
      const now = source(), to = new Map(refs.map((r, i) => [`${r.ch}|${r.id}`, drag.refs(df)[i]?.id]));
      for (const h of held) {
        const id = (old: string, moved: boolean) => (moved ? to.get(`${h.ch}|${old}`) ?? old : old);
        const at = find(now, { ch: h.ch, id: id(h.a, h.moved[0]) }), b = at?.next;
        if (!at || !b || b.id !== id(h.b, h.moved[1])) continue;
        const span = b.f - at.p.f, rise = b.v - at.p.v, x = (v: number) => Math.max(0, Math.min(1, v)), flat = Math.abs(rise) < 1e-6;
        now.setCurve([{ ch: h.ch, id: at.p.id }], custom([x(h.out[0] / span), flat ? h.bz[1] : h.out[1] / rise, x(1 + h.in[0] / span), flat ? h.bz[3] : 1 + h.in[1] / rise]));
      }
    },
    refs: drag.refs,
  };
}

const shortest = (d: number) => ((((d % 360) + 540) % 360) - 180);
/** Sudut dibuka supaya kurva tidak melompat 360°. */
function unwrap(vs: number[], from?: number) {
  let prev = from;
  return vs.map((v) => (prev = prev === undefined ? v : prev + shortest(v - prev)));
}

/* ═══════════════ Kamera ═══════════════ */

type CamKey = { id: string; frame: number; curve: CurveSpec; chCurves?: ChannelCurves } & Record<string, unknown>;
interface CamDef {
  id: string;
  label: string;
  group: string;
  track: CamChannel;
  color: string;
  unit: string;
  /** Nama kurvanya bila berbeda dari id. */
  curve?: string;
  wrap?: boolean;
  min?: number;
  max?: number;
  get: (k: CamKey) => number | null;
  at: (p: EvaluatedCameraPose) => number;
}
const AX = ['X', 'Y', 'Z'] as const;
const part = (k: CamKey, name: string, i: number) => ((k[name] as number[] | undefined) ?? [0, 0, 0])[i];
const follows = (k: CamKey) => k.aimMode === 'followActor' || k.aimMode === 'lookActor';
const plain = (id: string, label: string, group: string, track: CamChannel, color: string, unit: string, at: CamDef['at'], min?: number, max?: number): CamDef =>
  ({ id, label, group, track, color, unit, at, min, max, get: (k) => (typeof k[id] === 'number' ? (k[id] as number) : null) });

const CAM_DEFS: CamDef[] = [
  ...AX.map((a, i): CamDef => ({
    id: `p${a.toLowerCase()}`, label: `Position ${a}`, group: 'Position', track: 'transform', color: ['#F0565A', '#7FCB4C', '#4C93F0'][i], unit: 'm',
    // Kamera yang mengikuti aktor menyimpan jaraknya, bukan posisi dunianya.
    get: (k) => (k.aimMode === 'followActor' ? part(k, 'followOffset', i) : part(k, 'eye', i)),
    at: (p) => (p.aimMode === 'followActor' ? p.followOffset[i] : p.rawEye[i]),
  })),
  ...AX.map((a, i): CamDef => ({
    id: `r${a.toLowerCase()}`, label: ['Tilt', 'Pan', 'Miring (roll)'][i], group: 'Rotation', track: 'transform',
    color: ['#FF8F7A', '#C3EE7A', '#7FC4FF'][i], unit: '°', wrap: i === 1,
    get: (k) => (k.aimMode === 'rotation' ? part(k, 'rot', i) : null), at: (p) => p.rot[i],
  })),
  ...AX.map((a, i): CamDef => ({
    id: `t${a.toLowerCase()}`, label: `Aim ${a}`, group: 'Aim Point', track: 'transform', color: ['#B4625F', '#6E9455', '#5677A8'][i], unit: 'm',
    get: (k) => (k.aimMode === 'rotation' ? null : part(k, 'target', i)), at: (p) => (p.aimMode === 'point' ? p.rawTarget[i] : p.targetOffset[i]),
  })),
  { id: 'oyaw', label: 'Framing Horizontal', group: 'Framing', track: 'transform', color: '#FF6FD8', unit: '°', curve: 'ry', get: (k) => (follows(k) ? ((k.aimYawOffset as number) ?? 0) : null), at: (p) => p.aimYawOffset },
  { id: 'opitch', label: 'Framing Vertical', group: 'Framing', track: 'transform', color: '#9D7BFF', unit: '°', curve: 'rx', get: (k) => (follows(k) ? ((k.aimPitchOffset as number) ?? 0) : null), at: (p) => p.aimPitchOffset },
  plain('focal', 'Focal Length', 'Lens', 'lens', '#C77DFF', 'mm', (p) => p.focal, FOCAL.min, FOCAL.max),
  plain('roll', 'Lens Roll', 'Lens', 'lens', '#FF8FB1', '°', (p) => p.roll),
  plain('shake', 'Strength', 'Shake', 'shake', '#E6A835', '', (p) => p.shake, 0, 1),
  plain('shakeFreq', 'Frequency', 'Shake', 'shake', '#B8864B', 'Hz', (p) => p.shakeFreq, 0),
  plain('focusDist', 'Focus Distance', 'Focus', 'optics', '#5AD1C8', 'm', (p) => p.resolvedFocusDist, 0.05),
  plain('aperture', 'Aperture', 'Focus', 'optics', '#9FB3C8', '', (p) => p.aperture, 0),
  plain('motionBlur', 'Motion Blur', 'Focus', 'optics', '#D0D0D0', '', (p) => p.motionBlur, 0, 1),
  plain('exposure', 'Exposure', 'Focus', 'optics', '#F5E663', 'EV', (p) => p.exposure),
];
/** Jalur halus (Smooth Path) menghitung sumbu-sumbu ini bersama, dan `lead` yang menentukan. `when` = kanal yang diatur. */
const TEAMS = [
  { lead: 'px', when: ['px', 'py', 'pz'], all: ['px', 'py', 'pz'] },
  { lead: 'tx', when: ['tx', 'ty', 'tz'], all: ['tx', 'ty', 'tz'] },
  { lead: 'tx', when: ['rx', 'ry'], all: ['rx', 'ry', 'tx', 'ty', 'tz'] },
];
const camDef = Object.fromEntries(CAM_DEFS.map((d) => [d.id, d])) as Record<string, CamDef>;

export function cameraSource(session: RigmoSession, cam: RigmoCamera): ChannelSource {
  const keysOf = (t: CamChannel) => camKeysOf(cam, t) as unknown as CamKey[];
  const channels = CAM_DEFS.flatMap((d): Channel[] => {
    const all = keysOf(d.track), points: Point[] = [], curves: Channel['curves'] = [];
    all.forEach((k) => {
      let v = d.get(k), locked = false;
      if (v === null && d.group === 'Rotation' && d.id !== 'rz' && k.aimMode === 'point') {
        // Bidikan titik: arah pandangnya hasil hitungan. Digeser = key ini berubah jadi rotasi bebas.
        v = d.at(session.evalCameraAt(cam.id, k.frame));
      }
      if (v === null || !Number.isFinite(v)) return;
      if (d.id === 'focusDist' && k.autoFocus) locked = false;
      if (d.id === 'focal' && cam.autoZoom && follows(session.evalCameraAt(cam.id, k.frame) as unknown as CamKey)) locked = true;
      points.push({ id: k.id, f: k.frame, v, locked });
      const c = k.chCurves?.[d.curve ?? d.id] ?? k.curve;
      curves.push(c.preset === 'smoothPath' && d.track === 'transform' ? null : c);
    });
    if (!points.length) return [];
    if (d.wrap) unwrap(points.map((p) => p.v)).forEach((v, i) => (points[i].v = v));
    return [{ id: d.id, label: d.label, group: d.group, color: d.color, unit: d.unit, points, curves, min: d.min, max: d.max }];
  });
  const key = (r: PointRef): KeyRef => ({ cameraId: cam.id, channel: camDef[r.ch].track, keyId: r.id });
  const self: ChannelSource = {
    channels,
    sample(ids, frames) {
      const poses = frames.map((f) => session.evalCameraAt(cam.id, f));
      return ids.map((id) => {
        const vs = poses.map(camDef[id].at);
        if (!camDef[id].wrap || !vs.length) return vs;
        // Sejajarkan lilitan sudut dengan titik terdekat.
        const out = unwrap(vs), pts = channels.find((c) => c.id === id)?.points ?? [];
        if (!pts.length) return out;
        const near = frames.reduce((b, f, i) => (Math.abs(f - pts[0].f) < Math.abs(frames[b] - pts[0].f) ? i : b), 0);
        const turn = Math.round((pts[0].v - out[near]) / 360) * 360;
        return out.map((v) => v + turn);
      });
    },
    drag(refs) {
      const start = refs.flatMap((r) => {
        const at = find(self, r);
        return at ? [{ r, f: at.p.f, v: at.p.v, locked: !!at.p.locked }] : [];
      });
      const items = [...new Map(start.map((s) => [`${camDef[s.r.ch].track}|${s.r.id}`, { ...key(s.r), origFrame: s.f }])).values()];
      return {
        move(df, dv) {
          session.moveKeysFromSnapshot(items, df);
          for (const s of start) {
            const d = dv(s.r.ch), def = camDef[s.r.ch];
            if (s.locked || d === 0) continue;
            const v = Math.max(def.min ?? -Infinity, Math.min(def.max ?? Infinity, s.v + d));
            session.setKeyChannelValue(cam.id, def.track, s.r.id, s.r.ch, +v.toFixed(4));
          }
        },
        refs: () => refs,
      };
    },
    setCurve(refs, curve) {
      const set = (r: PointRef, ch: string, c: CurveSpec) => session.setKeyChannelCurve(cam.id, camDef[r.ch].track, r.id, ch, c);
      for (const r of refs) {
        const name = camDef[r.ch].curve ?? r.ch, team = TEAMS.find((t) => t.when.includes(name)), key = camDef[r.ch].track === 'transform' ? keysOf('transform').find((k) => k.id === r.id) : undefined;
        const smooth = !!team && !!key && (key.chCurves?.[team.lead] ?? key.curve).preset === 'smoothPath';
        // Jalur halus dihitung untuk semua sumbunya sekaligus. Kalau satu sumbu diatur sendiri, yang lain dibekukan dulu
        // ke bentuknya sekarang.
        if (team && smooth !== (curve.preset === 'smoothPath')) for (const other of team.all) {
          if (other === name || refs.some((q) => q.id === r.id && (camDef[q.ch].curve ?? q.ch) === other)) continue;
          const c = channels.find((x) => x.id === other), i = c?.points.findIndex((p) => p.id === r.id) ?? -1, bz = c && i >= 0 && smooth ? bezierOf(self, c, i) : null;
          set(r, other, bz ? custom(bz) : curve);
        }
        set(r, name, curve);
      }
    },
    add(ch, f, v) {
      const { track } = camDef[ch];
      session.seek(f);
      if (!session.hasKeyAtFrame(cam.id, track, f)) session.insertChannelKeyAtPlayhead(cam.id, track);
      const k = keysOf(track).find((x) => x.frame === f);
      if (k) session.setKeyChannelValue(cam.id, track, k.id, ch, v);
    },
    insert(ch, f) {
      const { track } = camDef[ch], old = keysOf(track), a = [...old].reverse().find((k) => k.frame < f), b = old.find((k) => k.frame > f);
      session.seek(f);
      if (!session.hasKeyAtFrame(cam.id, track, f)) session.insertChannelKeyAtPlayhead(cam.id, track);
      const k = keysOf(track).find((x) => x.frame === f);
      if (!k) return null;
      if (a && b) {
        // Satu key kamera memuat semua kanal di treknya, jadi semua kurvanya dibelah di waktu yang sama.
        const t = (f - a.frame) / (b.frame - a.frame);
        [a.curve, k.curve] = splitCurve(a.curve, t);
        const own = Object.entries(a.chCurves ?? {}).flatMap(([id, c]) => (c ? [[id, splitCurve(c, t)] as const] : []));
        if (own.length) {
          a.chCurves = Object.fromEntries(own.map(([id, c]) => [id, c[0]]));
          k.chCurves = Object.fromEntries(own.map(([id, c]) => [id, c[1]]));
        }
        session.commit(false);
      }
      return { ch, id: k.id };
    },
    remove(refs) {
      session.setSelectedKeys(refs.map(key));
      session.deleteSelectedKeys();
    },
  };
  return self;
}

/* ═══════════════ Gerak aktor ═══════════════ */

const AXIS = { x: '#F0565A', y: '#7FCB4C', z: '#4C93F0' } as const;
const INTERP: Partial<Record<CurveSpec['preset'], AnimInterp>> = { linear: 'linear', hold: 'step', cubicOut: 'easeOut', cubicInOut: 'easeInOut' };
export const curveOfAnim = (k: AnimKey): CurveSpec | null =>
  k.i === 'bezier' && k.c ? { preset: 'custom', bezier: k.c }
    : k.i === 'linear' ? makeCurve('linear') : k.i === 'step' ? makeCurve('hold') : k.i === 'easeOut' ? makeCurve('cubicOut') : k.i === 'easeInOut' ? makeCurve('cubicInOut') : null;
/** Kurva umum menjadi interpolasi key gerak. `smoothPath` = halus otomatis. */
export function withCurve(k: AnimKey, curve: CurveSpec): AnimKey {
  const { i: _i, c: _c, ...rest } = k;
  if (curve.preset === 'smoothPath') return rest;
  const i = INTERP[curve.preset];
  return i ? { ...rest, i } : { ...rest, i: 'bezier', c: [...curve.bezier] };
}

export function motionSource(session: RigmoSession, actorId: string, control: string | null): ChannelSource {
  const track = session.animTrack(actorId), rig = session.animRigOf(actorId);
  const store = () => {
    const t = session.animTrack(actorId);
    return t ? layerCh(t, session.activeLayer(t)) : {};
  };
  const chans = track ? store() : {};
  const defs = rig ? (control ? [controlDef(rig, control)] : controlsOf(rig)).flatMap((c) => (c ? c.channels.map((d) => ({ c, d, id: `${c.id}.${d.id}` })) : [])) : [];
  const channels = defs.filter((x) => chans[x.id]?.length).map(({ c, d, id }): Channel => ({
    id, label: d.label, group: c.label, color: d.axis ? AXIS[d.axis] : '#E6A835', unit: d.unit === 'deg' ? '°' : 'm', min: d.lim?.[0], max: d.lim?.[1],
    points: chans[id].map((k) => ({ id: String(k.f), f: k.f, v: k.v, pin: k.pin })),
    curves: chans[id].map(curveOfAnim),
  }));
  const limit = (id: string, v: number) => {
    const c = channels.find((x) => x.id === id);
    return Math.max(c?.min ?? -Infinity, Math.min(c?.max ?? Infinity, v));
  };
  return {
    channels,
    sample: (ids, frames) => ids.map((id) => frames.map((f) => evalKeys(chans[id], f))),
    drag(refs) {
      const before = structuredClone(store()), dur = session.project.duration;
      const to = (f: number, df: number) => Math.max(0, Math.min(dur, f + df));
      return {
        move(df, dv) {
          const now = store();
          for (const id of new Set(refs.map((r) => r.ch))) {
            const picked = new Set(refs.filter((r) => r.ch === id).map((r) => Number(r.id)));
            const moved = before[id].filter((k) => picked.has(k.f)).map((k) => ({ ...k, pin: undefined, f: to(k.f, df), v: limit(id, k.v + dv(id)) }));
            const taken = new Set(moved.map((k) => k.f));
            now[id] = [...before[id].filter((k) => !picked.has(k.f) && !taken.has(k.f)), ...moved].sort((a, b) => a.f - b.f);
          }
          session.commit();
        },
        refs: (df) => refs.map((r) => ({ ch: r.ch, id: String(to(Number(r.id), df)) })),
      };
    },
    setCurve(refs, curve) {
      const now = store();
      for (const r of refs) if (now[r.ch]) now[r.ch] = now[r.ch].map((k) => (String(k.f) === r.id ? withCurve(k, curve) : k));
      session.commit();
    },
    add(ch, f, v) {
      const now = store();
      now[ch] = upsertKey(now[ch], f, limit(ch, v));
      session.commit();
    },
    insert(ch, f) {
      const now = store(), old = now[ch] ?? [], a = [...old].reverse().find((k) => k.f < f), b = old.find((k) => k.f > f), curve = a && b ? curveOfAnim(a) : null;
      const [left, right] = a && b && curve ? splitCurve(curve, (f - a.f) / (b.f - a.f)) : [null, null];
      now[ch] = upsertKey(old, f, evalKeys(old, f)).map((k) => (left && k.f === a!.f ? withCurve(k, left) : right && k.f === f ? withCurve(k, right) : k));
      session.commit();
      return { ch, id: String(f) };
    },
    remove(refs) {
      const now = store();
      for (const r of refs) {
        now[r.ch] = (now[r.ch] ?? []).filter((k) => String(k.f) !== r.id);
        if (!now[r.ch].length) delete now[r.ch];
      }
      session.commit();
    },
  };
}

/* ═══════════════ Look ═══════════════ */

const HUES = ['#F2C14E', '#5AD1C8', '#F0565A', '#7FC4FF', '#C77DFF', '#7FCB4C', '#FF8FB1', '#E6A835'];

export function lookSource(session: RigmoSession): ChannelSource {
  const { look } = session;
  const params = LOOK_PARAMS.filter((p): p is NumberParam => p.kind === 'number' && look.keys(p.id).length > 0);
  const channels = params.map((p, i): Channel => ({
    id: p.id, label: p.label, group: p.group, color: HUES[i % HUES.length], unit: p.unit ?? '', min: p.min, max: p.max,
    points: look.keys(p.id).map((k) => ({ id: k.id, f: k.f, v: k.v as number })),
    curves: look.keys(p.id).map((k) => k.curve),
  }));
  const now = (r: PointRef) => look.keys(r.ch as LookId).find((k) => k.id === r.id);
  return {
    channels,
    sample: (ids, frames) => ids.map((id) => frames.map((f) => lookKeyAt(id as LookId, look.keys(id as LookId), f) as number)),
    drag(refs) {
      const start = refs.flatMap((r) => {
        const k = now(r);
        return k ? [{ ch: r.ch as LookId, key: r.id, f: k.f, v: k.v as number }] : [];
      });
      return {
        move(df, dv) {
          look.moveKeys(start, df, dv);
        },
        refs: () => refs,
      };
    },
    setCurve: (refs, curve) => look.setCurve(refs.map((r) => ({ id: r.ch as LookId, key: r.id })), curve),
    add(ch, f, v) {
      look.putKey(ch as LookId, f, v);
      session.commit();
    },
    insert(ch, f) {
      const id = ch as LookId, old = look.keys(id), a = [...old].reverse().find((k) => k.f < f), b = old.find((k) => k.f > f);
      look.putKey(id, f, lookKeyAt(id, old, f));
      const made = look.keyAt(id, f);
      if (!made) return null;
      if (a && b) {
        const [left, right] = splitCurve(a.curve, (f - a.f) / (b.f - a.f));
        look.setCurve([{ id, key: a.id }], left);
        look.setCurve([{ id, key: made.id }], right);
      } else session.commit();
      return { ch, id: made.id };
    },
    remove: (refs) => look.removeKeys(refs.map((r) => ({ id: r.ch as LookId, key: r.id }))),
  };
}
