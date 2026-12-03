/**
 * PlaytestInspector.tsx — Sidebar Kanan Kontekstual Khusus Mode `Live Sandbox / Playtest`!
 *
 * Mode Kamera Playtest:
 *   • `Third Person` (Default — Gaya GTA 5): Dekat di belakang atas kepala/bahu (2.85m), lensa lebar (21mm / ~60° FOV),
 *     mouse langsung memutar kamera (Pointer Lock), `Esc` melepas kursor mouse, klik Viewport mengunci kembali, TANPA panning!
 *   • `Spectator` (`Follow Player Character` OFF): Terbang bebas (`WASD + E/Q + Shift`), rotasi mouse persis mode GTA, TANPA panning!
 *   • 4 Preset Tetap (`MOBA 35mm`, `Side 50mm`, `Cinema 85mm`, `Ortho Top`): Sudut terkunci (TANPA rotasi & TANPA panning).
 */
import { useEffect, useState } from 'react';
import type { CameraPresetId, Engine, Settings, Telemetry } from '../../sim/engine';
import type { RigmoSession } from '../rigmoSession';
import {
  IconActor,
  IconCamera,
  IconObjectTransform,
  IconOutliner,
  IconWorld,
} from './BlenderIcons';
import {
  BlenderCheck,
  BlenderPropRow,
  BlenderScrub,
  BlenderSection,
} from './BlenderWidgets';

type PlaytestTab = 'physics' | 'camera' | 'world';
const PLAYTEST_UI_KEY = 'rigmo.max.playtestUi.v1';

const FIXED_PRESETS: Array<{ id: Exclude<CameraPresetId, 'tps'>; label: string }> = [
  { id: 'moba', label: 'MOBA 35mm' },
  { id: 'side', label: 'Side 50mm' },
  { id: 'cinema85', label: 'Cinema 85mm' },
  { id: 'orthoTop', label: 'Ortho Top' },
];

