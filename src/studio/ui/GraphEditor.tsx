/**
 * GraphEditor.tsx — Graph Editor nilai NYATA per kanal kamera (gaya Blender F-Curve).
 *
 *   • Kanal: Pos X/Y/Z, Rot X/Y/Z, Aim X/Y/Z, Focal, Roll, Shake, Freq, Focus, Aperture, Motion Blur, Exposure
 *   • Kurva digambar dari nilai key + kurva PER KANAL (`chCurves`) persis seperti evaluator; garis putus-putus = hasil akhir
 *     kamera (termasuk nilai turunan dari aktor / arah bidik)
 *   • Drag titik key = geser frame & nilai (Shift = kunci ke satu sumbu, Ctrl = nilai saja); drag gagang bezier = ubah kurva
 *     kanal itu saja; roda mouse = zoom vertikal, Alt/tengah-drag = geser vertikal, tombol Fit = muat semua
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CURVE_PRESETS,
  evalCurve,
  makeCurve,
  type BezierTuple,
  type CamChannel,
  type ChannelCurves,
  type CurveSpec,
  type RigmoCamera,
} from '../rigmoFormat';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import type { EvaluatedCameraPose } from '../cameraEval';
import type { InspectorTab } from './RightInspector';

type AnyKey = { id: string; frame: number; curve: CurveSpec; chCurves?: ChannelCurves } & Record<string, unknown>;

interface GDef {
  id: string;
  label: string;
  group: string;
  track: CamChannel;
  color: string;
  unit: string;
  wrap?: boolean;
  /** kunci kurva di `chCurves` bila berbeda dari id (offset framing memakai kurva rotasi) */
  curveCh?: string;
  get: (k: AnyKey) => number | null;
  ghost: (p: EvaluatedCameraPose) => number;
}

const AX = ['X', 'Y', 'Z'] as const;
const vec = (k: AnyKey, name: string, i: number) => ((k[name] as number[] | undefined) ?? [0, 0, 0])[i];
const mode = (k: AnyKey) => k.aimMode as string;

const DEFS: GDef[] = [
  ...AX.map<GDef>((a, i) => ({
    id: `p${a.toLowerCase()}`,
    label: `Pos ${a}`,
    group: 'Location',
    track: 'transform',
    color: ['#F0565A', '#7FCB4C', '#4C93F0'][i],
    unit: 'm',
    // Follow Rig: posisi = offset kamera terhadap objek yang diikuti
    get: (k) => (mode(k) === 'followActor' ? vec(k, 'followOffset', i) : vec(k, 'eye', i)),
    ghost: (p) => p.eye[i],
  })),
  ...AX.map<GDef>((a, i) => ({
    id: `r${a.toLowerCase()}`,
    label: ['Rot X (tilt)', 'Rot Y (pan)', 'Rot Z (roll)'][i],
    group: 'Rotation',
    track: 'transform',
    color: ['#FF8F7A', '#C3EE7A', '#7FC4FF'][i],
    unit: '°',
    wrap: i === 1,
    get: (k) => (mode(k) === 'rotation' ? vec(k, 'rot', i) : null),
    ghost: (p) => p.rot[i],
  })),
  ...AX.map<GDef>((a, i) => ({
    id: `t${a.toLowerCase()}`,
    label: `Aim ${a}`,
    group: 'Aim Target',
    track: 'transform',
    color: ['#B4625F', '#6E9455', '#5677A8'][i],
    unit: 'm',
    get: (k) => (mode(k) === 'rotation' ? null : vec(k, 'target', i)),
    ghost: (p) => p.target[i],
  })),
  {
    id: 'oyaw',
    label: 'Offset Yaw (kiri/kanan)',
    group: 'Framing Offset',
    track: 'transform',
    color: '#FF6FD8',
    unit: '°',
    curveCh: 'ry',
    get: (k) => (mode(k) === 'lookActor' || mode(k) === 'followActor' ? ((k.aimYawOffset as number | undefined) ?? 0) : null),
    ghost: (p) => p.aimYawOffset,
  },
  {
    id: 'opitch',
    label: 'Offset Pitch (atas/bawah)',
    group: 'Framing Offset',
    track: 'transform',
    color: '#9D7BFF',
    unit: '°',
    curveCh: 'rx',
    get: (k) => (mode(k) === 'lookActor' || mode(k) === 'followActor' ? ((k.aimPitchOffset as number | undefined) ?? 0) : null),
    ghost: (p) => p.aimPitchOffset,
  },
  { id: 'focal', label: 'Focal', group: 'Lens', track: 'lens', color: '#C77DFF', unit: 'mm', get: (k) => k.focal as number, ghost: (p) => p.focal },
  { id: 'roll', label: 'Dutch Roll', group: 'Lens', track: 'lens', color: '#FF8FB1', unit: '°', get: (k) => k.roll as number, ghost: (p) => p.roll },
  { id: 'shake', label: 'Shake Amp', group: 'Shake', track: 'shake', color: '#E6A835', unit: '', get: (k) => k.shake as number, ghost: (p) => p.shake },
  { id: 'shakeFreq', label: 'Shake Freq', group: 'Shake', track: 'shake', color: '#B8864B', unit: 'Hz', get: (k) => k.shakeFreq as number, ghost: (p) => p.shakeFreq },
  { id: 'focusDist', label: 'Focus Dist', group: 'Optics', track: 'optics', color: '#5AD1C8', unit: 'm', get: (k) => k.focusDist as number, ghost: (p) => p.resolvedFocusDist },
  { id: 'aperture', label: 'Aperture (blur↔f-stop)', group: 'Optics', track: 'optics', color: '#9FB3C8', unit: '', get: (k) => k.aperture as number, ghost: (p) => p.aperture },
  { id: 'motionBlur', label: 'Motion Blur', group: 'Optics', track: 'optics', color: '#D0D0D0', unit: '', get: (k) => k.motionBlur as number, ghost: (p) => p.motionBlur },
  { id: 'exposure', label: 'Exposure', group: 'Optics', track: 'optics', color: '#F5E663', unit: 'EV', get: (k) => k.exposure as number, ghost: (p) => p.exposure },
];
const DEF_BY_ID = Object.fromEntries(DEFS.map((d) => [d.id, d])) as Record<string, GDef>;
const GROUPS = [...new Set(DEFS.map((d) => d.group))];

