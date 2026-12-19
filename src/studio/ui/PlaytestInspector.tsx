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
import type { Engine, Settings, Telemetry } from '../../sim/engine';
import type { RigmoSession } from '../rigmoSession';
import { CAST } from '../cast';
import { customCastAssets } from '../castAssets';
import { HORSE_COATS, type HorseCoatId } from '../../sim/horseCustomization';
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
/** Kostum pemain & kuda pilihan terakhir di playtest (dipulihkan saat panel dibuka). */
const PLAYTEST_LOOK_KEY = 'rigmo.max.playtestLook.v1';
const SELECT_CLS =
  'h-[22px] w-full cursor-pointer rounded-[3px] border border-[#2A2A2A] bg-[#545454] px-1 text-[11px] text-[#EAEAEA] hover:bg-[#656565]';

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

  const [lookId, setLookId] = useState<string>(() => engine.playerLookId ?? '');
  const [coatId, setCoatId] = useState<HorseCoatId>(() => engine.getHorseCoat());
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PLAYTEST_LOOK_KEY) || '{}') as { look?: string; coat?: HorseCoatId };
      if (saved.look !== undefined) {
        engine.setPlayerLook(saved.look || null);
        setLookId(engine.playerLookId ?? '');
      }
      if (saved.coat && HORSE_COATS[saved.coat]) {
        engine.setHorseCoat(saved.coat);
        setCoatId(saved.coat);
      }
    } catch {
      /* pilihan tersimpan rusak → abaikan */
    }
  }, [engine]);
  const saveLook = (look: string, coat: HorseCoatId) => {
    try {
      localStorage.setItem(PLAYTEST_LOOK_KEY, JSON.stringify({ look, coat }));
    } catch {
      /* penyimpanan penuh → abaikan */
    }
  };

  const upd = (patch: Partial<Settings>) => {
    engine.set(patch);
    setSettings(engine.getSettings());
  };

  const selectSpectator = () => {
    engine.cam.setFollow(false);
    engine.set({ follow: false, projection: 'perspective', aspect: 'window' });
    setSettings(engine.getSettings());
    engine.requestMouseLook();
  };

  const teleports = session.mapTeleports;
  const isTps = settings.follow && settings.cameraPreset === 'tps';
  const isSpectator = !settings.follow;

  const train = engine.world.train;
  const boarding = train && settings.playtestMode === 'human' && tel.rideState === 'unmounted'
    ? train.boardingSpot(engine.terrain) : undefined;

  return (
    <aside
      style={{ width: `${widthPx}px` }}
      className="flex h-full shrink-0 flex-col bg-[#303030] text-[#E6E6E6] select-none"
    >
      {/* ═══════════════════════ 1. SANDBOX TELEMETRY (CLEAN & COMPACT) ═══════════════════════ */}
      <div className="flex shrink-0 flex-col border-b-[3px] border-[#161616] bg-[#282828]">
        <div className="flex h-[28px] items-center justify-between border-b border-[#1A1A1A] bg-[#2D2D2D] px-2.5 text-[11.5px]">
          <div className="flex items-center gap-1.5">
            <span className="flex h-[20px] w-[20px] items-center justify-center rounded-[3px] bg-[#3D3D3D] text-[#E48A3C]">
              <IconOutliner width={13} height={13} />
            </span>
            <span className="font-medium text-[#EAEAEA]">Sandbox Telemetry</span>
          </div>
          <span className="truncate pl-2 font-mono text-[10.5px] text-[#9E9E9E]">{session.file.map.name}</span>
        </div>

        <div className="py-1 text-[11.5px]">
          <div className="flex h-[22px] items-center justify-between bg-[#334D80] px-3 text-white">
            <div className="flex items-center gap-1.5">
              <IconActor width={12} height={12} className="text-[#FFAF29]" />
              <span className="font-medium">
                {settings.playtestMode === 'horse'
                  ? 'Horse (Free Control)'
                  : tel.rideState === 'mounted'
                  ? 'Rider + Horse'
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

          {train && (
            <div className="flex items-center justify-between gap-1 px-3 py-1.5 text-[11px]">
              <span className="truncate text-[#F1CB88]">
                {train.drive === 'manual'
                  ? `No. 27 · manual · ${Math.abs(train.service.speed * 3.6).toFixed(0)} km/h`
                  : train.service.stop
                  ? `No. 27 · ${train.service.stop} · ${Math.ceil(train.service.remaining)}s`
                  : `No. 27 · ${(train.service.speed * 3.6).toFixed(0)} km/h`}
              </span>
              {settings.playtestMode === 'human' && tel.rideState === 'unmounted' && !engine.trainDriving && (
                <button type="button" className="shrink-0 rounded bg-[#4772B3] px-2 py-1 text-white hover:bg-[#5682C4]"
                  title="Masuk ke kabin lokomotif dan jadi masinis (W gas · S rem/mundur · C tempomat · Spasi rem darurat · H peluit · E turun)"
                  onClick={() => {
                    if (!settings.follow) engine.applyCameraPreset('tps');
                    engine.enterTrain();
                  }}>
                  Kemudikan
                </button>
              )}
              {train.drive === 'manual' && (
                <button type="button" className="shrink-0 rounded bg-[#505050] px-2 py-1 hover:bg-[#636363]"
                  title="Lepas kendali manual: kereta kembali ikut jadwal stasiun"
                  onClick={() => engine.trainToSchedule()}>
                  Jadwal
                </button>
              )}
              {boarding && (
                <button type="button" className="rounded bg-[#505050] px-2 py-1 hover:bg-[#636363]"
                  title="Go to the platform, face the carriage, then press Space to climb aboard"
                  onClick={() => {
                    if (!settings.follow) engine.applyCameraPreset('tps');
                    engine.teleportTo(boarding.x, boarding.z, boarding.heading, boarding.y, false);
                  }}>
                  Platform
                </button>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 bg-[#232323] px-3 py-2 font-mono text-[10.5px] text-[#BDBDBD]">
            <div className="flex justify-between">
              <span className="text-[#8A8A8A]">Human:</span>
              <span className="text-[#EAEAEA]">
                {tel.rideState === 'mounted' ? 'RIDING' : tel.gait.toUpperCase()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8A8A8A]">Horse:</span>
              <span className="text-[#E6E6E6]">{tel.horseGait.toUpperCase()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8A8A8A]">Speed:</span>
              <span className="text-[#EAEAEA]">{tel.speed.toFixed(2)} m/s</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8A8A8A]">Time:</span>
              <span className="text-[#EAEAEA]">{settings.timeScale.toFixed(2)}×</span>
            </div>
            <div className="col-span-2 flex justify-between">
              <span className="text-[#8A8A8A]">Pos:</span>
              <span className="text-[#EAEAEA]">
                ({tel.x.toFixed(1)}, {tel.z.toFixed(1)}) · Horse {tel.horseDistance.toFixed(1)}m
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
                  className={`cursor-pointer rounded-[3px] px-2 py-0.5 text-[10px] font-medium ${
                    logOn
                      ? 'bg-[#4772B3] text-white hover:bg-[#5682C4]'
                      : 'bg-[#3D3D3D] text-[#D8D8D8] hover:bg-[#4D4D4D]'
                  }`}
                >
                  {logOn ? 'Recording' : 'Off'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════ 2. PLAYTEST PROPERTIES TOOLBAR (BOTTOM) ═══════════════════════ */}
      <div className="flex min-h-0 flex-1">
        <nav aria-label="Tab Playtest" className="flex w-[54px] shrink-0 flex-col items-stretch gap-0.5 border-r border-[#1A1A1A] bg-[#222222] px-1 py-1.5">
          {(
            [
              { id: 'camera', label: 'Kamera', title: 'Kamera Playtest: lensa, FOV & sensitivitas mouse', Icon: IconCamera },
              { id: 'physics', label: 'Gerak', title: 'Gerak karakter, stunt fisika & teleport', Icon: IconObjectTransform },
              { id: 'world', label: 'Dunia', title: 'Dunia & gizmo debug', Icon: IconWorld },
            ] as const
          ).map(({ id, label, title, Icon }) => {
            const on = tab === id;
            return (
              <button
                key={id}
                type="button"
                title={title}
                onClick={() => setTab(id)}
                className={`relative flex h-[38px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[4px] ${
                  on ? 'bg-[#34405A] text-white' : 'text-[#A6A6A6] hover:bg-[#2C2C2C] hover:text-white'
                }`}
              >
                {on && <span className="absolute inset-y-1.5 left-0 w-[2px] rounded-r bg-[#4C8DF6]" />}
                <Icon width={15} height={15} />
                <span className="text-[9px] leading-none">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex-1 overflow-y-auto bg-[#303030] pb-3">
          {/* ────────── TAB 1: PLAYTEST CAMERA OPTICS (Preset ada di dropdown Viewport Header) ────────── */}
          {tab === 'camera' && (
            <div>
              <BlenderSection title="Lens, FOV & Sensitivity">
                <BlenderPropRow label="">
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
                </BlenderPropRow>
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
                <BlenderPropRow label="Sens Horiz." >
                  <BlenderScrub
                    label="X"
                    axis="x"
                    value={settings.mouseSensX ?? 1}
                    min={0.1}
                    max={4.0}
                    step={0.05}
                    digits={2}
                    unit="×"
                    disabled={!isTps && !isSpectator}
                    onChange={(v) => upd({ mouseSensX: v })}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="Sens Vert.">
                  <BlenderScrub
                    label="Y"
                    axis="y"
                    value={settings.mouseSensY ?? 1}
                    min={0.1}
                    max={4.0}
                    step={0.05}
                    digits={2}
                    unit="×"
                    disabled={!isTps && !isSpectator}
                    onChange={(v) => upd({ mouseSensY: v })}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="">
                  <BlenderCheck label="Invert Y (pitch)" checked={!!settings.invertY} onChange={(v) => upd({ invertY: v })} />
                </BlenderPropRow>
                <BlenderPropRow label="">
                  <BlenderCheck
                    label="Follow Character Rotation"
                    checked={!!settings.followRotation}
                    onChange={(v) => upd({ followRotation: v })}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="Re-follow After">
                  <BlenderScrub
                    label=""
                    value={settings.followRotationDelay ?? 2}
                    min={0.2}
                    max={10}
                    step={0.1}
                    digits={1}
                    unit=" s"
                    disabled={!settings.followRotation || !isTps}
                    onChange={(v) => upd({ followRotationDelay: v })}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="Re-follow Speed">
                  <BlenderScrub
                    label=""
                    value={settings.followRotationSpeed ?? 1}
                    min={0.2}
                    max={4}
                    step={0.05}
                    digits={2}
                    unit="×"
                    disabled={!settings.followRotation || !isTps}
                    onChange={(v) => upd({ followRotationSpeed: v })}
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
              <BlenderSection title="Actor & Horse Control">
                <BlenderPropRow label="Control [V]">
                  <div className="grid grid-cols-2 gap-[1px] overflow-hidden rounded-[3px] bg-[#262626]">
                    {engine.controlTargets().map((c) => {
                      const on = engine.currentControl() === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          title={c.kind === 'human' || c.kind === 'horse' ? c.label : `Naik ${c.label} (animasi naik penuh)`}
                          onClick={() => {
                            engine.selectControl(c.id);
                            setSettings(engine.getSettings());
                          }}
                          className={`h-[22px] cursor-pointer truncate px-1 text-[11px] ${
                            on ? 'bg-[#4772B3] font-medium text-white' : 'bg-[#545454] text-[#E0E0E0] hover:bg-[#656565]'
                          }`}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                </BlenderPropRow>

                <BlenderPropRow label="Character">
                  <select
                    title="Kostum pemain: karakter yang sudah dibuat untuk film"
                    value={lookId}
                    onChange={(e) => {
                      const v = e.target.value;
                      engine.setPlayerLook(v || null);
                      setLookId(engine.playerLookId ?? '');
                      saveLook(v, coatId);
                    }}
                    className={SELECT_CLS}
                  >
                    <option value="">Stickman (default)</option>
                    {customCastAssets().some((a) => a.kind === 'human') && (
                      <optgroup label="Buatan kamu (tab Pemeran)">
                        {customCastAssets()
                          .filter((a) => a.kind === 'human')
                          .map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                      </optgroup>
                    )}
                    <optgroup label="Bawaan (film)">
                      {CAST.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} · {c.role}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </BlenderPropRow>
                <BlenderPropRow label="Horse">
                  <select
                    title="Warna & corak kuda"
                    value={coatId}
                    onChange={(e) => {
                      const v = e.target.value as HorseCoatId;
                      engine.setHorseCoat(v);
                      setCoatId(v);
                      saveLook(lookId, v);
                    }}
                    className={SELECT_CLS}
                  >
                    {(Object.keys(HORSE_COATS) as HorseCoatId[]).map((id) => (
                      <option key={id} value={id}>
                        {HORSE_COATS[id].label}
                      </option>
                    ))}
                  </select>
                </BlenderPropRow>

                {(() => {
                  const rv = engine.riderVehicle();
                  if (!rv) return null;
                  const hud = rv.hud();
                  const st = tel.riderState;
                  return (
                    <div className="mt-1 rounded-[3px] bg-[#232323] px-2 py-1.5 text-[11px] text-[#DADADA]">
                      <div className="mb-1 flex items-center justify-between">
                        <span className="font-medium text-[#F2B705]">{rv.label}</span>
                        <span className="font-mono text-[10px] uppercase text-[#9E9E9E]">
                          {st === 'approach' ? 'jalan ke kendaraan' : st === 'boarding' ? 'naik' : st === 'exiting' ? 'turun' : 'mengemudi'}
                        </span>
                      </div>
                      <div className="mb-1 grid grid-cols-3 gap-1 font-mono text-[10.5px] text-[#BDBDBD]">
                        <span>{hud.speedKmh.toFixed(0)} km/h</span>
                        <span>Gigi {hud.gear}</span>
                        <span>{hud.kind === 'pickup' ? `${Math.round(hud.rpm)} rpm` : `${hud.payloadT.toFixed(1)} t`}</span>
                      </div>
                      <div className="mb-1 truncate text-[10px] text-[#9E9E9E]">{hud.extra}</div>
                      {rv.tunables().map((t) => (
                        <BlenderPropRow key={t.key} label={t.label}>
                          <BlenderScrub label="" value={t.get()} min={t.min} max={t.max} step={t.step} unit={` ${t.unit}`} onChange={(v) => { t.set(v); setTel(engine.getTelemetry()); }} />
                        </BlenderPropRow>
                      ))}
                      <button
                        type="button"
                        disabled={st !== 'seated'}
                        onClick={() => engine.requestExitVehicle()}
                        className="mt-1 h-[22px] w-full cursor-pointer rounded-[3px] bg-[#545454] text-[11px] text-[#EAEAEA] hover:bg-[#656565] disabled:cursor-default disabled:opacity-50"
                      >
                        Turun [E]
                      </button>
                    </div>
                  );
                })()}

                {settings.playtestMode === 'human' ? (
                  <div className="grid grid-cols-2 gap-1 pt-0.5">
                    <button
                      type="button"
                      onClick={() => engine.interactMountOrDismount()}
                      className="h-[22px] cursor-pointer rounded-[3px] bg-[#545454] px-2 text-[11px] text-[#EAEAEA] hover:bg-[#656565]"
                    >
                      {tel.rideState === 'mounted'
                        ? 'Dismount [E]'
                        : tel.canMountHorse
                        ? 'Mount Horse [E]'
                        : 'Whistle [H]'}
                    </button>
                    <button
                      type="button"
                      onClick={() => upd({ horseAutoRoam: !settings.horseAutoRoam })}
                      className={`h-[22px] cursor-pointer rounded-[3px] px-2 text-[11px] ${
                        settings.horseAutoRoam
                          ? 'bg-[#4772B3] text-white'
                          : 'bg-[#545454] text-[#EAEAEA] hover:bg-[#656565]'
                      }`}
                    >
                      {settings.horseAutoRoam ? 'Horse AI: On [G]' : 'Horse AI: Off [G]'}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1 pt-0.5">
                    <button
                      type="button"
                      onClick={() => engine.horseLoco.triggerSpaceAction()}
                      className="h-[22px] cursor-pointer rounded-[3px] bg-[#545454] px-2 text-[11px] text-[#EAEAEA] hover:bg-[#656565]"
                    >
                      Rear / Jump [Space]
                    </button>
                    <button
                      type="button"
                      onClick={() => engine.placeHorseBesidePlayer()}
                      className="h-[22px] cursor-pointer rounded-[3px] bg-[#545454] px-2 text-[11px] text-[#EAEAEA] hover:bg-[#656565]"
                    >
                      Bring to Rider
                    </button>
                  </div>
                )}
              </BlenderSection>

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
                <BlenderPropRow label="Time Scale [T]">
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
                <div className="grid grid-cols-4 gap-1 pb-0.5">
                  {[0.1, 0.2, 0.5, 1.0].map((rate) => {
                    const active = Math.abs(settings.timeScale - rate) < 0.02;
                    return (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => upd({ timeScale: rate })}
                        className={`h-[20px] cursor-pointer rounded-[3px] font-mono text-[10px] ${
                          active
                            ? 'bg-[#4772B3] font-medium text-white'
                            : 'bg-[#484848] text-[#DCDCDC] hover:bg-[#5A5A5A]'
                        }`}
                      >
                        {rate === 1 ? '1.0×' : `${rate}×`}
                      </button>
                    );
                  })}
                </div>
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
                    Jump / Climb (Space)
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

                {session.file.map.base === 'town' && (
                  <BlenderCheck
                    label="Granite City · Figuran"
                    checked={session.file.map.townExtras !== false}
                    onChange={(v) => session.setMapFlags({ townExtras: v })}
                  />
                )}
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