export function PlaytestInspector({
  engine,
  session,
  widthPx,
}: {
  engine: Engine;
  session: RigmoSession;
  widthPx: number;
}) {
  const [tab, setTab] = useState<PlaytestTab>(() => {
    try {
      const saved = localStorage.getItem(PLAYTEST_UI_KEY);
      if (saved === 'physics' || saved === 'camera' || saved === 'world') return saved;
    } catch {
      // Abaikan
    }
    return 'camera';
  });
  const [settings, setSettings] = useState<Settings>(() => engine.getSettings());
  const [tel, setTel] = useState<Telemetry>(() => engine.getTelemetry());
  const [logOn, setLogOn] = useState<boolean>(() => engine.inputLogEnabled);
  const [logCount, setLogCount] = useState<number>(() => engine.inputLogs.length);

  useEffect(() => {
    try {
      localStorage.setItem(PLAYTEST_UI_KEY, tab);
    } catch {
      // Abaikan
    }
  }, [tab]);

  useEffect(() => {
    setSettings(engine.getSettings());
    const syncLog = () => {
      setLogOn(engine.inputLogEnabled);
      setLogCount(engine.inputLogs.length);
    };
    const unsubLog = engine.subscribeInputLog(syncLog);
    const id = window.setInterval(() => {
      setTel(engine.getTelemetry());
      setSettings(engine.getSettings());
    }, 100);
    return () => {
      unsubLog();
      window.clearInterval(id);
    };
  }, [engine]);

  const upd = (patch: Partial<Settings>) => {
    engine.set(patch);
    setSettings(engine.getSettings());
  };

  const selectThirdPersonGta = () => {
    engine.applyCameraPreset('tps');
    setSettings(engine.getSettings());
    engine.requestMouseLook();
  };

  const selectSpectator = () => {
    engine.cam.setFollow(false);
    engine.set({ follow: false, projection: 'perspective', aspect: 'window' });
    setSettings(engine.getSettings());
    engine.requestMouseLook();
  };

  const selectFixedPreset = (id: Exclude<CameraPresetId, 'tps'>) => {
    engine.applyCameraPreset(id);
    setSettings(engine.getSettings());
  };

  const teleports = session.file.map.teleports ?? [];
  const isTps = settings.follow && settings.cameraPreset === 'tps';
  const isSpectator = !settings.follow;

  return (
    <aside
      style={{ width: `${widthPx}px` }}
      className="flex h-full shrink-0 flex-col bg-[#303030] text-[#E6E6E6] select-none"
    >
      {/* ═══════════════════════ 1. SANDBOX STAGE STATUS & TELEMETRY (TOP) ═══════════════════════ */}
      <div className="flex shrink-0 flex-col border-b-[3px] border-[#161616] bg-[#282828]">
        <div className="flex h-[28px] items-center justify-between border-b border-[#1A1A1A] bg-[#2D2D2D] px-2.5 text-[11.5px]">
          <div className="flex items-center gap-1.5">
            <span className="flex h-[20px] w-[20px] items-center justify-center rounded-[3px] bg-[#3D3D3D] text-[#E48A3C]">
              <IconOutliner width={13} height={13} />
            </span>
            <span className="font-medium text-[#EAEAEA]">Sandbox Entities</span>
          </div>
          <span className="font-mono text-[10.5px] text-[#9E9E9E]">{session.file.map.name}</span>
        </div>

        <div className="py-1 text-[11.5px]">
          {/* BAR KECEPATAN SLOW-MO INSTAN PLAYTEST (`[T]` Toggle 0.2x <-> 1.0x) */}
          <div className="border-b border-[#1A1A1A] bg-[#1E1E1E] px-2.5 py-1.5">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                Slow-Mo Speed [T]
              </span>
              <span className="font-mono text-[10px] font-semibold text-[#FBBF24]">
                {settings.timeScale.toFixed(2)}×
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {[0.1, 0.2, 0.35, 0.5, 1.0].map((rate) => {
                const active = Math.abs(settings.timeScale - rate) < 0.02;
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => upd({ timeScale: rate })}
                    className={`cursor-pointer rounded-[3px] py-1 font-mono text-[10px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#0284C7] text-white ring-1 ring-[#7DD3FC]'
                        : 'bg-[#2E2E2E] text-[#C8C8C8] hover:bg-[#3A3A3A]'
                    }`}
                  >
                    {rate === 1 ? '1.0×' : `${rate}×`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* PILIHAN 2 MODE PLAYTEST ALA RDR2: MODE MANUSIA VS MODE KUDA MANDIRI */}
          <div className="border-b border-[#1A1A1A] bg-[#242424] px-2.5 py-2">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#FBBF24]">
                Playtest Control Mode [V]
              </span>
              <span className="font-mono text-[9.5px] text-[#A3A3A3]">RDR2 Dual Mode</span>
            </div>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  engine.setPlaytestMode('human');
                  setSettings(engine.getSettings());
                }}
                className={`cursor-pointer rounded-[3px] px-2 py-1.5 text-[11px] font-medium transition-colors ${
                  settings.playtestMode === 'human'
                    ? 'bg-[#4772B3] font-semibold text-white'
                    : 'bg-[#333333] text-[#C8C8C8] hover:bg-[#3E3E3E]'
                }`}
              >
                🤠 Mode Manusia
              </button>
              <button
                type="button"
                onClick={() => {
                  engine.setPlaytestMode('horse');
                  setSettings(engine.getSettings());
                }}
                className={`cursor-pointer rounded-[3px] px-2 py-1.5 text-[11px] font-medium transition-colors ${
                  settings.playtestMode === 'horse'
                    ? 'bg-[#059669] font-semibold text-white'
                    : 'bg-[#333333] text-[#C8C8C8] hover:bg-[#3E3E3E]'
                }`}
              >
                🐎 Mode Kuda
              </button>
            </div>

            {settings.playtestMode === 'human' ? (
              <div className="mt-1.5 grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => engine.interactMountOrDismount()}
                  className={`cursor-pointer rounded-[3px] px-2 py-1 text-[10.5px] font-semibold ${
                    tel.rideState === 'mounted'
                      ? 'bg-[#B45309] text-white hover:bg-[#D97706]'
                      : tel.canMountHorse
                      ? 'bg-[#059669] text-white hover:bg-[#10B981]'
                      : 'bg-[#383838] text-[#DDDDDD] hover:bg-[#464646]'
                  }`}
                >
                  {tel.rideState === 'mounted'
                    ? '[E] Turun Kuda'
                    : tel.canMountHorse
                    ? '[E] Naik Kuda'
                    : `[H] Siul (${tel.horseDistance.toFixed(1)}m)`}
                </button>
                <button
                  type="button"
                  onClick={() => upd({ horseAutoRoam: !settings.horseAutoRoam })}
                  className={`cursor-pointer rounded-[3px] px-2 py-1 text-[10.5px] ${
                    settings.horseAutoRoam
                      ? 'bg-[#7C3AED] font-semibold text-white'
                      : 'bg-[#383838] text-[#CCCCCC] hover:bg-[#464646]'
                  }`}
                >
                  {settings.horseAutoRoam ? 'AI Kuda: Jalan [G]' : 'AI Kuda: Diam [G]'}
                </button>
              </div>
            ) : (
              <div className="mt-1.5 grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => engine.horseLoco.triggerSpaceAction()}
                  className="cursor-pointer rounded-[3px] bg-[#B45309] px-2 py-1 text-[10.5px] font-semibold text-white hover:bg-[#D97706]"
                >
                  [Space] Rear / Jump
                </button>
                <button
                  type="button"
                  onClick={() => engine.placeHorseBesidePlayer()}
                  className="cursor-pointer rounded-[3px] bg-[#383838] px-2 py-1 text-[10.5px] text-[#DDDDDD] hover:bg-[#464646]"
                >
                  Ke Samping Koboi
                </button>
              </div>
            )}
          </div>

          <div className="flex h-[22px] items-center justify-between bg-[#334D80] px-3 text-white">
            <div className="flex items-center gap-1.5">
              <IconActor width={12} height={12} className="text-[#FFAF29]" />
              <span className="font-medium">
                {settings.playtestMode === 'horse'
                  ? 'Frontier Horse (Mandiri)'
                  : tel.rideState === 'mounted'
                  ? 'Rider + Horse (Mounted)'
                  : 'Player Stickman'}
              </span>
            </div>
            <span className="font-mono text-[10px] text-[#DFDFDF] uppercase">
              {settings.playtestMode === 'horse' || tel.rideState !== 'unmounted'
                ? tel.rideState === 'unmounted'
                  ? 'FREE HORSE'
                  : tel.rideState
                : tel.actionState}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-1 bg-[#232323] px-3 py-2 font-mono text-[10.5px] text-[#BDBDBD]">
            <div className="flex justify-between">
              <span className="text-[#8A8A8A]">Human:</span>
              <span className="text-[#EAEAEA]">
                {tel.rideState === 'mounted' ? 'RIDING' : tel.gait.toUpperCase()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8A8A8A]">Horse:</span>
              <span className="text-[#FCD34D]">{tel.horseGait.toUpperCase()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8A8A8A]">Speed:</span>
              <span className="text-[#EAEAEA]">{tel.speed.toFixed(2)} m/s</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8A8A8A]">Ground:</span>
              <span className="text-[#EAEAEA]">+{tel.ground.toFixed(2)}m</span>
            </div>
            <div className="col-span-2 flex justify-between">
              <span className="text-[#8A8A8A]">Pos:</span>
              <span className="text-[#EAEAEA]">
                ({tel.x.toFixed(1)}, {tel.z.toFixed(1)}) · Jarak Kuda {tel.horseDistance.toFixed(1)}m
              </span>
            </div>
            <div className="col-span-2 flex justify-between border-t border-[#2E2E2E] pt-1">
              <span className="text-[#8A8A8A]">Mouse:</span>
              <span className={tel.mouseLookActive ? 'text-[#57B87B]' : 'text-[#CCCCCC]'}>
                {isTps || isSpectator
                  ? tel.mouseLookActive
                    ? 'Rotating (Esc = Cursor)'
                    : 'Cursor Mode (Click 3D)'
                  : 'Preset Locked'}
              </span>
            </div>
            <div className="col-span-2 flex items-center justify-between border-t border-[#2E2E2E] pt-1.5">
              <span className="text-[#8A8A8A]">Input Log [F8]:</span>
              <div className="flex items-center gap-1">
                {logOn && (
                  <button
                    type="button"
                    onClick={() => engine.clearInputLogs()}
                    className="cursor-pointer rounded-[3px] bg-[#3A3A3A] px-1.5 py-0.5 text-[10px] text-[#DDDDDD] hover:bg-[#4C4C4C]"
                  >
                    Reset ({logCount})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => engine.setInputLogEnabled(!logOn)}
                  className={`cursor-pointer rounded-[3px] px-2 py-0.5 text-[10px] font-semibold ${
                    logOn
                      ? 'bg-[#DC2626] text-white hover:bg-[#EF4444]'
                      : 'bg-[#334D80] text-white hover:bg-[#4772B3]'
                  }`}
                >
                  {logOn ? '● Matikan Log' : 'Aktifkan Log'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════ 2. PLAYTEST PROPERTIES TOOLBAR (BOTTOM) ═══════════════════════ */}
      <div className="flex min-h-0 flex-1">
        <nav
          aria-label="Playtest Properties Tabs"
          className="flex w-[32px] shrink-0 flex-col items-center gap-0.5 border-r border-[#1A1A1A] bg-[#222222] py-1.5"
        >
          {(
            [
              { id: 'camera', title: 'Playtest Camera Mode (Third Person, Spectator & Presets)', Icon: IconCamera, color: 'text-[#57B87B]' },
              { id: 'physics', title: 'Locomotion, Physics Stunts & Teleport', Icon: IconObjectTransform, color: 'text-[#E48A3C]' },
              { id: 'world', title: 'World & Algorithm Debug Gizmos', Icon: IconWorld, color: 'text-[#D86B6B]' },
            ] as const
          ).map(({ id, title, Icon, color }) => {
            const on = tab === id;
            return (
              <button
                key={id}
                type="button"
                title={title}
                onClick={() => setTab(id)}
                className={`relative flex h-[28px] w-[26px] cursor-pointer items-center justify-center rounded-[3px] ${
                  on ? 'bg-[#303030]' : 'opacity-70 hover:bg-[#2B2B2B] hover:opacity-100'
                } ${color}`}
              >
                {on && <span className="absolute inset-y-1 left-0 w-[2px] rounded-r bg-[#4772B3]" />}
                <Icon width={14} height={14} />
              </button>
            );
          })}
        </nav>

        <div className="flex-1 overflow-y-auto bg-[#303030] pb-3">
          {/* ────────── TAB 1: PLAYTEST CAMERA (GTA THIRD PERSON + SPECTATOR + 4 FIXED PRESETS) ────────── */}
          {tab === 'camera' && (
            <div>
              <BlenderSection title="Playtest Camera Mode">
                <BlenderCheck
                  label="Follow Player Character"
                  checked={settings.follow}
                  onChange={(v) => {
                    if (v) {
                      engine.applyCameraPreset(settings.cameraPreset);
                      setSettings(engine.getSettings());
                      if (settings.cameraPreset === 'tps') engine.requestMouseLook();
                    } else {
                      selectSpectator();
                    }
                  }}
                />

                {/* Mode Utama: Third Person (GTA Default) & Spectator */}
                <div className="grid grid-cols-2 gap-1 pt-1">
                  <button
                    type="button"
                    onClick={selectThirdPersonGta}
                    className={`h-[24px] cursor-pointer rounded-[3px] px-2 text-[11px] font-medium ${
                      isTps
                        ? 'bg-[#4772B3] text-white'
                        : 'bg-[#545454] text-[#EAEAEA] hover:bg-[#656565]'
                    }`}
                  >
                    Third Person
                  </button>
                  <button
                    type="button"
                    onClick={selectSpectator}
                    className={`h-[24px] cursor-pointer rounded-[3px] px-2 text-[11px] font-medium ${
                      isSpectator
                        ? 'bg-[#4772B3] text-white'
                        : 'bg-[#545454] text-[#EAEAEA] hover:bg-[#656565]'
                    }`}
                  >
                    Spectator
                  </button>
                </div>

                {/* 4 Mode Preset Sudut Tetap (Tanpa Rotasi & Tanpa Panning) */}
                <div className="pt-1.5 text-[10.5px] text-[#9E9E9E]">Fixed Angle Presets (No Rotate / Pan)</div>
                <div className="grid grid-cols-2 gap-1">
                  {FIXED_PRESETS.map((p) => {
                    const active = settings.follow && settings.cameraPreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => selectFixedPreset(p.id)}
                        className={`h-[22px] cursor-pointer rounded-[3px] px-2 text-[11px] ${
                          active
                            ? 'bg-[#4772B3] font-medium text-white'
                            : 'bg-[#545454] text-[#EAEAEA] hover:bg-[#656565]'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </BlenderSection>

              <BlenderSection title="Lens, FOV & Sensitivity">
                <BlenderPropRow label="Field of View">
                  <BlenderScrub
                    label=""
                    value={settings.fov}
                    min={18}
                    max={105}
                    step={1}
                    digits={0}
                    unit="°"
                    onChange={(v) => upd({ fov: v })}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="Focal Length">
                  <BlenderScrub
                    label=""
                    value={settings.focal}
                    min={10}
                    max={240}
                    step={1}
                    digits={0}
                    unit=" mm"
                    onChange={(v) => upd({ focal: v })}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="Distance">
                  <BlenderScrub
                    label=""
                    value={settings.distance}
                    min={1.2}
                    max={80}
                    step={0.1}
                    digits={2}
                    unit=" m"
                    disabled={!settings.follow}
                    onChange={(v) => upd({ distance: v })}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="Mouse Sens">
                  <BlenderScrub
                    label=""
                    value={settings.mouseSensitivity}
                    min={0.2}
                    max={3.0}
                    step={0.05}
                    digits={2}
                    unit="×"
                    disabled={!isTps && !isSpectator}
                    onChange={(v) => upd({ mouseSensitivity: v })}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="Smoothing">
                  <BlenderScrub
                    label=""
                    value={settings.smoothing}
                    min={0}
                    max={0.95}
                    step={0.02}
                    onChange={(v) => upd({ smoothing: v })}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="Aperture">
                  <BlenderScrub
                    label=""
                    value={settings.aperture}
                    min={0}
                    max={60}
                    step={1}
                    digits={0}
                    onChange={(v) => upd({ aperture: v })}
                  />
                </BlenderPropRow>
              </BlenderSection>
            </div>
          )}

          {/* ────────── TAB 2: LOCOMOTION, STUNTS & TELEPORT ────────── */}
          {tab === 'physics' && (
            <div>
              <BlenderSection title="Locomotion & Simulation">
                <BlenderPropRow label="Human Speed">
                  <BlenderScrub
                    label=""
                    value={settings.speed}
                    min={0.6}
                    max={7.5}
                    step={0.1}
                    unit=" m/s"
                    onChange={(v) => upd({ speed: v })}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="Horse Walk Spd">
                  <BlenderScrub
                    label=""
                    value={settings.horseSpeed ?? 2.05}
                    min={1.2}
                    max={6.5}
                    step={0.05}
                    unit=" m/s"
                    onChange={(v) => upd({ horseSpeed: v })}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="Cut Agility">
                  <BlenderScrub
                    label=""
                    value={settings.agility ?? 1.25}
                    min={0.5}
                    max={2.0}
                    step={0.05}
                    unit="×"
                    onChange={(v) => upd({ agility: v })}
                  />
                </BlenderPropRow>
                <div className="grid grid-cols-3 gap-1 pb-0.5">
                  {(
                    [
                      { label: 'Calm 0.8×', val: 0.8 },
                      { label: 'Cinema 1.25×', val: 1.25 },
                      { label: 'Action 1.75×', val: 1.75 },
                    ] as const
                  ).map((p) => {
                    const active = Math.abs((settings.agility ?? 1.25) - p.val) < 0.06;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => upd({ agility: p.val })}
                        className={`h-[20px] cursor-pointer rounded-[3px] px-1 text-[10px] ${
                          active
                            ? 'bg-[#4772B3] font-semibold text-white'
                            : 'bg-[#484848] text-[#DCDCDC] hover:bg-[#5A5A5A]'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
                <BlenderPropRow label="Time Scale">
                  <BlenderScrub
                    label=""
                    value={settings.timeScale}
                    min={0.1}
                    max={2.0}
                    step={0.05}
                    unit="×"
                    onChange={(v) => upd({ timeScale: v })}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="">
                  <BlenderCheck
                    label="Click Floor to Move (Fixed Presets)"
                    checked={settings.clickFloorMode === 'move'}
                    onChange={(on) => upd({ clickFloorMode: on ? 'move' : 'off' })}
                  />
                </BlenderPropRow>
              </BlenderSection>

              <BlenderSection title="Physics & Ragdoll Actions">
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => engine.triggerJump()}
                    className="h-[23px] cursor-pointer rounded-[3px] bg-[#545454] px-2 text-[11px] text-[#EAEAEA] hover:bg-[#656565]"
                  >
                    Jump (Space)
                  </button>
                  <button
                    type="button"
                    onClick={() => engine.triggerRevive()}
                    className="h-[23px] cursor-pointer rounded-[3px] bg-[#545454] px-2 text-[11px] text-[#EAEAEA] hover:bg-[#656565]"
                  >
                    Revive / Stand
                  </button>
                  <button
                    type="button"
                    onClick={() => engine.triggerShove()}
                    className="h-[23px] cursor-pointer rounded-[3px] bg-[#545454] px-2 text-[11px] text-[#EAEAEA] hover:bg-[#656565]"
                  >
                    Light Shove
                  </button>
                  <button
                    type="button"
                    onClick={() => engine.triggerHitRagdoll(false)}
                    className="h-[23px] cursor-pointer rounded-[3px] bg-[#545454] px-2 text-[11px] text-[#EAEAEA] hover:bg-[#656565]"
                  >
                    Ragdoll Impact
                  </button>
                  <button
                    type="button"
                    onClick={() => engine.triggerHitRagdoll(true)}
                    className="h-[23px] cursor-pointer rounded-[3px] bg-[#545454] px-2 text-[11px] text-[#EAEAEA] hover:bg-[#656565]"
                  >
                    Fatal Impact
                  </button>
                  <button
                    type="button"
                    onClick={() => engine.triggerExplosion()}
                    className="h-[23px] cursor-pointer rounded-[3px] bg-[#545454] px-2 text-[11px] text-[#EAEAEA] hover:bg-[#656565]"
                  >
                    Blast Launch
                  </button>
                  <button
                    type="button"
                    onClick={() => engine.resetCharacter()}
                    className="col-span-2 h-[23px] cursor-pointer rounded-[3px] bg-[#484848] px-2 text-[11px] text-[#EAEAEA] hover:bg-[#5A5A5A]"
                  >
                    Reset Player to Spawn
                  </button>
                </div>

                <div className="pt-1 text-[11px] text-[#B8B8B8]">High Drop Test</div>
                <div className="grid grid-cols-3 gap-1">
                  {[2.0, 4.5, 8.5].map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => engine.triggerHighDropTest(h)}
                      className="h-[22px] cursor-pointer rounded-[3px] bg-[#545454] font-mono text-[10.5px] text-[#EAEAEA] hover:bg-[#656565]"
                    >
                      Drop {h}m
                    </button>
                  ))}
                </div>
              </BlenderSection>

              {teleports.length > 0 && (
                <BlenderSection title="Teleport Player to Spot">
                  <div className="grid grid-cols-2 gap-1">
                    {teleports.map((tp) => (
                      <button
                        key={tp.id}
                        type="button"
                        onClick={() => engine.teleportTo(tp.x, tp.z, tp.headingDeg, tp.y ?? 0)}
                        className="h-[22px] cursor-pointer truncate rounded-[3px] bg-[#484848] px-2 text-left text-[10.5px] text-[#DFDFDF] hover:bg-[#5A5A5A] hover:text-white"
                      >
                        {tp.label.replace('▣ ', '')}
                      </button>
                    ))}
                  </div>
                </BlenderSection>
              )}
            </div>
          )}

          {/* ────────── TAB 3: WORLD & ALGORITHM DEBUG OVERLAYS ────────── */}
          {tab === 'world' && (
            <div>
              <BlenderSection title="Algorithm & Math Overlays">
                <BlenderCheck
                  label="Foot IK, Swing Arc & Terrain Probes"
                  checked={settings.showGaitGizmos}
                  onChange={(v) => upd({ showGaitGizmos: v })}
                  hint="Tampilkan/sembunyikan cincin tumpuan kaki, busur ayun langkah, & 5 pin sensor tanah"
                />
                <BlenderCheck
                  label="Script Waypoint Markers"
                  checked={settings.showWaypoints}
                  onChange={(v) => upd({ showWaypoints: v })}
                />
                <BlenderCheck
                  label="Lens Focus Distance Ring"
                  checked={settings.showFocusPlane}
                  onChange={(v) => upd({ showFocusPlane: v })}
                />
              </BlenderSection>

              <BlenderSection title="Environment">
                <BlenderPropRow label="Lighting">
                  <div className="grid grid-cols-2 gap-[1px] overflow-hidden rounded-[3px] bg-[#262626]">
                    <button
                      type="button"
                      onClick={() => {
                        session.setMapTheme('light');
                        upd({ theme: 'light' });
                      }}
                      className={`h-[22px] cursor-pointer text-[11px] ${
                        settings.theme === 'light'
                          ? 'bg-[#4772B3] font-medium text-white'
                          : 'bg-[#545454] text-[#E0E0E0] hover:bg-[#656565]'
                      }`}
                    >
                      Daylight
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        session.setMapTheme('dark');
                        upd({ theme: 'dark' });
                      }}
                      className={`h-[22px] cursor-pointer text-[11px] ${
                        settings.theme === 'dark'
                          ? 'bg-[#4772B3] font-medium text-white'
                          : 'bg-[#545454] text-[#E0E0E0] hover:bg-[#656565]'
                      }`}
                    >
                      Night / Dark
                    </button>
                  </div>
                </BlenderPropRow>

                {session.file.map.base === 'arena' && (
                  <BlenderCheck
                    label="Roaming Arena NPCs"
                    checked={settings.arenaNpcs}
                    onChange={(v) => {
                      session.setMapFlags({ arenaNpcs: v });
                      upd({ arenaNpcs: v });
                    }}
                  />
                )}
              </BlenderSection>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