const keysOf = (cam: RigmoCamera, t: CamChannel) =>
  (t === 'transform' ? cam.transformKeys : t === 'lens' ? cam.lensKeys : t === 'shake' ? cam.shakeKeys : cam.opticsKeys) as unknown as AnyKey[];
const curveOf = (k: AnyKey, ch: string) => k.chCurves?.[ch] ?? k.curve;
const cid = (d: GDef) => d.curveCh ?? d.id;
const shortest = (d: number) => ((((d % 360) + 540) % 360) - 180);

interface KeyPt {
  key: AnyKey;
  frame: number;
  v: number;
  /** nilai dihitung dari aktor/arah bidik (bukan disimpan di key) */
  derived?: boolean;
  /** nilai boleh di-drag vertikal */
  editable: boolean;
}
interface Built {
  def: GDef;
  pts: KeyPt[];
  /** segmen kurva [frame, nilai][] antar key berurutan yang sama-sama punya kanal ini */
  segs: Array<{ a: KeyPt; b: KeyPt; line: Array<[number, number]> }>;
  ghost: Array<[number, number]>;
  min: number;
  max: number;
}

const LS_VIS = 'rigmo.graph.visible';
const fmt = (v: number) => (!Number.isFinite(v) ? '–' : Math.abs(v) >= 100 ? v.toFixed(1) : v.toFixed(2));

