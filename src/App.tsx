import React, { useEffect, useRef, useState } from 'react';
import {
  Engine,
  Settings,
  Telemetry,
  ASPECTS,
  AspectKey,
  CameraPresetId,
  ClickFloorMode,
} from './sim/engine';
import type { LimbName, LimbSpec, HeadSpec } from './sim/rig';
import { PRESET_FILM_SCENES, Step } from './sim/director';
import { MAP_INFO, POINT_A, POINT_B } from './sim/world';
import { EXPRESSIONS, VISEMES, type Expression } from './sim/face';
import { DEFAULT_ACTION_CONFIG, type ActionConfig } from './sim/actionConfig';
import { MathStudyModal } from './components/MathStudyModal';
import { TimelineDock } from './studio/TimelineDock';

/* ───────────────────────── Blender / Ableton Tactile Scrub Field (Zero HTML Range Slop) ───────────────────────── */
function ScrubField(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  digits?: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  markerAt?: number;
}) {
  const { label, value, min, max, step = 0.01, unit = '', digits = 2, onChange, disabled, markerAt } = props;
  const barRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  const markerPct = markerAt !== undefined ? Math.max(0, Math.min(100, ((markerAt - min) / (max - min)) * 100)) : null;

  const updateFromClientX = (clientX: number) => {
    const el = barRef.current;
    if (!el || disabled) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const raw = min + ratio * (max - min);
    const snapped = Math.round(raw / step) * step;
    onChange(Math.max(min, Math.min(max, Number(snapped.toFixed(4)))));
  };

  return (
    <div
      ref={barRef}
      onPointerDown={(e) => {
        if (disabled) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        updateFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (dragging) updateFromClientX(e.clientX);
      }}
      onPointerUp={(e) => {
        if (dragging) {
          setDragging(false);
          if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
        }
      }}
      className={`relative flex h-[24px] items-center justify-between overflow-hidden border px-2 text-[11px] ${
        disabled
          ? 'pointer-events-none border-[#1E222B] bg-[#12151B] opacity-40'
          : dragging
            ? 'cursor-ew-resize border-[#FF5500] bg-[#171B24]'
            : 'cursor-ew-resize border-[#262B36] bg-[#161922] hover:border-[#3A4252]'
      }`}
    >
      {/* Solid value fill bar */}
      <div
        className={`pointer-events-none absolute bottom-0 left-0 top-0 ${
          dragging ? 'bg-[#FF5500]/30' : 'bg-[#262C3A]'
        }`}
        style={{ width: `${pct}%` }}
      />
      {markerPct !== null && (
        <div
          className="pointer-events-none absolute bottom-0 top-0 w-[1px] bg-[#FF5500]"
          style={{ left: `${markerPct}%` }}
        />
      )}
      <span className="pointer-events-none relative z-10 text-[#B4BCCB]">{label}</span>
      <span className="pointer-events-none relative z-10 font-mono text-[11px] text-[#F1F3F7]">
        {value.toFixed(digits)}
        {unit}
      </span>
    </div>
  );
}

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className="flex h-[24px] w-full cursor-pointer items-center justify-between border border-[#262B36] bg-[#161922] px-2 text-[11px] text-[#C4CBD8] hover:border-[#3A4252] hover:text-white"
    >
      <span>{label}</span>
      <span className={`font-mono text-[10px] font-semibold ${value ? 'text-[#FF5500]' : 'text-[#646D80]'}`}>
        {value ? 'ON' : 'OFF'}
      </span>
    </button>
  );
}

function SectionLabel({ text, right }: { text: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between pt-1">
      <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E778A]">{text}</span>
      {right}
    </div>
  );
}

/* ───────────────────────── State Override FK + IK ───────────────────────── */
type OvrKey = LimbName | 'head';
interface OvrUIState {
  on: boolean;
  mode: 'fk' | 'ik';
  a: number;
  b: number;
  c: number;
  tx: number;
  ty: number;
  tz: number;
  space: 'body' | 'world';
  footPitch: number;
  w: number;
}

const OVR_SHORT: Record<OvrKey, string> = {
  rightArm: 'R.ARM',
  leftArm: 'L.ARM',
  rightLeg: 'R.LEG',
  leftLeg: 'L.LEG',
  head: 'HEAD',
};

const makeDefaultOverrides = (): Record<OvrKey, OvrUIState> => ({
  rightArm: { on: false, mode: 'fk', a: 165, b: 22, c: 25, tx: -0.24, ty: 1.42, tz: 0.52, space: 'body', footPitch: 0, w: 1 },
  leftArm: { on: false, mode: 'fk', a: 95, b: 14, c: 20, tx: 0.24, ty: 1.38, tz: 0.56, space: 'body', footPitch: 0, w: 1 },
  rightLeg: { on: false, mode: 'fk', a: 80, b: 5, c: 8, tx: -0.12, ty: 0.38, tz: 0.48, space: 'body', footPitch: 12, w: 1 },
  leftLeg: { on: false, mode: 'fk', a: 70, b: 5, c: 75, tx: 0.12, ty: 0.35, tz: 0.42, space: 'body', footPitch: 0, w: 1 },
  head: { on: false, mode: 'fk', a: 38, b: 14, c: 0, tx: 0, ty: 1.5, tz: 6.0, space: 'world', footPitch: 0, w: 1 },
});

const ASPECT_KEYS = Object.keys(ASPECTS) as AspectKey[];

