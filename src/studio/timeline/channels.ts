/**
 * Kanal angka untuk Graph Editor. Kamera, gerak, dan look menyimpan key dengan cara berbeda, di sini ketiganya
 * menjadi bentuk yang sama: titik (frame, nilai) dan kurva di antaranya.
 */
import { controlDef, controlsOf, evalKeys, layerCh, upsertKey, type AnimInterp, type AnimKey } from '../anim/animRig';
import type { EvaluatedCameraPose } from '../cameraEval';
import { camKeysOf, makeCurve, type CamChannel, type ChannelCurves, type CurveSpec, type RigmoCamera } from '../rigmoFormat';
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
  remove(refs: PointRef[]): void;
}

export const find = (s: ChannelSource, r: PointRef) => {
  const ch = s.channels.find((c) => c.id === r.ch), i = ch ? ch.points.findIndex((p) => p.id === r.id) : -1;
  return ch && i >= 0 ? { ch, i, p: ch.points[i], next: ch.points[i + 1] as Point | undefined } : null;
};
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
    id: `p${a.toLowerCase()}`, label: `Posisi ${a}`, group: 'Posisi', track: 'transform', color: ['#F0565A', '#7FCB4C', '#4C93F0'][i], unit: 'm',
    // Kamera yang mengikuti aktor menyimpan jaraknya, bukan posisi dunianya.
    get: (k) => (k.aimMode === 'followActor' ? part(k, 'followOffset', i) : part(k, 'eye', i)),
    at: (p) => (p.aimMode === 'followActor' ? p.followOffset[i] : p.rawEye[i]),
  })),
  ...AX.map((a, i): CamDef => ({
    id: `r${a.toLowerCase()}`, label: ['Dongak (tilt)', 'Toleh (pan)', 'Miring (roll)'][i], group: 'Rotasi', track: 'transform',
    color: ['#FF8F7A', '#C3EE7A', '#7FC4FF'][i], unit: '°', wrap: i === 1,
    get: (k) => (k.aimMode === 'rotation' ? part(k, 'rot', i) : null), at: (p) => p.rot[i],
  })),
  ...AX.map((a, i): CamDef => ({
    id: `t${a.toLowerCase()}`, label: `Bidikan ${a}`, group: 'Titik bidik', track: 'transform', color: ['#B4625F', '#6E9455', '#5677A8'][i], unit: 'm',
    get: (k) => (k.aimMode === 'rotation' ? null : part(k, 'target', i)), at: (p) => (p.aimMode === 'point' ? p.rawTarget[i] : p.targetOffset[i]),
  })),
  { id: 'oyaw', label: 'Geser bingkai kiri kanan', group: 'Bingkai', track: 'transform', color: '#FF6FD8', unit: '°', curve: 'ry', get: (k) => (follows(k) ? ((k.aimYawOffset as number) ?? 0) : null), at: (p) => p.aimYawOffset },
  { id: 'opitch', label: 'Geser bingkai atas bawah', group: 'Bingkai', track: 'transform', color: '#9D7BFF', unit: '°', curve: 'rx', get: (k) => (follows(k) ? ((k.aimPitchOffset as number) ?? 0) : null), at: (p) => p.aimPitchOffset },
  plain('focal', 'Panjang lensa', 'Lensa', 'lens', '#C77DFF', 'mm', (p) => p.focal, 5, 260),
  plain('roll', 'Miring lensa', 'Lensa', 'lens', '#FF8FB1', '°', (p) => p.roll),
  plain('shake', 'Kekuatan', 'Guncangan', 'shake', '#E6A835', '', (p) => p.shake, 0, 1),
  plain('shakeFreq', 'Kecepatan', 'Guncangan', 'shake', '#B8864B', 'Hz', (p) => p.shakeFreq, 0),
  plain('focusDist', 'Jarak fokus', 'Fokus', 'optics', '#5AD1C8', 'm', (p) => p.resolvedFocusDist, 0.05),
  plain('aperture', 'Blur latar', 'Fokus', 'optics', '#9FB3C8', '', (p) => p.aperture, 0),
  plain('motionBlur', 'Blur gerak', 'Fokus', 'optics', '#D0D0D0', '', (p) => p.motionBlur, 0, 1),
  plain('exposure', 'Pencahayaan', 'Fokus', 'optics', '#F5E663', 'EV', (p) => p.exposure),
];
const camDef = Object.fromEntries(CAM_DEFS.map((d) => [d.id, d])) as Record<string, CamDef>;

export function cameraSource(session: RigmoSession, cam: RigmoCamera): ChannelSource {
  const keysOf = (t: CamChannel) => camKeysOf(cam, t) as unknown as CamKey[];
  const channels = CAM_DEFS.flatMap((d): Channel[] => {
    const all = keysOf(d.track), points: Point[] = [], curves: Channel['curves'] = [];
    all.forEach((k) => {
      let v = d.get(k), locked = false;
      if (v === null && d.group === 'Rotasi' && d.id !== 'rz' && k.aimMode === 'point') {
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
      for (const r of refs) session.setKeyChannelCurve(cam.id, camDef[r.ch].track, r.id, camDef[r.ch].curve ?? r.ch, curve);
    },
    add(ch, f, v) {
      const { track } = camDef[ch];
      session.seek(f);
      if (!session.hasKeyAtFrame(cam.id, track, f)) session.toggleChannelKeyAtPlayhead(cam.id, track);
      const k = keysOf(track).find((x) => x.frame === f);
      if (k) session.setKeyChannelValue(cam.id, track, k.id, ch, v);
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
    remove: (refs) => look.removeKeys(refs.map((r) => ({ id: r.ch as LookId, key: r.id }))),
  };
}
