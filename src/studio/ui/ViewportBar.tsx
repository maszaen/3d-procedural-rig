/** Bar di atas viewport: sedang melihat lewat apa, lalu kecepatan terbang, overlay, shading, dan suasana. */
import { useSyncExternalStore } from 'react';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { IconCamera, IconOverlays, IconShadingMaterial, IconShadingRendered, IconShadingSolid, IconShadingWire, IconView3D } from './BlenderIcons';
import { BlenderScrub } from './BlenderWidgets';
import { useLive, Watch, type Signal } from './live';
import { LookPresetSelect } from './LookPanel';
import { cameraLabel, type PlaytestHud } from './PlaytestHud';
import { Dropdown, type MenuList } from './Popup';

export type ShadingId = 'wire' | 'solid' | 'material' | 'rendered';
const SHADINGS: Array<[ShadingId, string, typeof IconShadingWire]> = [
  ['wire', 'Wireframe: outlines only, so you can see through walls (to place cameras or actors behind buildings)', IconShadingWire],
  ['solid', 'Solid: plain grey without textures, for blocking (slightly lighter than Material)', IconShadingSolid],
  ['material', 'Material Preview: textures and working colors without the heavy post effects', IconShadingMaterial],
  ['rendered', 'Rendered (Final Look): Contact AO, Sunlight Bloom, IBL Reflections, Filmic Color Grading, DOF & Motion Blur', IconShadingRendered],
];
const SPEEDS = [['Precise', 2, 8], ['Medium', 12, 45], ['Fast', 32, 120], ['Turbo', 70, 280]] as const;
const TPS_ANGLES = [['moba', 'MOBA 35mm'], ['side', 'Side 50mm'], ['cinema85', 'Cinema 85mm'], ['orthoTop', 'Ortho Top']] as const;
const POSE_ANGLES = [['sideRight', 'Side Right'], ['sideLeft', 'Side Left'], ['front34', '3/4 Front'], ['back34', '3/4 Back'], ['free', 'Free (WASD)']] as const;
const HORSE_ANGLES = [['hero34', '3/4 Hero'], ['front', 'Front'], ['sideLeft', 'Side Left'], ['sideRight', 'Side Right'], ['rear', 'Rear'], ['headClose', 'Head Detail'], ['tackClose', 'Saddle Detail']] as const;

interface Props {
  session: RigmoSession;
  stage: RigmoStage;
  hud: Signal<PlaytestHud>;
  shading: ShadingId;
  onShading: (id: ShadingId) => void;
  fullscreen: boolean;
  onFullscreen: () => void;
}