function niceStep(range: number, target: number) {
  const raw = range / Math.max(1, target);
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

type Drag =
  | { kind: 'key'; def: GDef; key: AnyKey; x0: number; y0: number; f0: number; v0: number; lock: 'x' | 'y' | null; undo: boolean; norm: [number, number] | null; editable: boolean }
  | { kind: 'handle'; def: GDef; a: KeyPt; b: KeyPt; dv: number; which: 1 | 2; undo: boolean; norm: [number, number] | null }
  | { kind: 'pan'; y0: number; view: [number, number] };

export function GraphEditor({
  session,
  stage,
  cam,
  duration,
  onOpenInspectorTab,
  onFrameRange,
}: {
  session: RigmoSession;
  stage: RigmoStage;
  cam: RigmoCamera;
  duration: number;
  onOpenInspectorTab: (tab: InspectorTab) => void;
  /** zoom waktu timeline ke rentang frame */
  onFrameRange?: (f0: number, f1: number) => void;
}) {
  const [visible, setVisible] = useState<string[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(LS_VIS) ?? 'null');
      if (Array.isArray(v) && v.every((x) => typeof x === 'string' && DEF_BY_ID[x])) return v;
    } catch {
      /* abaikan */
    }
    return ['px', 'py', 'pz', 'rx', 'ry', 'rz', 'oyaw', 'opitch'];
  });
  const [normalize, setNormalize] = useState(false);
  const [showGhost, setShowGhost] = useState(true);
  const [view, setView] = useState<[number, number] | null>(null);
  const [selCh, setSelCh] = useState<string | null>(null);
  const [size, setSize] = useState({ w: 800, h: 160 });
  const boxRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const [, force] = useState(0);

  useEffect(() => {
    localStorage.setItem(LS_VIS, JSON.stringify(visible));
  }, [visible]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: Math.max(50, el.clientWidth), h: Math.max(60, el.clientHeight) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // reset zoom vertikal saat ganti kamera
  useEffect(() => setView(null), [cam.id]);

  const rev = session.editRev;
  const visKey = visible.join(',');
  const built = useMemo<Built[]>(() => {
    const out: Built[] = [];
    const nGhost = Math.max(40, Math.min(240, Math.round(size.w / 5)));
    const poses: EvaluatedCameraPose[] = [];
    if (showGhost) for (let i = 0; i <= nGhost; i++) poses.push(session.evalCameraAt(cam.id, (i / nGhost) * duration));
    for (const id of visible) {
      const def = DEF_BY_ID[id];
      const keys = keysOf(cam, def.track);
      const pts: KeyPt[] = [];
      let prev: KeyPt | null = null;
      let prevRaw = 0;
      const isRot = def.group === 'Rotation';
      for (const k of keys) {
        let raw = def.get(k);
        let derived = false;
        // Rot X/Y pada key non-rotasi: tampilkan arah pandang hasil (titik berongga) agar easing-nya tetap bisa diatur
        if (raw === null && isRot && def.id !== 'rz' && mode(k) === 'point') {
          raw = session.evalCameraAt(cam.id, k.frame).rot[def.id === 'rx' ? 0 : 1];
          derived = true;
        }
        if (raw === null || !Number.isFinite(raw)) {
          prev = null;
          continue;
        }
        let v = raw;
        // pan (Rot Y) dibuka-lilit agar tidak melompat 360° — evaluator juga memakai jalur terpendek
        if (def.wrap && prev) v = prev.v + shortest(raw - prevRaw);
        // nilai ditimpa otomatis: Focus Dist saat auto-focus (edit = matikan auto), Focal saat auto-zoom kamera
        if (def.id === 'focusDist' && k.autoFocus) derived = true;
        if (def.id === 'focal' && cam.autoZoom && ['lookActor', 'followActor'].includes(session.evalCameraAt(cam.id, k.frame).aimMode)) derived = true;
        const editable = !derived || mode(k) === 'point' || def.id === 'focusDist';
        const p: KeyPt = { key: k, frame: k.frame, v, derived, editable };
        pts.push(p);
        prev = p;
        prevRaw = raw;
      }
      const segs: Built['segs'] = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        // hanya bila berurutan langsung di track (tidak ada key tanpa kanal ini di antaranya)
        if (keys.indexOf(b.key) !== keys.indexOf(a.key) + 1) continue;
        const span = b.frame - a.frame;
        if (span <= 0) continue;
        const n = Math.max(2, Math.min(64, Math.round((span / duration) * size.w / 3)));
        const c = curveOf(a.key, cid(def));
        const line: Array<[number, number]> = [];
        for (let s = 0; s <= n; s++) {
          const u = s / n;
          line.push([a.frame + u * span, a.v + (b.v - a.v) * evalCurve(u, c)]);
        }
        segs.push({ a, b, line });
      }
      const ghost: Array<[number, number]> = poses.map((p, i) => [(i / nGhost) * duration, def.ghost(p)]);
      if (def.wrap && ghost.length) {
        for (let i = 1; i < ghost.length; i++) ghost[i][1] = ghost[i - 1][1] + shortest(ghost[i][1] - ghost[i - 1][1]);
        // sejajarkan lilitan ghost dengan key pertama
        if (pts.length) {
          const g0 = ghost.reduce((best, g) => (Math.abs(g[0] - pts[0].frame) < Math.abs(best[0] - pts[0].frame) ? g : best));
          const shift = Math.round((pts[0].v - g0[1]) / 360) * 360;
          for (const g of ghost) g[1] += shift;
        }
      }
      let min = Infinity;
      let max = -Infinity;
      const acc = (v: number) => {
        if (Number.isFinite(v)) {
          min = Math.min(min, v);
          max = Math.max(max, v);
        }
      };
      pts.forEach((p) => acc(p.v));
      segs.forEach((s) => s.line.forEach((l) => acc(l[1])));
      ghost.forEach((g) => acc(g[1]));
      if (!Number.isFinite(min)) {
        min = 0;
        max = 1;
      }
      if (max - min < 1e-3) {
        min -= 0.5;
        max += 0.5;
      }
      out.push({ def, pts, segs, ghost, min, max });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rev, cam, cam.id, visKey, showGhost, duration, size.w]);

  // rentang vertikal otomatis (gabungan kanal terlihat)
  const auto = useMemo<[number, number]>(() => {
    if (!built.length) return [0, 1];
    let lo = Math.min(...built.map((b) => b.min));
    let hi = Math.max(...built.map((b) => b.max));
    const pad = (hi - lo) * 0.08 || 1;
    lo -= pad;
    hi += pad;
    return [lo, hi];
  }, [built]);
  const vr: [number, number] = normalize ? [-0.08, 1.08] : view ?? auto;
  const { w, h } = size;
  const PADY = 8;
  const xOf = (f: number) => (f / duration) * w;
  const normOf = (b: { def: GDef }, frozen?: [number, number] | null): [number, number] => {
    if (frozen) return frozen;
    const bb = built.find((x) => x.def.id === b.def.id);
    return bb ? [bb.min, bb.max] : [0, 1];
  };
  const toPlot = (def: GDef, v: number, frozen?: [number, number] | null) => {
    if (!normalize) return v;
    const [a, b] = normOf({ def }, frozen);
    return (v - a) / (b - a || 1);
  };
  const fromPlot = (def: GDef, p: number, frozen?: [number, number] | null) => {
    if (!normalize) return p;
    const [a, b] = normOf({ def }, frozen);
    return a + p * (b - a);
  };
  const yOfP = (p: number) => PADY + (1 - (p - vr[0]) / (vr[1] - vr[0] || 1)) * (h - PADY * 2);
  const pOfY = (y: number) => vr[0] + (1 - (y - PADY) / Math.max(1, h - PADY * 2)) * (vr[1] - vr[0]);
  const yOf = (def: GDef, v: number, frozen?: [number, number] | null) => yOfP(toPlot(def, v, frozen));

  const local = (e: { clientX: number; clientY: number }) => {
    const r = boxRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const frameOfX = (x: number) => Math.max(0, Math.min(duration, Math.round((x / w) * duration)));

  // zoom vertikal roda mouse (listener non-pasif agar timeline tidak ikut scroll)
  const vrRef = useRef(vr);
  vrRef.current = vr;
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || normalize) return; // Ctrl+roda = zoom waktu milik timeline
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const [a, b] = vrRef.current;
      const t = 1 - (e.clientY - r.top - PADY) / Math.max(1, r.height - PADY * 2);
      const pivot = a + t * (b - a);
      const s = Math.exp(e.deltaY * 0.0015);
      setView([pivot - (pivot - a) * s, pivot + (b - pivot) * s]);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [normalize]);

  const selItem = session.selectedItem;
  const selKeyId = selItem?.kind === 'camKey' && selItem.cameraId === cam.id ? selItem.keyId : null;
  const selKey = selKeyId ? DEFS.map((d) => keysOf(cam, d.track).find((k) => k.id === selKeyId)).find(Boolean) ?? null : null;
  const selDef = selCh ? DEF_BY_ID[selCh] : null;

  /** tambah key (nilai hasil saat ini) di frame f untuk track-track ini — key yang sudah ada tidak disentuh */
  const insertKeys = (tracks: CamChannel[], f: number) => {
    session.seek(f);
    for (const t of tracks) if (!session.hasKeyAtFrame(cam.id, t, f)) session.toggleChannelKeyAtPlayhead(cam.id, t);
    stage.camManager.invalidatePaths();
  };

  const pickKey = (def: GDef, key: AnyKey) => {
    setSelCh(def.id);
    session.selectTimelineItem({ kind: 'camKey', cameraId: cam.id, channel: def.track, keyId: key.id });
  };

  const onMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const { x, y } = local(e);
    if (d.kind === 'pan') {
      const span = d.view[1] - d.view[0];
      const dp = ((y - d.y0) / Math.max(1, h - PADY * 2)) * span;
      setView([d.view[0] + dp, d.view[1] + dp]);
      return;
    }
    if (d.kind === 'key') {
      let dx = x - d.x0;
      let dy = y - d.y0;
      if (e.shiftKey) {
        if (!d.lock && Math.hypot(dx, dy) > 4) d.lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      } else d.lock = null;
      if (e.ctrlKey || d.lock === 'y') dx = 0;
      if (d.lock === 'x' || !d.editable) dy = 0;
      const nf = Math.max(0, Math.min(duration, Math.round(d.f0 + (dx / w) * duration)));
      const nv = fromPlot(d.def, pOfY(yOf(d.def, d.v0, d.norm) + dy), d.norm);
      if (!d.undo) {
        session.pushUndoSnapshot();
        d.undo = true;
      }
      if (nf !== d.key.frame) session.moveChannelKey(cam.id, d.def.track, d.key.id, nf);
      if (dy !== 0) session.setKeyChannelValue(cam.id, d.def.track, d.key.id, d.def.id, +nv.toFixed(4));
      stage.camManager.invalidatePaths();
      return;
    }
    // gagang bezier: koordinat → (u, progres) relatif segmen a→b
    const span = d.b.frame - d.a.frame;
    const dv = d.dv;
    const f = (x / w) * duration;
    const v = fromPlot(d.def, pOfY(y), d.norm);
    const u = Math.max(0, Math.min(1, (f - d.a.frame) / span));
    const p = Math.abs(dv) < 1e-6 ? 0 : Math.max(-1.5, Math.min(2.5, (v - d.a.v) / dv));
    const cur = curveOf(d.a.key, cid(d.def));
    const bz = [...cur.bezier] as BezierTuple;
    const flat = Math.abs(dv) < 1e-6;
    if (d.which === 1) {
      bz[0] = +u.toFixed(3);
      if (!flat) bz[1] = +p.toFixed(3);
    } else {
      bz[2] = +u.toFixed(3);
      if (!flat) bz[3] = +p.toFixed(3);
    }
    session.setKeyChannelCurve(cam.id, d.def.track, d.a.key.id, cid(d.def), { preset: 'custom', bezier: bz }, !d.undo);
    d.undo = true;
    stage.camManager.invalidatePaths();
  };

  const endDrag = (e: React.PointerEvent) => {
    if (dragRef.current) {
      dragRef.current = null;
      (e.target as Element).releasePointerCapture?.(e.pointerId);
      force((n) => n + 1);
    }
  };

  const ticks = useMemo(() => {
    if (normalize) return [0, 0.25, 0.5, 0.75, 1];
    const st = niceStep(vr[1] - vr[0], Math.max(2, Math.round(h / 34)));
    const out: number[] = [];
    for (let v = Math.ceil(vr[0] / st) * st; v <= vr[1]; v += st) out.push(+v.toFixed(6));
    return out;
  }, [vr, h, normalize]);

  /** rentang shot kamera: cut yang memuat playhead (bila milik kamera ini) / cut pertamanya / rentang semua key */
  const shotRange = (): [number, number] | null => {
    const cuts = [...session.cuts].sort((a, b) => a.frame - b.frame);
    const spans = cuts.map((c, i) => ({ c, f0: c.frame, f1: cuts[i + 1]?.frame ?? duration })).filter((x) => x.c.cameraId === cam.id);
    const atHead = spans.find((x) => session.frame >= x.f0 && session.frame < x.f1);
    if (atHead ?? spans[0]) {
      const s = atHead ?? spans[0];
      return [s.f0, s.f1];
    }
    const fr = DEFS.flatMap((d) => keysOf(cam, d.track).map((k) => k.frame));
    return fr.length ? [Math.min(...fr), Math.max(...fr)] : null;
  };

  const toggle = (id: string) => setVisible((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));
  const toggleGroup = (g: string) => {
    const ids = DEFS.filter((d) => d.group === g).map((d) => d.id);
    const allOn = ids.every((id) => visible.includes(id));
    setVisible((v) => (allOn ? v.filter((x) => !ids.includes(x)) : [...new Set([...v, ...ids])]));
  };
  const solo = (id: string) => setVisible([id]);

  // nilai key terpilih (untuk input angka presisi)
  // key milik track kanal terpilih (key terpilih, atau key track itu di frame yang sama)
  const pKey: AnyKey | null = selDef
    ? keysOf(cam, selDef.track).find((k) => k.id === selKeyId) ??
      (selKey ? keysOf(cam, selDef.track).find((k) => k.frame === selKey.frame) : undefined) ??
      null
    : null;
  const selValRaw = selDef && pKey ? selDef.get(pKey) : null;
  const selVal = typeof selValRaw === 'number' && Number.isFinite(selValRaw) ? selValRaw : null;
  const segCurve = selDef && pKey ? curveOf(pKey, cid(selDef)) : null;
  const hasOwnCurve = Boolean(selDef && pKey?.chCurves?.[cid(selDef)]);

  /** gagang bezier untuk segmen yang dimulai di key terpilih — semua kanal terlihat (atau hanya kanal terpilih) */
  const selFrame = selKey?.frame ?? null;
  const handleSets = selFrame !== null
    ? built
        .flatMap((b) => {
          // semua kanal (lintas track: lokasi, rotasi, lens, shake, optics) yang punya key di frame terpilih
          const seg = b.segs.find((sg) => sg.a.frame === selFrame);
          if (!seg) return [];
          const c = curveOf(seg.a.key, cid(b.def));
          if (c.preset === 'hold') return [];
          const dv = seg.b.v - seg.a.v;
          // segmen datar: gagang tetap ada & menempel ke key awal/akhir di atas garis (geser = atur timing kurva)
          const flat = Math.abs(dv) < 1e-6;
          return ([1, 2] as const).map((which) => {
            const bz = c.bezier;
            const u = which === 1 ? bz[0] : bz[2];
            const pp = which === 1 ? bz[1] : bz[3];
            const span = seg.b.frame - seg.a.frame;
            const anchor = which === 1 ? seg.a : seg.b;
            const anchorV = which === 1 ? seg.a.v : seg.a.v + dv;
            return {
              b,
              seg,
              dv,
              flat,
              which,
              x: xOf(seg.a.frame + u * span),
              y: yOf(b.def, seg.a.v + pp * dv),
              ax: xOf(anchor.frame),
              ay: yOf(b.def, anchorV),
            };
          });
        })
    : [];

  return (
    <div className="flex min-h-[150px] flex-1">
      {/* ── Daftar kanal ── (fokus ke input di panel sticky tidak boleh menggeser scroll timeline) */}
      <div
        onFocusCapture={(e) => {
          const sc = (e.currentTarget as HTMLElement).closest('.overflow-x-auto') as HTMLElement | null;
          if (!sc) return;
          const x = sc.scrollLeft;
          const y = sc.scrollTop;
          const keep = () => {
            sc.scrollLeft = x;
            sc.scrollTop = y;
          };
          keep();
          requestAnimationFrame(keep);
          setTimeout(keep, 30);
        }}
        className="sticky left-0 z-20 flex w-[232px] shrink-0 flex-col border-r border-[#161616] bg-[#252525] text-[11px]"
      >
        <div className="flex items-center gap-1 border-b border-[#1C1C1C] px-2 py-1">
          <span className="truncate font-medium text-[#E6E6E6]" title={cam.name}>
            {cam.name}
          </span>
          <span className="flex-1" />
          <button
            type="button"
            title="Zoom waktu ke shot kamera ini (rentang cut yang memakai kamera ini, atau rentang key-nya)"
            onClick={() => {
              const r = shotRange();
              if (r) onFrameRange?.(r[0], r[1]);
              setView(null);
            }}
            className="rounded-[3px] bg-[#333] px-1.5 py-[1px] text-[10px] text-[#DDD] hover:bg-[#4772B3]"
          >
            Shot
          </button>
          <button
            type="button"
            title="Muat semua kurva terlihat (Home)"
            onClick={() => setView(null)}
            className="rounded-[3px] bg-[#333] px-1.5 py-[1px] text-[10px] text-[#DDD] hover:bg-[#4772B3]"
          >
            Fit
          </button>
          <button
            type="button"
            title="Normalize: tiap kanal diskalakan 0..1 agar bentuk kurvanya bisa dibandingkan"
            onClick={() => setNormalize((v) => !v)}
            className={`rounded-[3px] px-1.5 py-[1px] text-[10px] ${normalize ? 'bg-[#4772B3] text-white' : 'bg-[#333] text-[#DDD] hover:bg-[#3D3D3D]'}`}
          >
            Norm
          </button>
          <button
            type="button"
            title="Garis putus-putus = hasil akhir kamera (termasuk nilai turunan dari aktor/bidikan)"
            onClick={() => setShowGhost((v) => !v)}
            className={`rounded-[3px] px-1.5 py-[1px] text-[10px] ${showGhost ? 'bg-[#4772B3] text-white' : 'bg-[#333] text-[#DDD] hover:bg-[#3D3D3D]'}`}
          >
            Hasil
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-1.5 py-1">
          {GROUPS.map((g) => {
            const ids = DEFS.filter((d) => d.group === g);
            const on = ids.filter((d) => visible.includes(d.id)).length;
            return (
              <div key={g} className="mb-0.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleGroup(g)}
                    className="flex flex-1 items-center gap-1 px-0.5 text-left text-[10px] uppercase tracking-wide text-[#8E8E8E] hover:text-white"
                  >
                    <span className="w-2.5">{on === ids.length ? '■' : on ? '◧' : '□'}</span>
                    {g}
                  </button>
                  <span className="font-mono text-[9px] text-[#6F6F6F]" title="jumlah key di track ini">
                    {keysOf(cam, ids[0].track).length}k
                  </span>
                  <button
                    type="button"
                    title={`Tambah key ${ids[0].track} di playhead (f${session.frame}) dengan nilai saat ini`}
                    onClick={() => insertKeys([ids[0].track], session.frame)}
                    className="rounded-[3px] bg-[#333] px-1 text-[9.5px] text-[#DDD] hover:bg-[#4772B3]"
                  >
                    +◆
                  </button>
                </div>
                <div className="flex flex-wrap gap-x-1 gap-y-0.5 pl-3">
                  {ids.map((d) => {
                    const isOn = visible.includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        title={`${d.label} — klik: tampil/sembunyi · klik ganda: solo`}
                        onClick={() => toggle(d.id)}
                        onDoubleClick={() => solo(d.id)}
                        className={`flex items-center gap-1 rounded-[3px] px-1 py-[1px] ${isOn ? 'bg-[#323232] text-[#EEE]' : 'text-[#6F6F6F] hover:text-[#BBB]'} ${selCh === d.id ? 'ring-1 ring-[#FFAF29]' : ''}`}
                      >
                        <span className="h-2 w-2 rounded-full" style={{ background: isOn ? d.color : '#444' }} />
                        {d.label.replace(/ \(.*\)/, '')}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* ── Key terpilih: nilai presisi & interpolasi kanal ── */}
        <div className="border-t border-[#1C1C1C] px-2 py-1.5 text-[10.5px] text-[#CFCFCF]">
          {selDef && pKey ? (
            <div className="space-y-1">
              <div className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full" style={{ background: selDef.color }} />
                <span className="font-medium">{selDef.label}</span>
                <span className="text-[#888]">@ {pKey.frame}f</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-9 text-[#999]">Nilai</span>
                {selVal === null ? (
                  <span className="text-[#888]">turunan (mode {String(pKey.aimMode)})</span>
                ) : (
                  <input
                    key={`${pKey.id}_${selDef.id}_${rev}`}
                    defaultValue={fmt(selVal)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    }}
                    onBlur={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v) && Math.abs(v - selVal) > 1e-6) {
                        session.setKeyChannelValue(cam.id, selDef.track, pKey.id, selDef.id, v, true);
                        stage.camManager.invalidatePaths();
                      }
                    }}
                    className="w-20 rounded-[3px] border border-[#3A3A3A] bg-[#1E1E1E] px-1 font-mono text-[10.5px] text-white"
                  />
                )}
                <span className="text-[#888]">{selDef.unit}</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-9 text-[#999]">Kurva</span>
                <select
                  value={hasOwnCurve ? (segCurve!.preset === 'custom' ? 'custom' : segCurve!.preset) : '__key'}
                  onChange={(e) => {
                    const id = e.target.value;
                    if (id === 'custom') return;
                    session.setKeyChannelCurve(cam.id, selDef.track, pKey.id, cid(selDef), id === '__key' ? null : makeCurve(id as Exclude<CurveSpec['preset'], 'custom'>), true);
                    stage.camManager.invalidatePaths();
                  }}
                  className="min-w-0 flex-1 rounded-[3px] border border-[#3A3A3A] bg-[#1E1E1E] px-1 text-[10.5px] text-white"
                >
                  <option value="__key">Ikut kurva key ({pKey.curve.preset})</option>
                  {CURVE_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                  <option value="custom">Custom (drag gagang)</option>
                </select>
              </div>
              <button type="button" onClick={() => onOpenInspectorTab('curve')} className="text-[10px] text-[#7FA7E6] hover:underline">
                Buka semua kurva key di Properties ▸ Curve
              </button>
            </div>
          ) : (
            <div className="text-[10px] leading-snug text-[#8E8E8E]">
              Klik titik = pilih (gagang muncul di semua kanal pada frame itu). Drag = geser frame & nilai (Shift kunci sumbu, Ctrl nilai saja). Double-click grafik / +◆ = tambah key.
              Roda = zoom vertikal, Alt-drag = geser.
            </div>
          )}
        </div>
      </div>

      {/* ── Kanvas grafik ── */}
      <div
        ref={boxRef}
        onPointerDown={(e) => {
          if (e.button === 1 || (e.button === 0 && e.altKey)) {
            e.preventDefault();
            (e.target as Element).setPointerCapture(e.pointerId);
            dragRef.current = { kind: 'pan', y0: local(e).y, view: [...vr] as [number, number] };
            if (!normalize && !view) setView([...vr] as [number, number]);
            return;
          }
          if (e.button === 0) {
            session.seek(frameOfX(local(e).x));
            setSelCh(null);
          }
        }}
        onPointerMove={onMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={(e) => {
          // double-click = tambah key di frame itu untuk semua track yang kanalnya sedang tampil (bukan di atas titik/gagang)
          const tag = (e.target as Element).tagName.toLowerCase();
          if (tag === 'circle' || tag === 'rect' || tag === 'input' || tag === 'button') return;
          const f = frameOfX(local(e).x);
          insertKeys([...new Set(built.map((b) => b.def.track))], f);
        }}
        className="relative flex-1 select-none overflow-hidden bg-[#1B1B1B]"
      >
        <svg width={w} height={h} className="absolute inset-0">
          {/* grid nilai */}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={0} x2={w} y1={yOfP(t)} y2={yOfP(t)} stroke={t === 0 && !normalize ? '#3A3A3A' : '#262626'} strokeWidth={1} />
              <text x={4} y={yOfP(t) - 2} fill="#666" fontSize={9} fontFamily="monospace">
                {normalize ? t.toFixed(2) : fmt(t)}
              </text>
            </g>
          ))}
          {/* batas shot */}
          {session.cuts.map((c) => (
            <line key={c.id} x1={xOf(c.frame)} x2={xOf(c.frame)} y1={0} y2={h} stroke={c.cameraId === cam.id ? '#4A4A4A' : '#2A2A2A'} strokeDasharray="3 3" />
          ))}

          {built.map((b) => {
            const { def } = b;
            const dim = selCh && selCh !== def.id ? 0.45 : 1;
            const pl = (arr: Array<[number, number]>) => arr.map(([f, v]) => `${xOf(f).toFixed(1)},${yOf(def, v).toFixed(1)}`).join(' ');
            return (
              <g key={def.id} opacity={dim}>
                {showGhost && <polyline points={pl(b.ghost)} fill="none" stroke={def.color} strokeWidth={1} strokeDasharray="2 3" opacity={0.55} />}
                {b.pts.length > 0 && (
                  <>
                    <line x1={0} x2={xOf(b.pts[0].frame)} y1={yOf(def, b.pts[0].v)} y2={yOf(def, b.pts[0].v)} stroke={def.color} strokeWidth={1} opacity={0.35} />
                    <line
                      x1={xOf(b.pts[b.pts.length - 1].frame)}
                      x2={w}
                      y1={yOf(def, b.pts[b.pts.length - 1].v)}
                      y2={yOf(def, b.pts[b.pts.length - 1].v)}
                      stroke={def.color}
                      strokeWidth={1}
                      opacity={0.35}
                    />
                  </>
                )}
                {b.segs.map((s) => (
                  <polyline
                    key={s.a.key.id}
                    points={pl(s.line)}
                    fill="none"
                    stroke={def.color}
                    strokeWidth={selCh === def.id && selKeyId === s.a.key.id ? 2.6 : 1.7}
                  />
                ))}
              </g>
            );
          })}

          {/* gagang bezier segmen terpilih (semua kanal terlihat) */}
          {handleSets.map((hp) => (
            <g key={`${hp.b.def.id}_${hp.which}`}>
              <line x1={hp.ax} y1={hp.ay} x2={hp.x} y2={hp.y} stroke={hp.b.def.color} strokeWidth={1} opacity={0.9} />
              <circle
                cx={hp.x}
                cy={hp.y}
                r={5}
                fill="#FFAF29"
                stroke={hp.b.def.color}
                strokeWidth={2}
                style={{ cursor: 'move' }}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.stopPropagation();
                  (e.target as Element).setPointerCapture(e.pointerId);
                  setSelCh(hp.b.def.id);
                  dragRef.current = {
                    kind: 'handle',
                    def: hp.b.def,
                    a: hp.seg.a,
                    b: hp.seg.b,
                    dv: hp.dv,
                    which: hp.which,
                    undo: false,
                    norm: normalize ? [hp.b.min, hp.b.max] : null,
                  };
                }}
              >
                <title>
                  Gagang easing {hp.b.def.label}
                  {hp.flat ? ' (nilai awal = akhir: geser kiri/kanan untuk timing kurva)' : ''} — drag untuk ubah percepatan
                </title>
              </circle>
            </g>
          ))}

          {/* titik key */}
          {built.map((b) =>
            b.pts.map((p) => {
              const chosen = selFrame !== null && p.frame === selFrame;
              const hold = curveOf(p.key, cid(b.def)).preset === 'hold';
              const cx = xOf(p.frame);
              const cy = yOf(b.def, p.v);
              const common = {
                fill: chosen ? '#FFAF29' : p.derived ? '#1B1B1B' : b.def.color,
                stroke: p.derived ? (chosen ? '#FFAF29' : b.def.color) : '#0E0E0E',
                strokeWidth: p.derived ? 2 : 1.3,
                style: { cursor: 'grab' } as React.CSSProperties,
                onPointerDown: (e: React.PointerEvent) => {
                  if (e.button !== 0) return;
                  e.stopPropagation();
                  (e.target as Element).setPointerCapture(e.pointerId);
                  pickKey(b.def, p.key);
                  session.seek(p.frame);
                  const { x, y } = local(e);
                  dragRef.current = {
                    kind: 'key',
                    def: b.def,
                    key: p.key,
                    x0: x,
                    y0: y,
                    f0: p.frame,
                    v0: p.v,
                    lock: null,
                    undo: false,
                    norm: normalize ? [b.min, b.max] : null,
                    editable: p.editable,
                  };
                },
              };
              return (
                <g key={`${b.def.id}_${p.key.id}`}>
                  {hold ? (
                    <rect x={cx - 4} y={cy - 4} width={8} height={8} {...common} />
                  ) : (
                    <circle cx={cx} cy={cy} r={chosen ? 5 : 4} {...common} />
                  )}
                  <title>
                    {b.def.label} @ {p.frame}f = {fmt(p.v)} {b.def.unit} ({curveOf(p.key, cid(b.def)).preset})
                  </title>
                </g>
              );
            }),
          )}

          {/* playhead */}
          <line x1={xOf(session.exactFrame)} x2={xOf(session.exactFrame)} y1={0} y2={h} stroke="#4772B3" strokeWidth={1.5} pointerEvents="none" />
        </svg>

        {built.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] text-[#777]">
            Pilih kanal di kiri untuk menampilkan kurvanya.
          </div>
        )}
        {built.length > 0 && built.every((b) => b.pts.length === 0) && (
          <div className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 rounded bg-black/40 px-2 py-0.5 text-[10px] text-[#AAA]">
            Kanal ini belum punya key di kamera ini (garis putus-putus = nilai hasil). Tambah key lewat Dope Sheet / tombol ◆.
          </div>
        )}
      </div>
    </div>
  );
}