export default function App() {
  const hostRef = useRef<HTMLDivElement>(null);
  const engRef = useRef<Engine | null>(null);

  const [s, setS] = useState<Settings | null>(null);
  const [tel, setTel] = useState<Telemetry | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [tab, setTab] = useState<'motion' | 'rig' | 'camera' | 'director'>('motion');
  const [isStudyOpen, setIsStudyOpen] = useState(false);

  const [ovr, setOvr] = useState<Record<OvrKey, OvrUIState>>(makeDefaultOverrides);
  const [selOvr, setSelOvr] = useState<OvrKey>('rightArm');
  const [activePreset, setActivePreset] = useState<string>('none');
  const [faceExpr, setFaceExpr] = useState<Expression>('neutral');
  const [sayText, setSayText] = useState('Halo, apa kabar? Aku Jody!');

  const [selectedSceneId, setSelectedSceneId] = useState<string>(PRESET_FILM_SCENES[0].id);
  const [scriptText, setScriptText] = useState<string>(JSON.stringify(PRESET_FILM_SCENES[0].steps, null, 2));
  const [showJson, setShowJson] = useState(false);
  const [loop, setLoop] = useState(false);
  const [scriptErr, setScriptErr] = useState('');
  const [stepInfo, setStepInfo] = useState('');
  const [patrol, setPatrol] = useState(false);
  const [actCfg, setActCfg] = useState<ActionConfig>(DEFAULT_ACTION_CONFIG);

  const scriptRef = useRef(scriptText);
  useEffect(() => {
    scriptRef.current = scriptText;
  }, [scriptText]);

  useEffect(() => {
    if (!hostRef.current) return;
    const e = new Engine(hostRef.current);
    e.openTimeline = () => setTimelineOpen(true);
    // Default ke panggung Siang Cerah bergaya Toon agar siluet tinta karakter langsung kontras & hidup!
    e.set({ theme: 'light', showGaitGizmos: false, showWaypoints: false });
    engRef.current = e;

    e.director.onStep = (st, i) => setStepInfo(`STEP ${i + 1}: ${st.do.toUpperCase()}`);
    e.onWaypointAdded = (x, z) => {
      try {
        const cur = JSON.parse(scriptRef.current);
        const arr: Step[] = Array.isArray(cur) ? cur : [];
        const newStep: Step = { do: 'moveTo', x, z, speed: Number(e.settings.speed.toFixed(2)) };
        if (arr.length > 0 && arr[arr.length - 1].do === 'stop') {
          arr.splice(arr.length - 1, 0, newStep);
        } else {
          arr.push(newStep);
        }
        setScriptText(JSON.stringify(arr, null, 2));
        e.setPreviewSteps(arr);
        setScriptErr('');
      } catch {
        const fresh: Step[] = [{ do: 'moveTo', x, z, speed: Number(e.settings.speed.toFixed(2)) }];
        setScriptText(JSON.stringify(fresh, null, 2));
        e.setPreviewSteps(fresh);
      }
    };

    setS(e.getSettings());
    setTel(e.getTelemetry());

    const id = window.setInterval(() => {
      setTel(e.getTelemetry());
      setS((prev) => {
        const n = e.getSettings();
        return prev && JSON.stringify(prev) === JSON.stringify(n) ? prev : n;
      });
      if (!e.director.running) setStepInfo('');
    }, 80);

    return () => {
      clearInterval(id);
      e.dispose();
      engRef.current = null;
    };
  }, []);

  // Re-layout kanvas saat panel kanan dibuka/ditutup karena kanvas di-dock berdampingan (tidak ketutup panel)
  useEffect(() => {
    engRef.current?.layout();
  }, [inspectorOpen]);

  const upd = (p: Partial<Settings>) => {
    const e = engRef.current;
    if (!e) return;
    e.set(p);
    setS(e.getSettings());
  };

  const updAct = (patch: Partial<ActionConfig>) => {
    const e = engRef.current;
    if (!e) return;
    e.updateActionConfig(patch);
    setActCfg((prev) => ({ ...prev, ...patch }));
  };

  const exportBakedRagdollJson = () => {
    const e = engRef.current;
    if (!e) return;
    const clip = e.bakeRagdollAtCurrentSpot();
    const blob = new Blob([JSON.stringify(clip, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ragdoll-baked-24fps.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const pushOverrideToEngine = (key: OvrKey, st: OvrUIState) => {
    const e = engRef.current;
    if (!e) return;
    if (!st.on) {
      if (key === 'head') e.director.releaseHead();
      else e.director.releaseLimb(key);
      return;
    }
    if (key === 'head') {
      const spec: HeadSpec =
        st.mode === 'ik'
          ? { lookAt: [st.tx, st.ty, st.tz], weight: st.w }
          : { yaw: st.a, pitch: st.b, roll: st.c, weight: st.w };
      e.director.head(spec);
    } else {
      const spec: LimbSpec =
        st.mode === 'ik'
          ? { target: [st.tx, st.ty, st.tz], space: st.space, footPitch: st.footPitch, weight: st.w }
          : { pitch: st.a, abduct: st.b, flex: st.c, weight: st.w };
      e.director.limb(key, spec);
    }
  };

  const updateOvr = (key: OvrKey, patch: Partial<OvrUIState>) => {
    setActivePreset('custom');
    setOvr((prev) => {
      const nextItem = { ...prev[key], ...patch };
      pushOverrideToEngine(key, nextItem);
      return { ...prev, [key]: nextItem };
    });
  };

  const applyOverridePreset = (id: string) => {
    const e = engRef.current;
    if (!e) return;
    e.director.releaseAll(0.2);
    const fresh = makeDefaultOverrides();
    setActivePreset(id);
    if (id === 'none') {
      setOvr(fresh);
      return;
    }
    if (id === 'wave') {
      fresh.rightArm = { ...fresh.rightArm, on: true, mode: 'fk', a: 165, b: 24, c: 28, w: 1 };
      fresh.head = { ...fresh.head, on: true, mode: 'fk', a: -18, b: 10, c: 6, w: 1 };
      setSelOvr('rightArm');
    } else if (id === 'point_ik') {
      fresh.leftArm = { ...fresh.leftArm, on: true, mode: 'ik', tx: 0.22, ty: 1.4, tz: 0.58, space: 'body', w: 1 };
      fresh.head = { ...fresh.head, on: true, mode: 'fk', a: 12, b: 6, c: 0, w: 1 };
      setSelOvr('leftArm');
    } else if (id === 'celebrate') {
      fresh.leftArm = { ...fresh.leftArm, on: true, mode: 'fk', a: 168, b: 26, c: 18, w: 1 };
      fresh.rightArm = { ...fresh.rightArm, on: true, mode: 'fk', a: 168, b: 26, c: 18, w: 1 };
      setSelOvr('rightArm');
    } else if (id === 'kick') {
      fresh.rightLeg = { ...fresh.rightLeg, on: true, mode: 'fk', a: 82, b: 5, c: 8, w: 1 };
      setSelOvr('rightLeg');
    } else if (id === 'step_ik') {
      fresh.leftLeg = { ...fresh.leftLeg, on: true, mode: 'ik', tx: 0.14, ty: 0.42, tz: 0.42, space: 'body', footPitch: -6, w: 1 };
      setSelOvr('leftLeg');
    } else if (id === 'look_at') {
      fresh.head = { ...fresh.head, on: true, mode: 'ik', tx: 2.5, ty: 1.5, tz: 6.0, space: 'world', w: 1 };
      setSelOvr('head');
    }
    setOvr(fresh);
    setTimeout(() => {
      (Object.keys(fresh) as OvrKey[]).forEach((k) => {
        if (fresh[k].on) pushOverrideToEngine(k, fresh[k]);
      });
    }, 20);
  };

  const selectScene = (sceneId: string) => {
    const found = PRESET_FILM_SCENES.find((sc) => sc.id === sceneId);
    if (!found) return;
    setSelectedSceneId(sceneId);
    setScriptText(JSON.stringify(found.steps, null, 2));
    setScriptErr('');
    engRef.current?.setPreviewSteps(found.steps);
  };

  const runCurrentScript = () => {
    try {
      const parsed = JSON.parse(scriptText) as Step[];
      if (!Array.isArray(parsed)) throw new Error('JSON must be an array');
      setScriptErr('');
      setPatrol(false);
      engRef.current?.setPreviewSteps(parsed);
      engRef.current?.director.run(parsed, { loop });
    } catch (ex) {
      setScriptErr((ex as Error).message);
    }
  };

  const togglePatrol = () => {
    const e = engRef.current;
    if (!e) return;
    const sp = s?.speed ?? 2.0;
    if (patrol) {
      setPatrol(false);
      e.director.stop();
      return;
    }
    setPatrol(true);
    const steps: Step[] = [
      { do: 'moveTo', x: POINT_A.x, z: POINT_A.z, speed: sp },
      { do: 'wait', t: 0.4 },
      { do: 'moveTo', x: POINT_B.x, z: POINT_B.z, speed: sp },
      { do: 'wait', t: 0.4 },
    ];
    e.setPreviewSteps(steps);
    e.director.run(steps, { loop: true });
  };

  const curOvr = ovr[selOvr];
  const isLeg = selOvr.endsWith('Leg');
  const anyOvrActive = (Object.keys(ovr) as OvrKey[]).some((k) => ovr[k].on);
  const walkMax = tel?.walkMax ?? 2.66;

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-[#111318] text-[#E6E8EE]">
      {/* ═══════════════════════ 1. SOLID DOCKED TOP WORKSPACE BAR (36px, Zero Blur/Shadow) ═══════════════════════ */}
      <header className="flex h-9 shrink-0 items-center justify-between border-b border-[#242832] bg-[#111318] px-3">
        {/* Kiri: Identitas + Status Gait + Telemetri Inline */}
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 bg-[#FF5500]" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-white">STICKMAN RIG</span>
            <button aria-expanded={timelineOpen} onClick={() => setTimelineOpen(v => !v)} className="cursor-pointer border border-[#594131] bg-[#231c19] px-2 py-0.5 font-mono text-[10px] text-[#ffad82]">TIMELINE</button>
          </div>

          <div className="h-3.5 w-[1px] bg-[#242832]" />

          <span
            className={`px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
              tel?.actionState && tel.actionState !== 'grounded'
                ? 'bg-[#FF5500] text-white'
                : tel?.gait === 'run'
                  ? 'bg-[#FF5500] text-white'
                  : tel?.gait === 'walk'
                    ? 'bg-[#262C3A] text-white'
                    : 'bg-[#1A1E28] text-[#8A92A6]'
            }`}
          >
            {tel?.actionState && tel.actionState !== 'grounded'
              ? tel.actionLabel
              : `${tel?.gait ?? 'IDLE'}${tel?.flight ? ' / AIR' : ''}`}
          </span>

          {tel && (
            <div className="hidden items-center gap-3 font-mono text-[10px] text-[#8A92A6] lg:flex">
              <span>
                V <b className="font-normal text-white">{tel.speed.toFixed(2)}</b> m/s
              </span>
              <span>
                LEAN <b className="font-normal text-white">{tel.leanDeg.toFixed(1)}°</b>
              </span>
              <span>
                STRIDE <b className="font-normal text-white">{tel.stride.toFixed(2)}</b> m
              </span>
              <span>
                FALL <b className="font-normal text-white">{tel.actualFallDist.toFixed(2)}</b> m
              </span>
              {tel.lastLanding !== 'none' && (
                <span>
                  LAND <b className="font-normal text-[#FFAD82]">{tel.lastLanding.toUpperCase()}</b>
                </span>
              )}
              <span>
                ZONE <b className="font-normal text-[#C8CDD8]">{tel.zoneName}</b>
              </span>
              {stepInfo && <span className="text-[#FF5500]">{stepInfo}</span>}
            </div>
          )}
        </div>

        {/* Kanan: Kontrol Workspace Flat */}
        <div className="flex items-center gap-1 font-mono text-[10px]">
          <span className="mr-2 hidden text-[#6E778A] sm:inline">{tel?.fps ?? 60} FPS / 120HZ</span>

          <button
            onClick={() => setIsStudyOpen(true)}
            className="cursor-pointer border border-[#262B36] bg-[#161922] px-2.5 py-1 text-[#C4CBD8] hover:border-[#3E4658] hover:text-white"
          >
            MATH SPEC
          </button>

          <button
            onClick={() =>
              upd({
                showGaitGizmos: !s?.showGaitGizmos,
                showWaypoints: !s?.showGaitGizmos,
              })
            }
            className={`cursor-pointer border px-2.5 py-1 ${
              s?.showGaitGizmos
                ? 'border-[#FF5500] bg-[#FF5500] font-semibold text-white'
                : 'border-[#262B36] bg-[#161922] text-[#8A92A6] hover:text-white'
            }`}
          >
            GIZMOS
          </button>

          <button
            onClick={() => {
              setPatrol(false);
              setOvr(makeDefaultOverrides());
              setActivePreset('none');
              upd({ map: s?.map === 'town' ? 'arena' : 'town' });
            }}
            className="cursor-pointer border border-[#262B36] bg-[#161922] px-2.5 py-1 text-[#C4CBD8] hover:border-[#3E4658] hover:text-white"
          >
            MAP: {s ? MAP_INFO[s.map].label : ''}
          </button>

          <button
            onClick={() => upd({ theme: s?.theme === 'dark' ? 'light' : 'dark' })}
            className="cursor-pointer border border-[#262B36] bg-[#161922] px-2.5 py-1 text-[#C4CBD8] hover:border-[#3E4658] hover:text-white"
          >
            {s?.theme === 'dark' ? 'STAGE: DARK' : 'STAGE: LIGHT'}
          </button>

          <button
            onClick={() => {
              setPatrol(false);
              engRef.current?.resetCharacter();
              setOvr(makeDefaultOverrides());
              setActivePreset('none');
            }}
            className="cursor-pointer border border-[#262B36] bg-[#161922] px-2.5 py-1 text-[#C4CBD8] hover:border-[#3E4658] hover:text-white"
          >
            RESET
          </button>

          <button
            onClick={() => setInspectorOpen((v) => !v)}
            className="cursor-pointer border border-[#262B36] bg-[#1D212D] px-2.5 py-1 font-semibold text-white hover:border-[#3E4658]"
          >
            {inspectorOpen ? 'HIDE PANEL' : 'INSPECTOR'}
          </button>
        </div>
      </header>

      {/* ═══════════════════════ 2. DOCKED WORKSPACE: 3D VIEWPORT + INSPECTOR COLUMN ═══════════════════════ */}
      <div className="flex flex-1 overflow-hidden">
        {/* Kanvas 3D murni tanpa ditumpuki panel mengambang */}
        <div className="relative flex-1 overflow-hidden bg-black">
          <div ref={hostRef} className="absolute inset-0" />
        </div>

        {/* Kolom Inspector Kanan (288px Solid Dock) */}
        {inspectorOpen && s && (
          <aside className="flex w-[288px] shrink-0 flex-col border-l border-[#242832] bg-[#111318]">
            {/* Tab Bar */}
            <div className="grid grid-cols-4 border-b border-[#242832] bg-[#0D0F13] font-mono text-[10px]">
              {(
                [
                  { id: 'motion', label: 'MOTION' },
                  { id: 'rig', label: anyOvrActive ? 'RIG*' : 'RIG' },
                  { id: 'camera', label: 'CAMERA' },
                  { id: 'director', label: 'SCRIPT' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`cursor-pointer border-b-2 py-2 font-semibold ${
                    tab === t.id
                      ? 'border-[#FF5500] bg-[#151821] text-white'
                      : 'border-transparent text-[#70798C] hover:text-[#C4CBD8]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Isi Inspector */}
            <div className="flex-1 space-y-3 overflow-y-auto p-3" onPointerDownCapture={event => {
              if ((event.target as HTMLElement).closest('button,input,select,textarea') && window.sceneStudio) {
                window.sceneStudio.setMode('free');
              }
            }}>
              {/* ─────── TAB 1: MOTION ─────── */}
              {tab === 'motion' && (
                <>
                  <div className="space-y-1.5">
                    <SectionLabel
                      text="Body Velocity"
                      right={<span className="font-mono text-[10px] text-[#6E778A]">MAX WALK {walkMax.toFixed(2)}</span>}
                    />
                    <ScrubField
                      label="Speed"
                      value={s.speed}
                      min={0.2}
                      max={7.5}
                      step={0.05}
                      unit=" m/s"
                      markerAt={walkMax}
                      onChange={(v) => upd({ speed: v })}
                    />
                    <div className="grid grid-cols-4 gap-1 font-mono text-[10px]">
                      {[
                        { l: '1.1', v: 1.1 },
                        { l: '2.0', v: 2.0 },
                        { l: '2.65', v: 2.65 },
                        { l: '6.8', v: 6.8 },
                      ].map((p) => (
                        <button
                          key={p.l}
                          onClick={() => upd({ speed: p.v })}
                          className={`cursor-pointer border py-1 ${
                            Math.abs(s.speed - p.v) < 0.1
                              ? 'border-[#FF5500] bg-[#1F2430] font-semibold text-white'
                              : 'border-[#262B36] bg-[#161922] text-[#8A92A6] hover:text-white'
                          }`}
                        >
                          {p.l}
                        </button>
                      ))}
                    </div>
                    <ScrubField
                      label="Time Scale"
                      value={s.timeScale}
                      min={0.05}
                      max={2.0}
                      step={0.05}
                      unit="x"
                      onChange={(v) => upd({ timeScale: v })}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <SectionLabel text="Left-Click Terrain Action" />
                    <div className="grid grid-cols-3 gap-1 font-mono text-[10px]">
                      {(
                        [
                          { id: 'move', label: 'MOVE TO' },
                          { id: 'waypoint', label: '+POINT' },
                          { id: 'off', label: 'NONE' },
                        ] as Array<{ id: ClickFloorMode; label: string }>
                      ).map((m) => (
                        <button
                          key={m.id}
                          onClick={() => upd({ clickFloorMode: m.id })}
                          className={`cursor-pointer border py-1.5 ${
                            s.clickFloorMode === m.id
                              ? 'border-[#FF5500] bg-[#1F2430] font-semibold text-white'
                              : 'border-[#262B36] bg-[#161922] text-[#8A92A6] hover:text-white'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <SectionLabel text={s.map === 'town' ? 'Town Teleport' : 'Obstacle Teleport'} />
                    <div className="grid grid-cols-2 gap-1 text-[11px]">
                      {MAP_INFO[s.map].teleports.map((sp) => (
                        <button
                          key={sp.id}
                          onClick={() => {
                            setPatrol(false);
                            engRef.current?.teleportTo(sp.x, sp.z, sp.headingDeg, sp.y ?? 0);
                          }}
                          className="cursor-pointer truncate border border-[#262B36] bg-[#161922] px-2 py-1.5 text-left text-[#C4CBD8] hover:border-[#3E4658] hover:text-white"
                        >
                          {sp.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-1 pt-0.5 font-mono text-[10px]">
                      <button
                        onClick={togglePatrol}
                        className={`cursor-pointer border py-1.5 font-semibold ${
                          patrol
                            ? 'border-[#FF5500] bg-[#FF5500] text-white'
                            : 'border-[#262B36] bg-[#1A1E28] text-white hover:border-[#3E4658]'
                        }`}
                      >
                        {patrol ? 'STOP A-B' : 'PATROL A-B'}
                      </button>
                      <button
                        onClick={() => {
                          setPatrol(false);
                          engRef.current?.director.stop();
                        }}
                        className="cursor-pointer border border-[#262B36] bg-[#161922] py-1.5 text-[#C4CBD8] hover:border-[#3E4658] hover:text-white"
                      >
                        HALT
                      </button>
                    </div>
                    {s.map === 'arena' && (
                      <ToggleRow
                        label="Roaming NPCs (Push & Collision)"
                        value={s.arenaNpcs}
                        onChange={(v) => upd({ arenaNpcs: v })}
                      />
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <SectionLabel
                      text="Stunt, Fall & Ragdoll"
                      right={<span className="font-mono text-[10px] text-[#6E778A]">SPACE = JUMP</span>}
                    />
                    <div className="grid grid-cols-4 gap-1 font-mono text-[10px]">
                      <button
                        onClick={() => engRef.current?.triggerJump(0.65)}
                        className="cursor-pointer border border-[#FF5500] bg-[#1F2430] py-1.5 font-semibold text-white hover:bg-[#FF5500]"
                      >
                        JUMP
                      </button>
                      <button
                        onClick={() => engRef.current?.triggerShove()}
                        className="cursor-pointer border border-[#262B36] bg-[#161922] py-1.5 text-[#C4CBD8] hover:border-[#3E4658] hover:text-white"
                      >
                        SHOVE
                      </button>
                      <button
                        onClick={() => engRef.current?.triggerHitRagdoll(false)}
                        className="cursor-pointer border border-[#262B36] bg-[#161922] py-1.5 text-[#C4CBD8] hover:border-[#3E4658] hover:text-white"
                      >
                        RAGDOLL
                      </button>
                      <button
                        onClick={() => engRef.current?.triggerExplosion()}
                        className="cursor-pointer border border-[#262B36] bg-[#161922] py-1.5 text-[#C4CBD8] hover:border-[#3E4658] hover:text-white"
                      >
                        BLAST
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-1 font-mono text-[10px]">
                      <button
                        onClick={() => engRef.current?.triggerHighDropTest(2.2)}
                        className="cursor-pointer border border-[#262B36] bg-[#161922] py-1.5 text-[#C4CBD8] hover:border-[#3E4658] hover:text-white"
                        title="Jatuh 2.2m: Heavy Landing (diam) atau Parkour Roll (sambil lari)"
                      >
                        DROP 2.2M
                      </button>
                      <button
                        onClick={() => engRef.current?.triggerHighDropTest(4.2)}
                        className="cursor-pointer border border-[#262B36] bg-[#161922] py-1.5 text-[#C4CBD8] hover:border-[#3E4658] hover:text-white"
                        title="Jatuh 4.2m: melampaui ambang minimum ragdoll"
                      >
                        DROP 4.2M
                      </button>
                      <button
                        onClick={() => engRef.current?.triggerHitRagdoll(true)}
                        className="cursor-pointer border border-[#262B36] bg-[#161922] py-1.5 text-[#C4CBD8] hover:border-[#3E4658] hover:text-white"
                      >
                        FATAL
                      </button>
                      <button
                        onClick={() => engRef.current?.triggerRevive()}
                        className="cursor-pointer border border-[#262B36] bg-[#161922] py-1.5 text-[#C4CBD8] hover:border-[#3E4658] hover:text-white"
                      >
                        REVIVE
                      </button>
                    </div>
                    <button
                      onClick={exportBakedRagdollJson}
                      className="w-full cursor-pointer border border-[#594131] bg-[#231c19] py-1.5 font-mono text-[10px] font-semibold text-[#ffad82] hover:border-[#FF5500] hover:text-white"
                    >
                      BAKE RAGDOLL → EXPORT JSON (24 FPS)
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <SectionLabel text="Physics & Fall Thresholds" />
                    <ScrubField
                      label="Jump Max Vel"
                      value={actCfg.jumpMaxVelY}
                      min={1.6}
                      max={4.5}
                      step={0.05}
                      unit=" m/s"
                      onChange={(v) => updAct({ jumpMaxVelY: v })}
                    />
                    <ScrubField
                      label="Heavy Fall Min"
                      value={actCfg.heavyLandMinFall}
                      min={0.6}
                      max={4.0}
                      step={0.1}
                      unit=" m"
                      onChange={(v) => updAct({ heavyLandMinFall: v })}
                    />
                    <ScrubField
                      label="Ragdoll Fall Min"
                      value={actCfg.ragdollMinFall}
                      min={1.2}
                      max={8.0}
                      step={0.1}
                      unit=" m"
                      onChange={(v) => updAct({ ragdollMinFall: v })}
                    />
                    <ScrubField
                      label="Fatal Fall Min"
                      value={actCfg.fatalMinFall}
                      min={3.0}
                      max={15.0}
                      step={0.2}
                      unit=" m"
                      onChange={(v) => updAct({ fatalMinFall: v })}
                    />
                    <ScrubField
                      label="Stumble Impulse"
                      value={actCfg.stumbleImpulseMin}
                      min={0.5}
                      max={6.0}
                      step={0.1}
                      unit=" m/s"
                      onChange={(v) => updAct({ stumbleImpulseMin: v })}
                    />
                    <ScrubField
                      label="Ragdoll Impulse"
                      value={actCfg.ragdollImpulseMin}
                      min={2.0}
                      max={12.0}
                      step={0.1}
                      unit=" m/s"
                      onChange={(v) => updAct({ ragdollImpulseMin: v })}
                    />
                    <ScrubField
                      label="Revive Delay"
                      value={actCfg.autoReviveDelay}
                      min={0.1}
                      max={3.0}
                      step={0.05}
                      unit=" s"
                      onChange={(v) => updAct({ autoReviveDelay: v })}
                    />
                    <ToggleRow
                      label="Auto-Revive After Settle"
                      value={actCfg.autoRevive}
                      onChange={(v) => updAct({ autoRevive: v })}
                    />
                  </div>
                </>
              )}

              {/* ─────── TAB 2: RIG OVERRIDE ─────── */}
              {tab === 'rig' && (
                <>
                  <div className="space-y-1.5">
                    <SectionLabel text="Face · Expression" />
                    <div className="grid grid-cols-3 gap-1 font-mono text-[10px]">
                      {EXPRESSIONS.map((ex) => (
                        <button
                          key={ex}
                          onClick={() => {
                            setFaceExpr(ex);
                            engRef.current?.director.expression(ex);
                          }}
                          className={`cursor-pointer border py-1 ${
                            faceExpr === ex
                              ? 'border-[#FF5500] bg-[#1F2430] font-semibold text-white'
                              : 'border-[#262B36] bg-[#161922] text-[#8A92A6] hover:text-white'
                          }`}
                        >
                          {ex.toUpperCase()}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-1 font-mono text-[10px]">
                      {VISEMES.map((v) => (
                        <button
                          key={v}
                          onClick={() => engRef.current?.director.viseme(v)}
                          className="cursor-pointer border border-[#262B36] bg-[#161922] py-1 text-[#C4CBD8] hover:border-[#3E4658] hover:text-white"
                        >
                          {v === 'rest' ? '—' : v}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-1">
                      <input
                        value={sayText}
                        onChange={(e) => setSayText(e.target.value)}
                        className="min-w-0 flex-1 border border-[#262B36] bg-[#0D0F13] px-2 py-1 text-[11px] text-white outline-none focus:border-[#3E4658]"
                      />
                      <button
                        onClick={() => {
                          engRef.current?.director.viseme('rest', 0);
                          engRef.current?.director.say(sayText);
                        }}
                        className="cursor-pointer border border-[#FF5500] bg-[#FF5500] px-2.5 font-mono text-[10px] font-semibold text-white"
                      >
                        SAY
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <SectionLabel
                      text="Action Presets"
                      right={
                        anyOvrActive && (
                          <button
                            onClick={() => applyOverridePreset('none')}
                            className="cursor-pointer font-mono text-[10px] text-[#FF5500] hover:underline"
                          >
                            CLEAR
                          </button>
                        )
                      }
                    />
                    <div className="grid grid-cols-2 gap-1 text-[11px]">
                      {[
                        { id: 'wave', label: 'Wave Right' },
                        { id: 'point_ik', label: 'Point Forward (IK)' },
                        { id: 'celebrate', label: 'Arms Up' },
                        { id: 'kick', label: 'High Kick' },
                        { id: 'step_ik', label: 'Step Up (IK)' },
                        { id: 'look_at', label: 'LookAt Point' },
                      ].map((p) => (
                        <button
                          key={p.id}
                          onClick={() => applyOverridePreset(p.id)}
                          className={`cursor-pointer border px-2 py-1.5 text-left ${
                            activePreset === p.id
                              ? 'border-[#FF5500] bg-[#1F2430] font-medium text-white'
                              : 'border-[#262B36] bg-[#161922] text-[#C4CBD8] hover:border-[#3E4658]'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <SectionLabel text="Limb / Head Solver" />
                    <div className="grid grid-cols-5 gap-1 font-mono text-[10px]">
                      {(Object.keys(OVR_SHORT) as OvrKey[]).map((k) => (
                        <button
                          key={k}
                          onClick={() => setSelOvr(k)}
                          className={`cursor-pointer border py-1.5 ${
                            selOvr === k
                              ? 'border-[#FF5500] bg-[#1F2430] font-semibold text-white'
                              : 'border-[#262B36] bg-[#161922] text-[#8A92A6] hover:text-white'
                          }`}
                        >
                          {OVR_SHORT[k]}
                          {ovr[k].on ? '*' : ''}
                        </button>
                      ))}
                    </div>

                    <ToggleRow
                      label={`Override ${OVR_SHORT[selOvr]}`}
                      value={curOvr.on}
                      onChange={(v) => updateOvr(selOvr, { on: v })}
                    />

                    <div className="grid grid-cols-2 gap-1 font-mono text-[10px]">
                      <button
                        onClick={() => updateOvr(selOvr, { on: true, mode: 'fk' })}
                        className={`cursor-pointer border py-1 ${
                          curOvr.mode === 'fk'
                            ? 'border-[#3E4658] bg-[#222734] font-semibold text-white'
                            : 'border-[#262B36] bg-[#14171F] text-[#7A8294]'
                        }`}
                      >
                        {selOvr === 'head' ? 'EULER' : 'FK ANGLES'}
                      </button>
                      <button
                        onClick={() => updateOvr(selOvr, { on: true, mode: 'ik' })}
                        className={`cursor-pointer border py-1 ${
                          curOvr.mode === 'ik'
                            ? 'border-[#3E4658] bg-[#222734] font-semibold text-white'
                            : 'border-[#262B36] bg-[#14171F] text-[#7A8294]'
                        }`}
                      >
                        {selOvr === 'head' ? 'LOOK AT' : 'IK TARGET'}
                      </button>
                    </div>

                    {curOvr.mode === 'fk' ? (
                      <div className="space-y-1.5 pt-0.5">
                        <ScrubField
                          label={selOvr === 'head' ? 'Yaw' : 'Pitch'}
                          value={curOvr.a}
                          min={selOvr === 'head' ? -110 : -60}
                          max={selOvr === 'head' ? 110 : isLeg ? 120 : 180}
                          step={1}
                          digits={0}
                          unit="°"
                          onChange={(v) => updateOvr(selOvr, { on: true, a: v })}
                        />
                        <ScrubField
                          label={selOvr === 'head' ? 'Pitch' : 'Abduct'}
                          value={curOvr.b}
                          min={selOvr === 'head' ? -55 : -15}
                          max={selOvr === 'head' ? 55 : 90}
                          step={1}
                          digits={0}
                          unit="°"
                          onChange={(v) => updateOvr(selOvr, { on: true, b: v })}
                        />
                        <ScrubField
                          label={selOvr === 'head' ? 'Roll' : isLeg ? 'Knee Flex' : 'Elbow Flex'}
                          value={curOvr.c}
                          min={selOvr === 'head' ? -40 : 0}
                          max={selOvr === 'head' ? 40 : 145}
                          step={1}
                          digits={0}
                          unit="°"
                          onChange={(v) => updateOvr(selOvr, { on: true, c: v })}
                        />
                      </div>
                    ) : (
                      <div className="space-y-1.5 pt-0.5">
                        {selOvr !== 'head' && (
                          <div className="flex h-[24px] items-center justify-between border border-[#262B36] bg-[#161922] px-2 text-[11px]">
                            <span className="text-[#B4BCCB]">Space</span>
                            <select
                              value={curOvr.space}
                              onChange={(e) =>
                                updateOvr(selOvr, { on: true, space: e.target.value as 'body' | 'world' })
                              }
                              className="bg-transparent font-mono text-[10px] text-white outline-none"
                            >
                              <option value="body" className="bg-[#111318]">
                                BODY
                              </option>
                              <option value="world" className="bg-[#111318]">
                                WORLD
                              </option>
                            </select>
                          </div>
                        )}
                        <ScrubField
                          label="Target X"
                          value={curOvr.tx}
                          min={selOvr === 'head' || curOvr.space === 'world' ? -12 : -0.75}
                          max={selOvr === 'head' || curOvr.space === 'world' ? 12 : 0.75}
                          step={0.02}
                          unit=" m"
                          onChange={(v) => updateOvr(selOvr, { on: true, tx: v })}
                        />
                        <ScrubField
                          label="Target Y"
                          value={curOvr.ty}
                          min={0}
                          max={selOvr === 'head' ? 4.0 : isLeg ? 0.95 : 1.95}
                          step={0.02}
                          unit=" m"
                          onChange={(v) => updateOvr(selOvr, { on: true, ty: v })}
                        />
                        <ScrubField
                          label="Target Z"
                          value={curOvr.tz}
                          min={selOvr === 'head' || curOvr.space === 'world' ? -12 : -0.55}
                          max={selOvr === 'head' || curOvr.space === 'world' ? 12 : 0.75}
                          step={0.02}
                          unit=" m"
                          onChange={(v) => updateOvr(selOvr, { on: true, tz: v })}
                        />
                        {isLeg && (
                          <ScrubField
                            label="Foot Pitch"
                            value={curOvr.footPitch}
                            min={-35}
                            max={35}
                            step={1}
                            digits={0}
                            unit="°"
                            onChange={(v) => updateOvr(selOvr, { on: true, footPitch: v })}
                          />
                        )}
                      </div>
                    )}

                    <ScrubField
                      label="Weight"
                      value={curOvr.w}
                      min={0}
                      max={1}
                      step={0.02}
                      onChange={(v) => updateOvr(selOvr, { w: v })}
                    />

                    <div className="border border-[#20242E] bg-[#0D0F13] px-2 py-1.5 font-mono text-[10px] text-[#8A92A6]">
                      {tel?.reactionSummary}
                    </div>
                  </div>
                </>
              )}

              {/* ─────── TAB 3: CAMERA & GPU OPTICS ─────── */}
              {tab === 'camera' && (
                <>
                  <div className="space-y-1.5">
                    <SectionLabel text="Camera Angles" />
                    <div className="grid grid-cols-2 gap-1 font-mono text-[10px]">
                      {(
                        [
                          { id: 'moba', label: 'MOBA 35MM' },
                          { id: 'side', label: 'SIDE PROFILE' },
                          { id: 'cinema85', label: '85MM BOKEH' },
                          { id: 'orthoTop', label: 'ORTHO TOP' },
                        ] as Array<{ id: CameraPresetId; label: string }>
                      ).map((p) => (
                        <button
                          key={p.id}
                          onClick={() => {
                            engRef.current?.applyCameraPreset(p.id);
                            setS(engRef.current ? engRef.current.getSettings() : null);
                          }}
                          className="cursor-pointer border border-[#262B36] bg-[#161922] py-1.5 text-[#C4CBD8] hover:border-[#3E4658] hover:text-white"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>

                    <ToggleRow label="Follow Character" value={s.follow} onChange={(v) => upd({ follow: v })} />
                    {!s.follow && (
                      <div className="border border-[#262B36] bg-[#161922] px-2 py-1.5 font-mono text-[10px] leading-relaxed text-[#8A92A6]">
                        <span className="font-semibold text-[#C4CBD8]">SPECTATOR</span> · WASD terbang · SHIFT cepat · SPACE/E naik · Q turun ·
                        RMB drag menoleh · scroll = kecepatan · tembus dinding
                      </div>
                    )}

                    <div className="flex h-[24px] items-center justify-between border border-[#262B36] bg-[#161922] px-2 text-[11px]">
                      <span className="text-[#B4BCCB]">Projection</span>
                      <select
                        value={s.projection}
                        onChange={(e) => upd({ projection: e.target.value as Settings['projection'] })}
                        className="bg-transparent font-mono text-[10px] text-white outline-none"
                      >
                        <option value="perspective" className="bg-[#111318]">
                          PERSPECTIVE
                        </option>
                        <option value="orthographic" className="bg-[#111318]">
                          ORTHOGRAPHIC
                        </option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <SectionLabel text="35mm Lens Coupled" />
                    <ScrubField
                      label="Focal Length"
                      value={s.focal}
                      min={12}
                      max={240}
                      step={1}
                      digits={0}
                      unit=" mm"
                      onChange={(v) => upd({ focal: v })}
                    />
                    <ScrubField
                      label="Vertical FOV"
                      value={s.fov}
                      min={6}
                      max={95}
                      step={0.5}
                      digits={1}
                      unit="°"
                      onChange={(v) => upd({ fov: v })}
                    />
                    <ScrubField
                      label="Distance"
                      value={s.distance}
                      min={1.2}
                      max={80}
                      step={0.1}
                      digits={1}
                      unit=" m"
                      onChange={(v) => upd({ distance: v })}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <SectionLabel text="GPU Depth of Field & Shutter" />
                    <ToggleRow label="Auto-Focus" value={s.autoFocus} onChange={(v) => upd({ autoFocus: v })} />
                    <ToggleRow
                      label="Focus Plane Guide"
                      value={s.showFocusPlane}
                      onChange={(v) => upd({ showFocusPlane: v })}
                    />
                    <ScrubField
                      label="Focus Distance"
                      value={s.focusDist}
                      min={0.8}
                      max={80}
                      step={0.1}
                      digits={1}
                      unit=" m"
                      disabled={s.autoFocus}
                      onChange={(v) => upd({ focusDist: v })}
                    />
                    <ScrubField
                      label="Aperture"
                      value={s.aperture}
                      min={0}
                      max={100}
                      step={1}
                      digits={0}
                      onChange={(v) => upd({ aperture: v })}
                    />
                    <ScrubField
                      label="Motion Blur"
                      value={s.motionBlur}
                      min={0}
                      max={1}
                      step={0.01}
                      onChange={(v) => upd({ motionBlur: v })}
                    />
                    <ScrubField
                      label="Exposure"
                      value={s.exposure}
                      min={-2.5}
                      max={2.5}
                      step={0.05}
                      unit=" EV"
                      onChange={(v) => upd({ exposure: v })}
                    />
                    <ScrubField
                      label="Roll"
                      value={s.roll}
                      min={-45}
                      max={45}
                      step={0.5}
                      digits={1}
                      unit="°"
                      onChange={(v) => upd({ roll: v })}
                    />
                    <ScrubField
                      label="Shake"
                      value={s.shake}
                      min={0}
                      max={1}
                      step={0.01}
                      onChange={(v) => upd({ shake: v })}
                    />
                    <ScrubField
                      label="Smoothing"
                      value={s.smoothing}
                      min={0}
                      max={1}
                      step={0.01}
                      onChange={(v) => upd({ smoothing: v })}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <SectionLabel text="Clip & Cinema Gate" />
                    <div className="grid grid-cols-2 gap-1">
                      <ScrubField
                        label="Near"
                        value={s.near}
                        min={0.05}
                        max={5}
                        step={0.05}
                        unit="m"
                        onChange={(v) => upd({ near: v })}
                      />
                      <ScrubField
                        label="Far"
                        value={s.far}
                        min={40}
                        max={1000}
                        step={10}
                        digits={0}
                        unit="m"
                        onChange={(v) => upd({ far: v })}
                      />
                    </div>
                    <div className="flex h-[24px] items-center justify-between border border-[#262B36] bg-[#161922] px-2 text-[11px]">
                      <span className="text-[#B4BCCB]">Aspect Ratio</span>
                      <select
                        value={s.aspect}
                        onChange={(e) => upd({ aspect: e.target.value as AspectKey })}
                        className="bg-transparent font-mono text-[10px] text-white outline-none"
                      >
                        {ASPECT_KEYS.map((k) => (
                          <option key={k} value={k} className="bg-[#111318]">
                            {k.toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </div>
                    <ToggleRow label="Letterbox" value={s.letterbox} onChange={(v) => upd({ letterbox: v })} />
                  </div>
                </>
              )}

              {/* ─────── TAB 4: AI DIRECTOR SCRIPT ─────── */}
              {tab === 'director' && (
                <>
                  <div className="space-y-1">
                    <SectionLabel text="Preset Sequences" />
                    {PRESET_FILM_SCENES.map((sc) => {
                      const active = selectedSceneId === sc.id;
                      return (
                        <button
                          key={sc.id}
                          onClick={() => selectScene(sc.id)}
                          className={`block w-full cursor-pointer border p-2 text-left ${
                            active
                              ? 'border-[#FF5500] bg-[#1A1F2B] text-white'
                              : 'border-[#262B36] bg-[#14171F] text-[#B4BCCB] hover:border-[#3E4658]'
                          }`}
                        >
                          <div className="text-[11px] font-semibold">{sc.title}</div>
                          <div className="mt-0.5 font-mono text-[10px] text-[#7A8294]">{sc.subtitle}</div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-1.5">
                    <div className="grid grid-cols-2 gap-1 font-mono text-[10px]">
                      <button
                        onClick={runCurrentScript}
                        className="cursor-pointer bg-[#FF5500] py-1.5 font-bold text-white hover:bg-[#FF681F]"
                      >
                        RUN SCRIPT
                      </button>
                      <button
                        onClick={() => {
                          engRef.current?.director.cancel();
                          engRef.current?.director.stop();
                        }}
                        className="cursor-pointer border border-[#262B36] bg-[#161922] py-1.5 text-white hover:border-[#3E4658]"
                      >
                        STOP
                      </button>
                    </div>
                    <ToggleRow label="Loop Sequence" value={loop} onChange={setLoop} />
                    <ToggleRow
                      label="Click Floor Appends Point"
                      value={s.clickFloorMode === 'waypoint'}
                      onChange={(on) => upd({ clickFloorMode: on ? 'waypoint' : 'move' })}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <button
                      onClick={() => setShowJson((v) => !v)}
                      className="flex w-full cursor-pointer items-center justify-between border border-[#262B36] bg-[#14171F] px-2 py-1.5 font-mono text-[10px] text-[#B4BCCB] hover:text-white"
                    >
                      <span>JSON STEPS (window.stickman)</span>
                      <span>{showJson ? '-' : '+'}</span>
                    </button>
                    {showJson && (
                      <>
                        <textarea
                          value={scriptText}
                          onChange={(e) => {
                            setScriptText(e.target.value);
                            try {
                              const parsed = JSON.parse(e.target.value);
                              if (Array.isArray(parsed)) engRef.current?.setPreviewSteps(parsed);
                              setScriptErr('');
                            } catch {
                              // typing
                            }
                          }}
                          spellCheck={false}
                          className="h-44 w-full resize-y border border-[#262B36] bg-[#0B0D11] p-2 font-mono text-[10px] leading-snug text-[#E6E8EE] outline-none focus:border-[#FF5500]"
                        />
                        {scriptErr && <div className="font-mono text-[10px] text-[#FF5500]">{scriptErr}</div>}
                      </>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Footer Shortcut Strip */}
            <div className="border-t border-[#242832] bg-[#0D0F13] px-3 py-1.5 font-mono text-[9px] text-[#6E778A]">
              WASD MOVE · SPACE JUMP · DRAG BODY · CLICK FLOOR · RMB ORBIT
            </div>
          </aside>
        )}
      </div>

      {timelineOpen && engRef.current && <TimelineDock engine={engRef.current} />}
      <MathStudyModal isOpen={isStudyOpen} onClose={() => setIsStudyOpen(false)} tel={tel} settings={s} />
    </div>
  );
}