export function ViewportBar({ session, stage, hud, shading, onShading, fullscreen, onFullscreen }: Props) {
  const { studioMode: mode } = session, { jointLabStore: pose, horseLabStore: horse, engine } = stage;
  const playAngles = (h: PlaytestHud): MenuList => [
    { label: 'Third Person', on: h.follow && h.preset === 'tps', run: () => { engine.applyCameraPreset('tps'); engine.requestMouseLook(); } },
    {
      label: 'Spectator (Free Fly)', on: !h.follow,
      run: () => {
        engine.cam.setFollow(false);
        engine.set({ follow: false, projection: 'perspective', aspect: 'window' });
        engine.requestMouseLook();
      },
    },
    '-',
    { heading: 'Fixed Angle Presets' },
    ...TPS_ANGLES.map(([id, label]) => ({ label, on: h.follow && h.preset === id, run: () => engine.applyCameraPreset(id) })),
  ];
  const chip = (on: boolean) => `flex h-[20px] cursor-pointer items-center justify-center rounded-[3px] ${on ? 'bg-[#4772B3] text-white' : 'bg-[#3D3D3D] text-[#CCCCCC] hover:bg-[#4D4D4D]'}`;
  return (
    <div className="flex h-[28px] shrink-0 items-center justify-between gap-3 border-b border-[#161616] bg-[#2B2B2B] px-2 text-[11px]">
      <div className="flex min-w-0 items-center gap-2">
        {mode === 'playtest' && <Watch of={hud}>{(h) => <Dropdown label={`Camera: ${cameraLabel(h)}`} width={185} items={() => playAngles(h)} />}</Watch>}
        {mode === 'jointlab' && (
          <Dropdown
            label={`Camera: ${POSE_ANGLES.find(([id]) => id === pose.cameraMode)?.[1] ?? 'Free (WASD)'}`}
            width={175}
            items={() => [...POSE_ANGLES.map(([id, label]) => ({ label, on: pose.cameraMode === id, run: () => pose.setCameraMode(id) })), '-', { label: 'Focus Character', meta: 'F', run: () => stage.jointLabStage.focusCameraOnCharacterNow() }]}
          />
        )}
        {mode === 'horselab' && (
          <Dropdown
            label={`Camera: ${HORSE_ANGLES.find(([id]) => id === horse.camPreset)?.[1] ?? 'Free Orbit'}`}
            width={180}
            items={() => [
              ...HORSE_ANGLES.map(([id, label]) => ({ label, on: horse.camPreset === id, run: () => { horse.setCamPreset(id); stage.horseLabStage.applyCameraPresetNow(id); } })),
              '-',
              { label: 'Auto-Turntable 360°', on: horse.turntable, run: () => horse.setTurntable(!horse.turntable) },
            ]}
          />
        )}
        <ViewInfo session={session} stage={stage} hud={hud} />
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {(mode === 'animate' || mode === 'playtest') && (
          <Dropdown
            align="right"
            width={252}
            label={<span className="tabular-nums">Speed {session.spectatorSpeed} <span className="opacity-50">/</span> ⇧{session.spectatorShiftSpeed}</span>}
            title="Spectator speed (without and with Shift), for the free spectator and the camera spectator"
          >
            {() => <SpeedPanel session={session} stage={stage} />}
          </Dropdown>
        )}
        {(mode === 'animate' || mode === 'jointlab') && (
          <button type="button" onClick={() => session.setShowOverlays(!session.showOverlays)} title="Show Overlays (Gizmos, Joint Handles & Motion Paths)" className={`w-[24px] ${chip(session.showOverlays)}`}>
            <IconOverlays width={13} height={13} />
          </button>
        )}
        {mode === 'playtest' && (
          <button
            type="button"
            title="Fullscreen (game mode): Third Person camera, Rendered shading, and nothing off-screen or too small is drawn. Esc to leave."
            onClick={onFullscreen}
            className={`gap-1 px-1.5 text-[10.5px] ${chip(fullscreen)}`}
          >
            <span className="text-[12px] leading-none">⛶</span>
            Fullscreen
          </button>
        )}
        <div className="flex items-center gap-px overflow-hidden rounded-[3px] bg-[#1D1D1D]">
          {SHADINGS.map(([id, title, Icon]) => (
            <button key={id} type="button" title={title} onClick={() => onShading(id)} className={`w-[22px] !rounded-none ${chip(shading === id)}`}>
              <Icon width={13} height={13} />
            </button>
          ))}
        </div>
        <div className="w-[128px]"><LookPresetSelect session={session} /></div>
      </div>
    </div>
  );
}

