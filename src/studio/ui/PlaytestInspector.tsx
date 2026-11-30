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
          <div className="flex h-[22px] items-center justify-between bg-[#334D80] px-3 text-white">
            <div className="flex items-center gap-1.5">
              <IconActor width={12} height={12} className="text-[#FFAF29]" />
              <span className="font-medium">Player Stickman</span>
            </div>
            <span className="font-mono text-[10px] text-[#DFDFDF] uppercase">{tel.actionState}</span>
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-1 bg-[#232323] px-3 py-2 font-mono text-[10.5px] text-[#BDBDBD]">
            <div className="flex justify-between">
              <span className="text-[#8A8A8A]">Gait:</span>
              <span className="text-[#EAEAEA]">{tel.gait.toUpperCase()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8A8A8A]">Speed:</span>
              <span className="text-[#EAEAEA]">{tel.speed.toFixed(2)} m/s</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8A8A8A]">Pos:</span>
              <span className="text-[#EAEAEA]">
                {tel.x.toFixed(1)}, {tel.z.toFixed(1)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8A8A8A]">Ground:</span>
              <span className="text-[#EAEAEA]">+{tel.ground.toFixed(2)}m</span>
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
                <BlenderPropRow label="Target Speed">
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