/** Pengganti tulisan yang dulu melayang di pojok viewport. Menyegarkan dirinya sendiri. */
function ViewInfo({ session, stage, hud }: Pick<Props, 'session' | 'stage' | 'hud'>) {
  useLive(session, { now: () => `${session.exactFrame}|${session.editRev}|${session.selectedCameraId}|${session.selectedCamera.name}|${session.activeCameraAtPlayhead.id}|${session.viewMode}` });
  const h = useSyncExternalStore(hud.subscribe, () => hud.value), { studioMode: mode, selectedCamera: cam } = session;
  const say = (head: string, rest: string, tone = 'text-[#9E9E9E]', Icon = IconView3D) => (
    <span data-view-info="1" className="flex min-w-0 items-center gap-[6px] whitespace-nowrap" title={`${head}. ${rest}`}>
      <Icon width={13} height={13} className="shrink-0 text-[#9E9E9E]" />
      <span className="shrink-0 text-[#DADADA]">{head}</span>
      <span className={`min-w-0 truncate tabular-nums ${tone}`}>{rest}</span>
    </span>
  );
  if (mode === 'playtest') {
    const free = !h.follow || h.preset === 'tps', aims = h.follow && h.actorMode === 'human' && h.rideState === 'unmounted' && h.riderState === 'none' && !h.train?.driving;
    return say(
      !h.follow ? 'Live Sandbox · Spectator' : h.preset === 'tps' ? 'Live Sandbox · Third Person' : `Live Sandbox · Preset (${h.preset.toUpperCase()})`,
      `${!free ? 'Fixed Angle Preset (No Rotate / Pan)' : h.mouseLook ? '[Esc] Unlock Mouse Cursor' : 'Click Viewport to Rotate Camera'}${aims ? `   [Caps Lock] Aim ${h.aiming ? 'ON' : 'OFF'}` : ''}`,
      free ? (h.mouseLook ? 'text-[#57B87B]' : 'text-[#FFAF29]') : undefined
    );
  }
  if (mode === 'jointlab') {
    const { jointLabStore: s } = stage;
    return say(`Motion Review [${s.currentSpec.code}] · ${s.currentSpec.title}`, `Speed ${s.playbackRate.toFixed(2)}× · [1-4] Slow-Mo · [Space] Play · [R] Restart`);
  }
  if (mode === 'horselab') {
    const { horseLabStore: s } = stage;
    return say(`Horse Model Lab · ${session.map.name}`, `Coat: ${s.coatId} · Saddle: ${s.tack.saddleStyle} · Mane: ${s.hair.maneStyle}`);
  }
  const live = session.activeCameraAtPlayhead, pose = session.evalCameraAtCurrentFrame(live.id), through = session.viewMode === 'viewfinder' && pose;
  const keyed = (['position', 'aim', 'lens', 'shake'] as const).some((ch) => session.hasKeyAtFrame(cam.id, ch));
  return say(
    through ? 'Camera Perspective' : 'User Perspective',
    `${through ? `${pose.cameraName} (${Math.round(pose.focal)}mm)   ` : ''}(${session.frame})${!through || cam.id !== live.id ? ` ${cam.name}` : ''}`,
    keyed ? 'text-[#FFAF29]' : 'text-[#B4B4B4]',
    through ? IconCamera : IconView3D
  );
}

function SpeedPanel({ session, stage }: { session: RigmoSession; stage: RigmoStage }) {
  const set = (slow?: number, fast?: number) => {
    session.setSpectatorSpeed(slow, fast);
    if (slow !== undefined) stage.engine.cam.flySpeed = slow;
    if (fast !== undefined) stage.engine.cam.flyShiftSpeed = fast;
  };
  return (
    <div data-speed-panel="1" className="p-[6px]">
      <div className="mb-2 flex items-center justify-between">
        <span>Spectator Speed</span>
        <span className="text-[10px] text-[#8E8E8E]">meters per second</span>
      </div>
      <div className="mb-2.5 grid grid-cols-4 gap-1">
        {SPEEDS.map(([label, slow, fast]) => (
          <button
            key={label}
            type="button"
            title={`${slow} m/s, with Shift ${fast} m/s`}
            onClick={() => set(slow, fast)}
            className={`cursor-pointer rounded-[3px] py-1 text-center text-[10px] ${session.spectatorSpeed === slow && session.spectatorShiftSpeed === fast ? 'bg-[#4772B3] text-white' : 'bg-[#3A3A3A] text-[#D0D0D0] hover:bg-[#4A4A4A]'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="space-y-1.5">
        <BlenderScrub label="Without Shift" value={session.spectatorSpeed} min={0.5} max={250} step={0.1} digits={1} unit=" m/s" onChange={(v) => set(v)} />
        <BlenderScrub label="With Shift" value={session.spectatorShiftSpeed} min={1} max={600} step={0.1} digits={1} unit=" m/s" onChange={(v) => set(undefined, v)} />
      </div>
    </div>
  );
}
