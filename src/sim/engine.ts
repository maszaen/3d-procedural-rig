/**
 * engine.ts — Menyatukan renderer, scene, karakter, kamera, gizmo 3D, input (WASD + drag badan + klik lantai
 *             + kamera Blender ramah trackpad), tema Studio Gelap / Siang Terang, dan post-processing GPU.
 *
 * Loop: akumulator waktu-tetap. Setiap tick tetap (1/120 s):
 *      director.tick → loco.step (badan) → rig.update (anggota tubuh)
 * Render hanya MEMBACA hasil. Frame-rate render tidak mempengaruhi hasil simulasi sama sekali.
 */
import { runSteps, runStepsAsync, type BuildSteps } from './steps';
import { runPreRenderHooks } from './filmAnimators';
import { WP07_FILM_ID } from './wPit07/plan';
import * as THREE from 'three';
import { VehicleManager, type VehicleHud, type Vehicle } from './vehicles/vehicleManager';
import { DECK, DRIVE } from './train';
import { carPoint } from './trainBoarding';
import { ROUTE_LENGTH, STOPS } from './railway';
import { VehicleRider, type RiderState } from './vehicles/riderAnim';
import { GOLD_MINE_MAP_ID, GM_VEHICLE_SPAWNS, GM_COLLIDERS } from './goldMine';
import { NUCLEON_WORLD_MAP_ID, NW_VEHICLE_SPAWNS, NW_COLLIDERS } from './nucleonWorld';
import type { StaticCollider } from './vehicles/vehiclePhysics';
import { OverlayCompositor, type OverlayDraw, type OverlayResult } from '../studio/filmOverlay';
import { DIM, IDLE_HIP_H } from './dims';
import { Terrain } from './terrain';
import { BODY_R, Locomotion, V_WALK_MAX } from './locomotion';
import { NAV_R } from './nav';
import { NavSystem } from './nav';
import { Rig } from './rig';
import { StickmanView } from './view';
import { Director, Step } from './director';
import {
  buildTerrain,
  buildSpecTerrain,
  createWorld,
  createWorldFromSpecSteps,
  describeZone,
  MAP_INFO,
  navBoundsForSpec,
  MapId,
  SceneTheme,
  World,
  type RigmoMapSpec,
} from './world';
import { CameraRig, fovFromFocal, focalFromFov, Projection } from './cameraRig';
import { PostFX } from './post';
import { SimGizmos } from './gizmos';
import { ActionMachine, type ActionState, type LandingVariant } from './actionMachine';
import type { ActionConfig } from './actionConfig';
import type { DynamicCollider } from './ragdoll';
import { bakeRagdollClip, type BakedRagdollClip } from './ragdollBaker';
import { blendWorldPoses, captureWorldPose, copyWorldPose, createWorldPose, writeWorldPoseToRig } from './worldPose';
import { evalArenaHazards } from './hazards';
import { ArenaNpcManager, resolveCharacterCollisions, type CharacterActor } from './npcs';
import { HorseModel, DEFAULT_HORSE_TACK } from './horseModel';
import { chunkLargeMeshes, ScreenSizeCuller } from './spatialChunks';
import { findLook } from '../studio/castAssets';
import { Wardrobe, disposeTree } from '../studio/models';
import type { HorseCoatId } from './horseCustomization';
import { HorseLocomotion, type HorseGaitLabel } from './horseLocomotion';
import { SaddleTransfer, type TransferPrompt } from './saddleTransfer';
import { HorseMountController, type RideState } from './horseRider';
import { HorseDustVFX } from './horseDust';

export type PlaytestActorMode = 'human' | 'horse';

export const FIXED_DT = 1 / 120;
const ENGINE_STORAGE_KEY = 'rigmo.max.engine.v2';

interface PersistedEngineState {
  settings: Partial<Settings>;
  camYaw?: number;
  camPitch?: number;
  camDist?: number;
  flySpeed?: number;
  flyPos?: [number, number, number];
  player?: {
    mapKey: string;
    x: number;
    y: number;
    z: number;
    heading: number;
  };
  horse?: {
    mapKey: string;
    x: number;
    y: number;
    z: number;
    heading: number;
  };
}

export type AspectKey = 'window' | '2.39:1' | '21:9' | '16:9' | '4:3' | '1:1' | '9:16';
export const ASPECT_KEYS: AspectKey[] = ['window', '2.39:1', '21:9', '16:9', '4:3', '1:1', '9:16'];
export const ASPECTS: Record<AspectKey, number | null> = {
  window: null,
  '2.39:1': 2.39,
  '21:9': 21 / 9,
  '16:9': 16 / 9,
  '4:3': 4 / 3,
  '1:1': 1,
  '9:16': 9 / 16,
};

/** Ukuran monitor PiP (px) mengikuti rasio film: lebar 180–288 (25% viewport) untuk landscape, tinggi ≤ 200 untuk portrait. */
export function pipSize(viewW: number, aspect: number) {
  const a = Math.max(0.3, aspect || 16 / 9);
  let w = Math.round(Math.min(288, Math.max(180, viewW * 0.25)));
  let h = Math.round(w / a);
  if (h > 200) {
    h = 200;
    w = Math.round(h * a);
  }
  return { w, h };
}

export type ClickFloorMode = 'move' | 'waypoint' | 'off';
export type CameraPresetId = 'tps' | 'moba' | 'side' | 'cinema85' | 'orthoTop';

export interface Settings {
  map: MapId;
  theme: SceneTheme;
  playtestMode: PlaytestActorMode;
  horseSpeed: number;
  horseAutoRoam: boolean;
  speed: number;
  agility: number;
  timeScale: number;
  clickFloorMode: ClickFloorMode;
  arenaNpcs: boolean;
  showGaitGizmos: boolean;
  showWaypoints: boolean;
  showFocusPlane: boolean;
  cameraPreset: CameraPresetId;
  mouseSensitivity: number;
  /** Pengali sensitivitas sumbu horizontal (yaw) & vertikal (pitch) mouse-look. */
  mouseSensX: number;
  mouseSensY: number;
  invertY: boolean;
  /** Kamera TPS ikut rotasi karakter: gerak mouse melepas follow, kembali setelah `followRotationDelay` detik tanpa mouse. */
  followRotation: boolean;
  followRotationDelay: number;
  /** Laju kembali ke belakang karakter (1 = normal). */
  followRotationSpeed: number;
  follow: boolean;
  focal: number;
  fov: number;
  distance: number;
  focusDist: number;
  autoFocus: boolean;
  aperture: number;
  roll: number;
  motionBlur: number;
  shake: number;
  exposure: number; // EV (-3 .. +3)
  smoothing: number;
  near: number;
  far: number;
  aspect: AspectKey;
  letterbox: boolean;
  projection: Projection;
}

export interface PlaytestInputLogEntry {
  id: number;
  relSec: number;
  clock: string;
  action: 'DOWN' | 'UP';
  keyLabel: string;
  holdMs: number | null;
  heldNow: string[];
  speed: number;
  headingDeg: number;
  bankDeg: number;
  turnRateDeg: number;
}

const MAX_INPUT_LOGS = 60;

export interface Telemetry {
  fps: number;
  speed: number;
  leanDeg: number;
  gait: 'idle' | 'walk' | 'run';
  flight: boolean;
  hopCm: number;
  cadence: number;
  stride: number;
  duty: number;
  pelvisY: number;
  ground: number;
  x: number;
  z: number;
  headingDeg: number;
  walkMax: number;
  legUtilPct: number;
  leftFootGrounded: boolean;
  rightFootGrounded: boolean;
  kneeLDeg: number;
  kneeRDeg: number;
  elbowLDeg: number;
  torsoPitchDeg: number;
  torsoRollDeg: number;
  torsoTwistDeg: number;
  zoneName: string;
  reactionSummary: string;
  state: string;
  actionState: ActionState;
  actionLabel: string;
  actualFallDist: number;
  lastLanding: LandingVariant;
  scriptRunning: boolean;
  activeStepIndex: number;
  mouseLookActive: boolean;
  playtestMode: PlaytestActorMode;
  rideState: RideState;
  supplyJump: TransferPrompt | null;
  canMountHorse: boolean;
  horseDistance: number;
  horseSpeed: number;
  horseGait: HorseGaitLabel;
  horsePaceProgress: number;
  horseAutoRoam: boolean;
  /** kendaraan yang sedang dikemudikan (null = jalan kaki) */
  vehicle: VehicleHud | null;
  /** nama kendaraan terdekat yang bisa dinaiki (tekan E) */
  vehicleNear: string | null;
  /** status pengemudi kendaraan */
  riderState: RiderState;
  /** kereta No. 27 (null = peta tanpa kereta) */
  train: TrainTelemetry | null;
}

export interface TrainTelemetry {
  /** pemain sedang jadi masinis */
  driving: boolean;
  /** berdiri dekat kabin lokomotif & kereta diam → E untuk mengemudi */
  near: boolean;
  mode: 'schedule' | 'manual';
  speedKmh: number;
  throttle: number;
  brake: number;
  nextStop: string | null;
  nextStopM: number | null;
  notice: string;
  /** tempomat (km/h) atau null bila mati */
  cruiseKmh: number | null;
}

/**
 * Kunci pusat kamera bayangan matahari ke grid texel shadow map (di ruang cahaya). Tanpa ini, kotak bayangan yang mengikuti
 * kamera bergeser sub-texel tiap frame → tepi bayangan & shadow acne di dinding curam berkedip di tempat yang sama.
 */
const _snapOut = new THREE.Vector3();
const _snapD = new THREE.Vector3();
const _snapU = new THREE.Vector3();
const _snapV = new THREE.Vector3();
function snapShadowAnchor(sun: THREE.DirectionalLight, x: number, y: number, z: number, ox: number, oy: number, oz: number): THREE.Vector3 {
  const sc = sun.shadow.camera;
  const texel = Math.max(1e-4, (sc.right - sc.left) / Math.max(1, sun.shadow.mapSize.x));
  _snapD.set(ox, oy, oz).normalize();
  _snapU.set(0, 1, 0).cross(_snapD);
  if (_snapU.lengthSq() < 1e-8) _snapU.set(1, 0, 0);
  _snapU.normalize();
  _snapV.copy(_snapD).cross(_snapU).normalize();
  _snapOut.set(x, y, z);
  const pu = _snapOut.dot(_snapU);
  const pv = _snapOut.dot(_snapV);
  const pd = _snapOut.dot(_snapD);
  const su = Math.round(pu / texel) * texel;
  const sv = Math.round(pv / texel) * texel;
  const sd = Math.round(pd / (texel * 8)) * texel * 8;
  return _snapOut.set(0, 0, 0).addScaledVector(_snapU, su).addScaledVector(_snapV, sv).addScaledVector(_snapD, sd);
}

export class Engine {
  openTimeline?:()=>void;
  timeline: {
    beforeFrame(now:number):void;
    drivesActor():boolean;
    filmTimeSec?(): number;
    afterPose():void;
    beforeCamera():void;
    getDynamicColliders?():DynamicCollider[];
    getCharacterActors?():CharacterActor[];
    resolveRenderCamera?(
      dt: number,
      viewportAspect: number
    ): {
      mainCamera: THREE.Camera;
      pipCamera: THREE.Camera | null;
      dofFocus: number;
      dofAperture: number;
      /** f-stop & focal lensa fisik (opsional) → DOF fisik. */
      dofFstop?: number;
      dofFocal?: number;
      motionBlur: number;
      exposure: number;
      hideHelpersForShot?: (hidden: boolean) => void;
      /** Mode shading viewport (hanya tampilan): wire/solid memakai material pengganti sementara. */
      shading?: 'wire' | 'solid' | 'material' | 'rendered';
      /** Rasio film untuk monitor PiP (lebar/tinggi). */
      pipAspect?: number;
    } | null;
    onViewportPointerDown?(e: PointerEvent, ndc: THREE.Vector2, domEl: HTMLElement): boolean;
    onViewportPointerMove?(e: PointerEvent, ndc: THREE.Vector2, dx: number, dy: number, frameH: number): boolean;
    onViewportPointerUp?(e: PointerEvent): boolean;
    onViewportWheel?(delta: number): boolean;
  } | null = null;
  activeMapSpec: RigmoMapSpec | null = null;
  /** Material pengganti viewport (mode shading Wireframe / Solid). */
  private shadeWireMat = new THREE.MeshBasicMaterial({ color: 0xa9b4c2, wireframe: true, transparent: true, opacity: 0.45 });
  private shadeSolidMat = new THREE.MeshLambertMaterial({ color: 0xbdbdbd });
  private shadeWireBg = new THREE.Color(0x232323);
  private shadeSolidBg = new THREE.Color(0x3c3c3c);
  private lastPostCamera: THREE.Camera | null = null;
  container: HTMLElement;
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  terrain: Terrain;
  loco: Locomotion;
  rig: Rig;
  actions: ActionMachine;
  view: StickmanView;
  horseLoco: HorseLocomotion;
  horseView: HorseModel;
  horseDust = new HorseDustVFX();
  mountCtrl = new HorseMountController();
  private readonly transfer = new SaddleTransfer();
  world: World;
  arenaNpcs: ArenaNpcManager | null = null;
  director: Director;
  gizmos: SimGizmos;
  cam = new CameraRig();
  post: PostFX;

  settings: Settings = {
    map: 'arena',
    theme: 'dark',
    playtestMode: 'human',
    horseSpeed: 2.05,
    horseAutoRoam: false,
    speed: 2.0,
    agility: 1.25,
    timeScale: 1,
    clickFloorMode: 'move',
    arenaNpcs: true,
    showGaitGizmos: false,
    showWaypoints: false,
    showFocusPlane: false,
    cameraPreset: 'tps',
    mouseSensitivity: 1.0,
    mouseSensX: 1.0,
    mouseSensY: 1.0,
    invertY: false,
    followRotation: false,
    followRotationDelay: 2.0,
    followRotationSpeed: 1.0,
    follow: true,
    focal: 21,
    fov: fovFromFocal(21),
    distance: 2.85,
    focusDist: 2.85,
    autoFocus: true,
    aperture: 0,
    roll: 0,
    motionBlur: 0,
    shake: 0,
    exposure: 0.1,
    smoothing: 0.14,
    near: 0.1,
    far: 800,
    aspect: 'window',
    letterbox: true,
    projection: 'perspective',
  };

  /** dipanggil saat pengguna mengklik lantai pada mode '+Waypoint' */
  onWaypointAdded: ((x: number, z: number) => void) | null = null;

  simTime = 0;
  /** ruangan interior tempat karakter berada (null = di luar) → cutaway + kamera mengabaikan dindingnya */
  room: string | null = null;
  private previewSteps: Step[] = [];
  private tmpCamDir = new THREE.Vector3();
  private fpsAvg = 60;
  private acc = 0;
  private last = 0;
  private raf = 0;
  private keys = new Set<string>();
  private capsLockOn = false;
  private keyDownPerf = new Map<string, number>();
  /** Sistem Progress Pace Dinamis `Shift` (`0.00..1.00`):
   *   • `0..14%` Walk · `15..42%` Trot/Jog · `43..72%` Canter/Lope · `73..100%` Gallop
   *   • Klik `Shift` menaikkan progress dinamis & mengunci lantai Trot/Jog (`horseJogLatched`) sampai user melepas `WASD` (atau `Ctrl`)! */
  horsePaceProgress = 0;
  private horseJogLatched = false;
  private horseShiftReleasedSec = 0;
  private horseCtrlHeldSec = 0;
  inputLogEnabled = false;
  inputLogs: PlaytestInputLogEntry[] = [];
  private inputLogStartPerf = 0;
  private inputLogSeq = 1;
  private inputLogListeners = new Set<() => void>();
  private manualMove = false;
  private ray = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private dragging = false;
  private hoveringBody = false;
  private grab = new THREE.Vector2();
  private lastPointer = new THREE.Vector2(0, 0);
  private camDrag: 'none' | 'orbit' = 'none';
  private mouseLookFallback = false;
  private floorDown: { x: number; y: number } | null = null;
  private lastXY = { x: 0, y: 0 };
  private frame = { w: 1, h: 1 };
  private focusPt = new THREE.Vector3();
  private renderPose = createWorldPose();
  private tmp2 = new THREE.Vector2();
  private tmp2b = new THREE.Vector2();
  private hazardCols: DynamicCollider[] = [];
  private actorScratch: CharacterActor[] = [];
  private disposeFns: (() => void)[] = [];
  private persistTimer: number | null = null;
  private restoredPlayer: PersistedEngineState['player'] | null = null;
  private restoredHorse: PersistedEngineState['horse'] | null = null;
  private restoredCam: Omit<PersistedEngineState, 'settings' | 'player' | 'horse'> | null = null;

  /** Status pemuatan peta bertahap (loader viewport). `active` = loop simulasi/render dijeda. */
  mapLoad = { active: false, label: '', progress: 0 };
  private queuedMapSpec: RigmoMapSpec | null = null;

  /** `deferMap`: jangan bangun peta berat di konstruktor (arena ringan sebagai pengganti) — peta asli dimuat lewat `loadMapSpecAsync`. */
  constructor(container: HTMLElement, opts: { deferMap?: boolean } = {}) {
    this.container = container;
    this.loadPersistedSettings();
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1;
    r.domElement.style.position = 'absolute';
    r.domElement.style.touchAction = 'none';
    container.appendChild(r.domElement);
    container.style.background = '#000';

    const initMap: MapId = opts.deferMap ? 'arena' : this.settings.map;
    this.terrain = buildTerrain(initMap);
    this.world = createWorld(this.scene, this.terrain, initMap);
    this.partitionWorld();
    this.loco = new Locomotion(this.terrain);
    this.loco.nav = new NavSystem(this.terrain, MAP_INFO[initMap].nav, NAV_R);
    const sp0 = MAP_INFO[initMap].spawn;
    const sp0Rad = (sp0.headingDeg * Math.PI) / 180;
    this.loco.reset(sp0.x, sp0.z, sp0Rad);
    this.rig = new Rig(this.loco);
    this.actions = new ActionMachine(this.loco, this.rig);
    this.view = new StickmanView();
    this.scene.add(this.view.group);

    this.horseLoco = new HorseLocomotion(this.terrain);
    this.horseLoco.nav = this.loco.nav;
    this.horseView = new HorseModel();
    this.horseView.setTack({
      ...DEFAULT_HORSE_TACK,
      saddlebagStyle: 'leather',
      lantern: true,
      bedrollStyle: 'canvas',
    });
    this.scene.add(this.horseView.group);
    this.scene.add(this.horseDust.group);
    this.placeHorseBesidePlayer(sp0.x, sp0.z, sp0Rad, 0);
    this.horseLoco.applyToModel(this.horseView, 1);
    if (this.settings.map === 'arena' && !opts.deferMap) {
      this.arenaNpcs = new ArenaNpcManager(this.terrain, this.loco.nav, this.scene, this.settings.theme);
      this.arenaNpcs.setEnabled(this.settings.arenaNpcs);
    }
    this.gizmos = new SimGizmos(this.scene);
    this.director = new Director(this.loco, this.rig, this.actions);
    this.director.speed = this.settings.speed;

    this.post = new PostFX(r, this.scene, this.cam.camera, 2, 2);
    // Kamera: di luar = jangan tembus bangunan; di dalam ruangan = tetap di dalam kotak ruangan (dinding + plafon)
    this.cam.occluder = (o, d, maxT) => {
      // dinding sekat ruangan sendiri tetap menghalangi (kamera tidak boleh tembus ke kamar sebelah)
      let free = this.terrain.raycastSolids(o.x, o.y, o.z, d.x, d.y, d.z, maxT);
      if (d.y > 0.001 && this.world.train?.cabin(o.x, o.y, o.z)) {
        free = Math.min(free, Math.max(0.28, (4.03 - o.y) / d.y));
      }
      const info = this.room ? this.terrain.rooms.find((r) => r.id === this.room) : undefined;
      if (info) free = Math.min(free, this.terrain.roomExit(info, o.x, o.y, o.z, d.x, d.y, d.z));
      return free;
    };
    this.cam.groundHeightAt = (x, z) => this.terrain.heightAt(x, z);
    const spHeadingRad = (sp0.headingDeg * Math.PI) / 180;
    const initYaw = this.restoredCam?.camYaw ?? spHeadingRad + Math.PI;
    const initPitch = this.restoredCam?.camPitch ?? 0.15;
    const initDist = this.restoredCam?.camDist ?? this.settings.distance;
    this.cam.setAngles(initYaw, initPitch, initDist, true);
    if (this.restoredCam?.flySpeed !== undefined) this.cam.flySpeed = this.restoredCam.flySpeed;
    if (this.restoredCam?.flyPos) this.cam.flyPos.fromArray(this.restoredCam.flyPos);
    this.cam.sTarget.set(sp0.x, 1.52, sp0.z);
    this.applyTheme(this.settings.theme);
    this.applyAll();
    this.layout();
    this.bindInput();
    this.view.apply(this.loco, this.rig, 'idle');
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);

    const onBeforeUnload = () => this.flushPersistedState();
    window.addEventListener('beforeunload', onBeforeUnload);
    this.disposeFns.push(() => window.removeEventListener('beforeunload', onBeforeUnload));

    (window as unknown as { stickman: Director; stickmanEngine: Engine }).stickman = this.director;
    (window as unknown as { stickmanEngine: Engine }).stickmanEngine = this;
  }

  private get currentMapKey(): string {
    return this.activeMapSpec ? `spec:${this.activeMapSpec.id}` : `map:${this.settings.map}`;
  }

  private loadPersistedSettings() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(ENGINE_STORAGE_KEY) : null;
      if (!raw) return;
      const parsed = JSON.parse(raw) as PersistedEngineState;
      if (parsed && typeof parsed === 'object') {
        if (parsed.settings && typeof parsed.settings === 'object') {
          const ps = parsed.settings;
          for (const k of Object.keys(ps) as (keyof Settings)[]) {
            if (ps[k] !== undefined && k in this.settings) {
              (this.settings as unknown as Record<string, unknown>)[k] = ps[k];
            }
          }
          if (ps.focal !== undefined && ps.fov === undefined) {
            this.settings.fov = fovFromFocal(this.settings.focal);
          }
        }
        this.restoredCam = {
          camYaw: parsed.camYaw,
          camPitch: parsed.camPitch,
          camDist: parsed.camDist,
          flySpeed: parsed.flySpeed,
          flyPos: parsed.flyPos,
        };
        if (parsed.player) this.restoredPlayer = parsed.player;
        if (parsed.horse) this.restoredHorse = parsed.horse;
      }
    } catch {
      // Abaikan bila localStorage tidak tersedia / korup
    }
  }

  schedulePersist() {
    if (typeof window === 'undefined') return;
    if (this.persistTimer !== null) return;
    this.persistTimer = window.setTimeout(() => {
      this.persistTimer = null;
      this.flushPersistedState();
    }, 150);
  }

  /** Selama rekam di scene: state pemain sandbox Playtest TIDAK ditimpa ke localStorage. */
  persistLocked = false;

  flushPersistedState() {
    if (this.persistLocked) return;
    try {
      if (typeof localStorage === 'undefined') return;
      const livePlaytest = !this.timeline?.drivesActor();
      const prevRaw = localStorage.getItem(ENGINE_STORAGE_KEY);
      const prev = prevRaw ? (JSON.parse(prevRaw) as PersistedEngineState) : undefined;
      const payload: PersistedEngineState = {
        settings: { ...this.settings, distance: this.cam.dist, follow: this.cam.follow },
        camYaw: livePlaytest ? this.cam.yaw : (prev?.camYaw ?? this.cam.yaw),
        camPitch: livePlaytest ? this.cam.pitch : (prev?.camPitch ?? this.cam.pitch),
        camDist: livePlaytest ? this.cam.dist : (prev?.camDist ?? this.cam.dist),
        flySpeed: this.cam.flySpeed,
        flyPos: livePlaytest
          ? [this.cam.flyPos.x, this.cam.flyPos.y, this.cam.flyPos.z]
          : (prev?.flyPos ?? [this.cam.flyPos.x, this.cam.flyPos.y, this.cam.flyPos.z]),
        player: livePlaytest
          ? {
              mapKey: this.currentMapKey,
              x: +this.loco.x.toFixed(3),
              y: +this.loco.groundS.value.toFixed(3),
              z: +this.loco.z.toFixed(3),
              heading: +this.loco.heading.toFixed(4),
            }
          : prev?.player,
        horse: livePlaytest
          ? {
              mapKey: this.currentMapKey,
              x: +this.horseLoco.x.toFixed(3),
              y: +this.horseLoco.groundY.toFixed(3),
              z: +this.horseLoco.z.toFixed(3),
              heading: +this.horseLoco.heading.toFixed(4),
            }
          : prev?.horse,
      };
      this.restoredCam = {
        camYaw: payload.camYaw,
        camPitch: payload.camPitch,
        camDist: payload.camDist,
        flySpeed: payload.flySpeed,
        flyPos: payload.flyPos,
      };
      if (payload.player) this.restoredPlayer = payload.player;
      if (payload.horse) this.restoredHorse = payload.horse;
      localStorage.setItem(ENGINE_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Abaikan kuota / sandbox
    }
  }

  /** Menempatkan kuda dengan rapi ~2.0m di samping kanan-depan karakter (bebas tembok). */
  placeHorseBesidePlayer(px = this.loco.x, pz = this.loco.z, pHeading = this.loco.heading, py = this.loco.groundS.value) {
    const cs = Math.cos(pHeading);
    const sn = Math.sin(pHeading);
    const candidates: Array<[number, number]> = [
      [-cs * 1.95 + sn * 0.45, sn * 1.95 + cs * 0.45],
      [cs * 1.95 + sn * 0.45, -sn * 1.95 + cs * 0.45],
      [sn * 2.2, cs * 2.2],
    ];
    let hx = px + candidates[0][0];
    let hz = pz + candidates[0][1];
    for (const [ox, oz] of candidates) {
      const cx = px + ox;
      const cz = pz + oz;
      this.terrain.refY = py;
      const col = this.terrain.collideCircle(cx, cz, 0.44);
      if (Math.hypot(col.x - cx, col.z - cz) < 0.08) {
        hx = col.x;
        hz = col.z;
        break;
      }
    }
    this.horseLoco.reset(hx, hz, pHeading, py);
  }

  /** Pulihkan posisi karakter & kamera Playtest terakhir dari localStorage bila masih di peta yang sama. */
  restorePlaytestSnapshotForCurrentMap(): boolean {
    const p = this.restoredPlayer;
    const rh = this.restoredHorse;
    const rc = this.restoredCam;
    if (rc) {
      const dist = rc.camDist ?? this.settings.distance;
      this.cam.dist = dist;
      this.settings.distance = dist;
      if (rc.flySpeed !== undefined) this.cam.flySpeed = rc.flySpeed;
      if (rc.flyPos) this.cam.flyPos.fromArray(rc.flyPos);
      if (rc.camYaw !== undefined && rc.camPitch !== undefined) {
        this.cam.setAngles(rc.camYaw, rc.camPitch, dist, true);
      }
    }
    this.applyAll();
    if (p && p.mapKey === this.currentMapKey) {
      this.mountCtrl.forceUnmounted(this.horseLoco);
      this.cancelRestPose();
      this.loco.reset(p.x, p.z, p.heading, p.y);
      this.actions.reset();
      if (rh && rh.mapKey === this.currentMapKey && Math.hypot(rh.x - p.x, rh.z - p.z) < 35) {
        this.horseLoco.reset(rh.x, rh.z, rh.heading, rh.y);
      } else {
        this.placeHorseBesidePlayer(p.x, p.z, p.heading, p.y);
      }
      this.horseLoco.applyToModel(this.horseView, 1);
      const activeX = this.settings.playtestMode === 'horse' ? this.horseLoco.x : p.x;
      const activeZ = this.settings.playtestMode === 'horse' ? this.horseLoco.z : p.z;
      const activeY = this.settings.playtestMode === 'horse' ? this.horseLoco.groundY : p.y;
      const pivotY = activeY + (this.settings.cameraPreset === 'tps' ? 1.52 : 1.02);
      this.cam.sTarget.set(activeX, pivotY, activeZ);
      return true;
    }
    return false;
  }

  setPreviewSteps(steps: Step[]) {
    this.previewSteps = steps;
  }

  /** Muat spesifikasi Map deklaratif dari file `.rigmo` (`empty`, `arena`, atau `town` + elemen tambahan). */
  loadMapSpec(spec: RigmoMapSpec) {
    // pemuatan bertahap sedang berjalan → antrekan (dimuat begitu yang sekarang selesai), jangan bentrok
    if (this.mapLoad.active) {
      this.queuedMapSpec = spec;
      return;
    }
    runSteps(this.loadMapSpecSteps(spec));
  }

  /**
   * Muat peta BERTAHAP: browser sempat menggambar UI & loader di antara tahap (tidak layar hitam membeku).
   * Selama memuat, loop simulasi/render dijeda (`mapLoad.active`). `onDone` dipanggil setelah peta siap.
   */
  async loadMapSpecAsync(spec: RigmoMapSpec, onDone?: () => void) {
    if (this.mapLoad.active) {
      this.queuedMapSpec = spec;
      return;
    }
    const KEY = 'rigmo.mapLoadSteps';
    const total = Math.max(4, Number(localStorage.getItem(KEY)) || 20);
    this.mapLoad = { active: true, label: 'Menyiapkan medan', progress: 0 };
    let n = 0;
    try {
      await runStepsAsync(this.loadMapSpecSteps(spec), (label, i) => {
        n = i;
        this.mapLoad = { active: true, label, progress: Math.min(0.97, i / total) };
      });
      localStorage.setItem(KEY, String(n));
    } finally {
      this.mapLoad = { active: false, label: '', progress: 1 };
      this.last = performance.now();
    }
    const q = this.queuedMapSpec;
    this.queuedMapSpec = null;
    if (q) runSteps(this.loadMapSpecSteps(q));
    onDone?.();
  }

  private *loadMapSpecSteps(spec: RigmoMapSpec): BuildSteps<void> {
    this.cancelRestPose();
    this.director.cancel();
    this.mountCtrl.forceUnmounted(this.horseLoco);
    this.arenaNpcs?.dispose(this.scene);
    this.arenaNpcs = null;
    this.world.dispose(this.scene);
    this.activeMapSpec = spec;
    this.settings.theme = spec.theme;
    if (spec.base === 'arena' || spec.base === 'town') {
      this.settings.map = spec.base;
    }
    this.terrain = buildSpecTerrain(spec);
    this.loco.terrain = this.terrain;
    this.loco.nav = new NavSystem(this.terrain, navBoundsForSpec(spec), NAV_R);
    this.horseLoco.terrain = this.terrain;
    this.horseLoco.nav = this.loco.nav;
    this.world = yield* createWorldFromSpecSteps(this.scene, this.terrain, spec);
    this.partitionWorld();
    if (spec.id === GOLD_MINE_MAP_ID) {
      this.setupVehicles(GM_VEHICLE_SPAWNS, GM_COLLIDERS);
    } else if (spec.id === NUCLEON_WORLD_MAP_ID) {
      this.setupVehicles(NW_VEHICLE_SPAWNS, NW_COLLIDERS);
    } else {
      this.setupVehicles(null);
    }
    if (spec.base === 'arena') {
      this.arenaNpcs = new ArenaNpcManager(this.terrain, this.loco.nav, this.scene, this.settings.theme);
      this.arenaNpcs.setEnabled(!!spec.arenaNpcs);
    }
    this.room = null;
    this.applyTheme(this.settings.theme);
    const spRad = (spec.spawn.headingDeg * Math.PI) / 180;
    this.loco.reset(spec.spawn.x, spec.spawn.z, spRad, spec.spawn.y ?? 0);
    this.actions.reset();
    this.placeHorseBesidePlayer(spec.spawn.x, spec.spawn.z, spRad, spec.spawn.y ?? 0);
    this.horseLoco.applyToModel(this.horseView, 1);
    this.world.targetMarker.visible = false;
  }

  /** Statistik partisi spasial peta aktif (mesh raksasa yang dipecah → potongan yang bisa di-cull per frustum). */
  worldChunkStats = { meshes: 0, chunks: 0 };
  /** Pecah mesh statis raksasa jadi potongan grid sekali per pemuatan peta: bagian di luar layar tidak dirender. */
  private partitionWorld() {
    this.worldChunkStats = chunkLargeMeshes(this.world.group);
    this.screenCull.attach(this.world.group);
  }

  /** Culling ukuran-layar untuk mode game (fullscreen): objek kecil yang jauh (< 1.5 px) tidak digambar. */
  readonly screenCull = new ScreenSizeCuller();
  gameMode = false;
  setGameMode(on: boolean) {
    this.gameMode = on;
    this.screenCull.setActive(on);
  }

  /* ───────── kostum pemain & kuda (playtest) ───────── */
  playerLookId: string | null = null;
  private playerWardrobe: Wardrobe | undefined;
  /** Ganti kostum pemain ke karakter CAST (`null` = stickman polos). Hanya view yang ditukar; fisika/posisi tetap. */
  setPlayerLook(id: string | null) {
    const look = id ? findLook(id) : undefined;
    const nextId = look?.id ?? null;
    if (nextId === this.playerLookId) return;
    const old = this.view;
    const v = new StickmanView();
    v.setTheme(this.settings.theme);
    this.playerWardrobe = look ? new Wardrobe(look, v) : undefined;
    v.group.visible = old.group.visible;
    this.scene.remove(old.group);
    disposeTree(old.group);
    this.scene.add(v.group);
    this.view = v;
    this.playerLookId = nextId;
  }

  getHorseCoat(): HorseCoatId {
    return this.horseView.getCoat();
  }
  setHorseCoat(id: HorseCoatId) {
    this.horseView.setCoat(id);
  }

  /** Ganti peta: bangun ulang terrain (lantai + dinding padat) & visual, lalu taruh karakter di titik spawn. */
  private loadMap(map: MapId) {
    this.activeMapSpec = null;
    this.director.cancel();
    this.mountCtrl.forceUnmounted(this.horseLoco);
    this.arenaNpcs?.dispose(this.scene);
    this.arenaNpcs = null;
    this.world.dispose(this.scene);
    this.terrain = buildTerrain(map);
    this.loco.terrain = this.terrain;
    this.loco.nav = new NavSystem(this.terrain, MAP_INFO[map].nav, NAV_R);
    this.horseLoco.terrain = this.terrain;
    this.horseLoco.nav = this.loco.nav;
    this.world = createWorld(this.scene, this.terrain, map);
    this.partitionWorld();
    this.setupVehicles(null);
    if (map === 'arena') {
      this.arenaNpcs = new ArenaNpcManager(this.terrain, this.loco.nav, this.scene, this.settings.theme);
      this.arenaNpcs.setEnabled(this.settings.arenaNpcs);
    }
    this.room = null;
    this.applyTheme(this.settings.theme);
    this.resetCharacter();
  }

  private applyTheme(theme: SceneTheme) {
    this.world.setTheme(this.scene, this.renderer, theme);
    this.view.setTheme(theme);
    this.horseView.setTheme(theme);
    this.horseDust.setTheme(theme);
    this.arenaNpcs?.setTheme(theme);
  }

  /* ───────── pengaturan & preset kamera ───────── */
  set(p: Partial<Settings>) {
    const s = this.settings;
    const prevTheme = s.theme;
    const prevMap = s.map;
    if (p.focal !== undefined) {
      s.focal = p.focal;
      s.fov = fovFromFocal(p.focal);
    }
    if (p.fov !== undefined) {
      s.fov = p.fov;
      s.focal = focalFromFov(p.fov);
    }
    for (const k of Object.keys(p) as (keyof Settings)[]) {
      if (k === 'focal' || k === 'fov') continue;
      (s as unknown as Record<string, unknown>)[k] = p[k];
    }
    if (p.distance !== undefined) this.cam.dist = p.distance;
    if (p.arenaNpcs !== undefined) this.arenaNpcs?.setEnabled(p.arenaNpcs);
    if (s.map !== prevMap) this.loadMap(s.map);
    else if (s.theme !== prevTheme) this.applyTheme(s.theme);
    this.applyAll();
    if (p.aspect !== undefined || p.letterbox !== undefined) this.layout();
    this.schedulePersist();
  }

  /** Apakah mode kamera Playtest saat ini mengizinkan rotasi mouse (HANYA di Third-Person GTA & Spectator, BUKAN di 4 preset tetap!). */
  isPlaytestRotatable(): boolean {
    if (this.timeline?.drivesActor()) return false;
    if (!this.cam.follow) return true; // Spectator mode
    return this.settings.cameraPreset === 'tps'; // Third Person (GTA)
  }

  /** Apakah mouse sedang terkunci / aktif memutar kamera secara langsung ala GTA 5. */
  isMouseLookActive(): boolean {
    if (!this.isPlaytestRotatable()) return false;
    return document.pointerLockElement === this.renderer.domElement || this.mouseLookFallback;
  }

  /** Aktifkan mode rotasi kamera langsung ala GTA 5 (Pointer Lock + fallback mulus). */
  requestMouseLook() {
    if (!this.isPlaytestRotatable()) return;
    this.mouseLookFallback = true;
    const el = this.renderer.domElement;
    if (document.pointerLockElement === el) return;
    try {
      const maybePromise = el.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          // Cooldown keamanan browser sesaat setelah Esc; fallback tetap aktif merespons gerakan mouse.
        });
      }
    } catch {
      // Abaikan bila lingkungan headless/sandbox tidak memiliki Pointer Lock
    }
  }

  /** Keluar dari mode rotasi kamera GTA kembali ke kursor mouse normal (dipicu tombol Esc atau pindah ke mode Preset/Studio). */
  exitMouseLook() {
    this.mouseLookFallback = false;
    try {
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // Abaikan
    }
  }

  applyCameraPreset(preset: CameraPresetId, yawOverrideRad?: number) {
    switch (preset) {
      case 'tps': {
        const behindYaw = yawOverrideRad ?? this.loco.heading + Math.PI;
        this.cam.setAngles(behindYaw, 0.15, 2.85, true);
        this.set({
          cameraPreset: 'tps',
          projection: 'perspective',
          focal: 21,
          distance: 2.85,
          aperture: 0,
          roll: 0,
          smoothing: 0.14,
          aspect: 'window',
          follow: true,
        });
        break;
      }
      case 'moba':
        this.exitMouseLook();
        this.cam.setAngles(0, 0.92, 11.5, true);
        this.set({
          cameraPreset: 'moba',
          projection: 'perspective',
          focal: 35,
          distance: 11.5,
          aperture: 0,
          roll: 0,
          smoothing: 0.25,
          aspect: 'window',
          follow: true,
        });
        break;
      case 'side':
        this.exitMouseLook();
        this.cam.setAngles(0, 0.16, 6.2, true);
        this.set({
          cameraPreset: 'side',
          projection: 'perspective',
          focal: 50,
          distance: 6.2,
          aperture: 0,
          roll: 0,
          smoothing: 0.22,
          aspect: 'window',
          follow: true,
        });
        break;
      case 'cinema85':
        this.exitMouseLook();
        this.cam.setAngles(0.52, 0.24, 9.2, true);
        this.set({
          cameraPreset: 'cinema85',
          projection: 'perspective',
          focal: 85,
          distance: 9.2,
          autoFocus: true,
          aperture: 34,
          roll: 0,
          smoothing: 0.25,
          aspect: '2.39:1',
          letterbox: true,
          follow: true,
        });
        break;
      case 'orthoTop':
        this.exitMouseLook();
        this.cam.setAngles(0, 1.15, 13.5, true);
        this.set({
          cameraPreset: 'orthoTop',
          projection: 'orthographic',
          focal: 35,
          distance: 13.5,
          aperture: 0,
          roll: 0,
          smoothing: 0.25,
          aspect: 'window',
          follow: true,
        });
        break;
    }
  }

  private applyAll() {
    const s = this.settings;
    const c = this.cam;
    c.fov = s.fov;
    c.near = s.near;
    const minFar = this.activeMapSpec?.id === NUCLEON_WORLD_MAP_ID ? 3800 : 1;
    c.far = Math.max(s.far, minFar, s.near + 1);
    c.rollDeg = s.roll;
    c.shake = s.shake;
    c.smoothing = s.smoothing;
    c.setFollow(s.follow);
    if (c.projection !== s.projection) {
      c.setProjection(s.projection);
      this.post.setCamera(c.camera);
    }
    this.renderer.toneMappingExposure = Math.pow(2, s.exposure);
    this.director.speed = s.speed;
    this.loco.agility = s.agility ?? 1.25;
    this.horseLoco.walkTrotSpeed = s.horseSpeed ?? 2.05;
    this.horseLoco.agility = s.agility ?? 1.25;
    this.horseLoco.autonomousRoam = !!s.horseAutoRoam;
  }

  /** Apakah pemain saat ini sedang mengemudikan kuda (baik di `Mode Kuda Mandiri` maupun saat `Mounted` di `Mode Manusia`). */
  /** Klik lantai: pemain (atau kuda yang ditunggangi) berjalan ke titik dunia (x, z). */
  clickMoveTo(tx: number, tz: number, y: number) {
    this.director.cancel();
    this.recCruise = null;
    if (this.isDrivingHorse()) {
      this.horseLoco.moveTo(tx, tz, this.settings.horseSpeed);
    } else if (!this.mountCtrl.isActive) {
      this.cancelRestPose();
      this.loco.moveTo(tx, tz, this.settings.speed, false, y);
    }
  }

  isDrivingHorse(): boolean {
    return this.settings.playtestMode === 'horse' || this.mountCtrl.state === 'mounted';
  }

  /**
   * Rekam di scene: kecepatan awal ditahan seperti W (dan Shift) ditahan, sampai pemain mengambil alih dengan
   * W / S / Ctrl / klik lantai, turun atau naik kuda, atau jatuh ragdoll. A / D dan mouse tetap membelokkan,
   * Shift (kuda) tetap menaikkan gait.
   */
  recCruise: { horse: boolean; speed: number } | null = null;

  /** Progres pace kuda (0..1) untuk kecepatan `sp` m/s (kebalikan tabel gait di `applyManual`). */
  static horsePaceFor(sp: number): number {
    if (sp <= 2.15) return Math.max(0, ((sp - 1.5) / 0.65) * 0.14);
    if (sp < 3.6) return sp < 2.875 ? 0.14 : 0.1401;
    if (sp <= 5.8) return 0.14 + ((sp - 3.6) / 2.2) * 0.28;
    if (sp < 6.8) return sp < 6.3 ? 0.42 : 0.4201;
    if (sp <= 10.5) return 0.42 + ((sp - 6.8) / 3.7) * 0.3;
    if (sp < 11.5) return sp < 11 ? 0.72 : 0.7201;
    return Math.min(1, 0.72 + ((sp - 11.5) / 5) * 0.28);
  }

  /** Kecepatan kuda (m/s) untuk progres pace `p` (tabel gait yang sama dengan `applyManual`). */
  static horseSpeedForPace(p: number): number {
    if (p <= 0.14) return 1.5 + (p / 0.14) * 0.65;
    if (p <= 0.42) return 3.6 + ((p - 0.14) / 0.28) * 2.2;
    if (p <= 0.72) return 6.8 + ((p - 0.42) / 0.3) * 3.7;
    return 11.5 + ((p - 0.72) / 0.28) * 5;
  }

  /**
   * Gerak awal saat subjek rekam diambil alih: kuda / jalan kaki langsung melaju `speed` m/s ke arah `dirYaw`
   * (tanpa ancang-ancang dari diam), lalu ditahan oleh `recCruise`. `speed` < 0.3 = diam.
   */
  startRecMotion(horse: boolean, speed: number, dirYaw: number) {
    this.recCruise = null;
    if (speed < 0.3) return;
    const vx = Math.sin(dirYaw) * speed;
    const vz = Math.cos(dirYaw) * speed;
    if (horse) {
      const hl = this.horseLoco;
      const pace = Engine.horsePaceFor(speed);
      this.horsePaceProgress = pace;
      this.horseJogLatched = pace >= 0.15;
      this.horseShiftReleasedSec = 0;
      hl.vx = vx;
      hl.vz = vz;
      hl.speed = speed;
      hl.signedForwardSpeed = speed * Math.sign(vx * Math.sin(hl.heading) + vz * Math.cos(hl.heading) || 1);
      hl.setVelocityCommand(vx, vz);
    } else {
      const L = this.loco;
      L.handoffFromExternal({
        x: L.x,
        z: L.z,
        y: L.groundS.value,
        vx,
        vz,
        heading: L.heading,
        leftAnkle: { x: L.legs[0].planted.x, z: L.legs[0].planted.z },
        rightAnkle: { x: L.legs[1].planted.x, z: L.legs[1].planted.z },
      });
      L.setVelocity(vx, vz);
    }
    this.recCruise = { horse, speed };
  }

  /** Ganti mode kontrol Playtest (`human` = Manusia + Bisa Naik Kuda ala RDR2; `horse` = Kendali Kuda Mandiri). */
  setPlaytestMode(mode: PlaytestActorMode) {
    if (this.settings.playtestMode === mode) return;
    this.cancelRestPose();
    this.loco.stance = 'stand';
    if (mode === 'horse' && this.mountCtrl.isActive) {
      // Turunkan manusia secara rapi di sebelah kuda agar kuda bergerak mandiri tanpa penunggang!
      this.mountCtrl.forceUnmounted(this.horseLoco);
      const cs = Math.cos(this.horseLoco.heading);
      const sn = Math.sin(this.horseLoco.heading);
      this.terrain.refY = this.horseLoco.groundY;
      const sideCol = this.terrain.collideCircle(
        this.horseLoco.x + cs * 0.95,
        this.horseLoco.z - sn * 0.95,
        0.32
      );
      this.loco.reset(sideCol.x, sideCol.z, this.horseLoco.heading, this.horseLoco.groundY);
      this.actions.reset();
    }
    this.loco.stopCommand();
    this.horseLoco.stopCommand();
    this.settings.playtestMode = mode;

    // Sesuaikan jarak kamera TPS ideal (kuda sedikit lebih mundur 3.7m agar seluruh badan & ekor terlihat gagah!)
    if (this.cam.follow && this.settings.cameraPreset === 'tps') {
      const targetDist = mode === 'horse' ? 3.7 : 2.85;
      const targetHeading = mode === 'horse' ? this.horseLoco.heading : this.loco.heading;
      this.cam.setAngles(targetHeading + Math.PI, 0.17, targetDist, false);
      this.settings.distance = targetDist;
    }
    this.schedulePersist();
  }

  /**
   * Aksi tombol `[E]` di Mode Manusia ala RDR2:
   *  • Sedang menunggang (`mounted`) -> Turun dari kuda.
   *  • Sedang berjalan mendekati kuda (`approaching`) -> Klik `[E]` lagi untuk batalkan bila diinginkan.
   *  • Belum naik (`unmounted`) ->
   *      - Jarak jangkauan sanggurdi (`<= 0.46m`) -> Langsung animasi memanjat pelana!
   *      - Jarak menengah (`<= 4.0m`) -> Koboi jalan mendekat dulu sampai menyentuh sanggurdi, baru animasi naik!
   *      - Jarak jauh (`> 4.0m`) -> Panggil `90% Kuda : 10% Manusia` menghampiri satu sama lain, lalu naik saat terjangkau!
   */
  /** Kuda engine tidak mewakili kuda mana pun (rekam di scene tanpa kuda) → tidak bisa dipanggil/dinaiki. */
  horseLocked = false;

  interactMountOrDismount(): boolean {
    if (this.settings.playtestMode !== 'human') return false;
    if (this.horseLocked && this.mountCtrl.state === 'unmounted') return false;
    if (this.mountCtrl.state === 'mounted' || this.mountCtrl.state === 'dismount_braking') {
      const anyWasd = this.keys.has('w') || this.keys.has('a') || this.keys.has('s') || this.keys.has('d');
      const isBraking = this.keys.has('ctrl') || this.horseLoco.isSlidingStopActive;
      const ok = this.mountCtrl.tryDismount(this.horseLoco, this.terrain, anyWasd, isBraking);
      if (ok && this.mountCtrl.state === 'dismount_braking') {
        this.horsePaceProgress = 0;
        this.horseJogLatched = false;
      }
      return ok;
    }
    if (this.mountCtrl.state === 'running_mount') {
      // Spam klik [E] saat berlari naik kuda memperkuat perintah (TIDAK membatalkan!)
      return true;
    }
    if (this.mountCtrl.state === 'approaching') {
      const playerRunning = this.keys.has('shift') || this.loco.speed >= 2.55;
      if (playerRunning) {
        return this.mountCtrl.tryMount(this.loco, this.actions, this.horseLoco, this.horseView, true);
      }
      this.mountCtrl.cancelApproach(this.horseLoco);
      this.loco.stopCommand();
      return true;
    }
    if (this.mountCtrl.state === 'unmounted') {
      this.cancelRestPose();
      this.loco.stance = 'stand';
      const playerRunning = this.keys.has('shift') || this.loco.speed >= 2.55;
      const ok = this.mountCtrl.tryMount(this.loco, this.actions, this.horseLoco, this.horseView, playerRunning);
      if (ok && this.mountCtrl.isActive && this.cam.follow && this.settings.cameraPreset === 'tps' && this.cam.dist < 3.6) {
        this.cam.dist = 3.75;
        this.settings.distance = 3.75;
      }
      return ok;
    }
    return false;
  }

  /** Siul panggil kuda `[H]` ala RDR2 (`90%` kuda berlari mendekat, `10%` manusia ikut melangkah menyambut!). */
  whistleCallHorse() {
    if (this.mountCtrl.isActive) return;
    this.mountCtrl.cancelApproach(this.horseLoco);
    this.mountCtrl.triggerRendezvous90_10(this.loco, this.actions, this.horseLoco, this.terrain);
  }

  getSettings(): Settings {
    return { ...this.settings, distance: this.cam.dist, follow: this.cam.follow };
  }

  getTelemetry(): Telemetry {
    const L = this.loco;
    const P = this.rig.pose;
    const rad2deg = 180 / Math.PI;
    const legUtil = Math.min(100, (Math.min(L.speed, V_WALK_MAX) / V_WALK_MAX) * 100);
    const leftGrounded = !L.flight && L.legs[0].mode === 'stance' && !(L.legs[0].ext.w > 0.5 && L.legs[0].ext.lift > 0.03);
    const rightGrounded = !L.flight && L.legs[1].mode === 'stance' && !(L.legs[1].ext.w > 0.5 && L.legs[1].ext.lift > 0.03);
    const horseDist = Math.hypot(L.x - this.horseLoco.x, L.z - this.horseLoco.z);
    const drivingHorse = this.isDrivingHorse();
    const activeX = drivingHorse ? this.horseLoco.x : L.x;
    const activeZ = drivingHorse ? this.horseLoco.z : L.z;
    const activeGround = drivingHorse ? this.horseLoco.groundY : L.groundS.value;

    return {
      fps: Math.round(this.fpsAvg),
      speed: drivingHorse ? this.horseLoco.speed : L.speed,
      leanDeg: L.leanF * rad2deg,
      gait: L.gaitLabel,
      flight: drivingHorse ? this.horseLoco.isAirborne : L.flight,
      hopCm: L.hopY * 100,
      cadence: L.state === 'moving' ? L.gp.f * 2 : 0,
      stride: L.state === 'moving' ? L.gp.lam : 0,
      duty: L.gp.beta,
      pelvisY: L.pelvisY,
      ground: activeGround,
      x: activeX,
      z: activeZ,
      headingDeg: (drivingHorse ? this.horseLoco.heading : L.heading) * rad2deg,
      walkMax: V_WALK_MAX,
      legUtilPct: legUtil,
      leftFootGrounded: leftGrounded,
      rightFootGrounded: rightGrounded,
      kneeLDeg: P.kneeFlex[0] * rad2deg,
      kneeRDeg: P.kneeFlex[1] * rad2deg,
      elbowLDeg: P.elbowFlex[0] * rad2deg,
      torsoPitchDeg: P.torsoPitch * rad2deg,
      torsoRollDeg: P.torsoRoll * rad2deg,
      torsoTwistDeg: P.torsoTwist * rad2deg,
      zoneName:
        this.activeMapSpec?.base === 'empty'
          ? `${this.activeMapSpec.name} (+${activeGround.toFixed(2)}m)`
          : describeZone(this.settings.map, activeX, activeZ, activeGround, this.room),
      reactionSummary: this.rig.reactionSummary(),
      state: L.state,
      actionState: this.actions.state,
      actionLabel: this.actions.label,
      actualFallDist: this.actions.actualFallDistance,
      lastLanding: this.actions.lastLanding,
      scriptRunning: this.director.running,
      activeStepIndex: this.director.getActiveStepIndex(),
      mouseLookActive: this.isMouseLookActive(),
      playtestMode: this.settings.playtestMode,
      rideState: this.mountCtrl.state,
      supplyJump: this.mountCtrl.isMounted && this.cam.follow ? this.transfer.prompt : null,
      canMountHorse: this.mountCtrl.canMountNow(L, this.actions, this.horseLoco),
      horseDistance: horseDist,
      horseSpeed: this.horseLoco.speed,
      horseGait: this.horseLoco.gaitLabel,
      horsePaceProgress: this.horsePaceProgress,
      horseAutoRoam: this.horseLoco.autonomousRoam,
      vehicle: this.rider.state !== 'none' ? (this.riderVehicle()?.hud() ?? null) : null,
      vehicleNear:
        this.vehicles && this.rider.state === 'none' && this.settings.playtestMode === 'human' && !this.mountCtrl.isActive
          ? (this.vehicles.nearest(this.loco.x, this.loco.z)?.label ?? null)
          : null,
      riderState: this.rider.state,
      train: this.trainTelemetry(),
    };
  }

  getActionConfig(): ActionConfig {
    return { ...this.actions.config };
  }

  updateActionConfig(patch: Partial<ActionConfig>) {
    Object.assign(this.actions.config, patch);
  }

  triggerJump(power?: number) {
    this.actions.jumpOrClimb(power ?? 0.65);
  }

  triggerShove() {
    const fw = this.cam.groundForward(this.tmp2);
    const mag = 3.1;
    this.actions.applyImpact({ vx: fw.x * mag, vy: 0.1, vz: fw.y * mag });
  }

  triggerHitRagdoll(fatal = false) {
    const fw = this.cam.groundForward(this.tmp2);
    const rt = this.cam.groundRight(this.tmp2b);
    const mag = Math.max(5.2, this.actions.config.ragdollImpulseMin + 0.8);
    this.actions.applyImpact({
      vx: fw.x * mag + rt.x * 0.9,
      vy: 0.35,
      vz: fw.y * mag + rt.y * 0.9,
      hitPoint: [
        this.actions.curWorldPose.pelvis.x,
        this.actions.curWorldPose.pelvis.y + 0.32,
        this.actions.curWorldPose.pelvis.z,
      ],
      forceRagdoll: true,
      fatal,
    });
  }

  triggerExplosion() {
    const sn = Math.sin(this.loco.heading);
    const cs = Math.cos(this.loco.heading);
    this.actions.applyExplosion(
      this.loco.x + sn * 1.6,
      this.loco.groundS.value + 0.15,
      this.loco.z + cs * 1.6,
      6.8,
      8.8
    );
  }

  /** Uji jatuh dari ketinggian aktual tertentu (m) tepat di atas posisi karakter saat ini! */
  triggerHighDropTest(dropHeightMeters: number) {
    this.director.cancel();
    const baseGround = this.terrain.heightAt(this.loco.x, this.loco.z, this.loco.groundS.value);
    const startY = baseGround + Math.max(0.5, dropHeightMeters);
    this.actions.airX = this.loco.x;
    this.actions.airZ = this.loco.z;
    this.actions.airY = startY;
    this.actions.airVx = this.loco.vx;
    this.actions.airVz = this.loco.vz;
    this.actions.airVy = 0;
    this.actions.airHeading = this.loco.heading;
    this.actions.fallApexY = startY;
    this.actions.actualFallDistance = 0;
    this.actions.isJumpAir = false;
    this.actions.state = 'airborne';
    this.actions.stateTimer = 0;
    // Angkat pose dunia ke startY agar visual langsung di udara tanpa artefak 1-frame
    const lift = startY - this.loco.groundS.value;
    this.actions.curWorldPose.pelvis.y += lift;
    for (let i = 0; i < 2; i++) {
      this.actions.curWorldPose.knee[i].y += lift;
      this.actions.curWorldPose.ankle[i].y += lift;
      this.actions.curWorldPose.toe[i].y += lift;
      this.actions.curWorldPose.elbow[i].y += lift;
      this.actions.curWorldPose.hand[i].y += lift;
    }
    writeWorldPoseToRig(this.actions.curWorldPose, this.loco, this.rig);
  }

  triggerRevive() {
    this.actions.revive();
  }

  /** Bake klip ragdoll deterministik 24fps pada lokasi karakter saat ini & kembalikan JSON siap pakai di mode Film. */
  bakeRagdollAtCurrentSpot(): BakedRagdollClip {
    const fw = this.cam.groundForward(this.tmp2);
    return bakeRagdollClip({
      terrain: this.terrain,
      startX: this.loco.x,
      startZ: this.loco.z,
      startY: this.loco.groundS.value,
      headingDeg: (this.loco.heading * 180) / Math.PI,
      initialVx: this.loco.vx,
      initialVz: this.loco.vz,
      impulse: [fw.x * 5.2, 0.35, fw.y * 5.2],
      hitPointOffset: [0, 0.32, 0],
      includeRevive: true,
      fps: 24,
      config: this.actions.config,
      fromExistingPose: this.actions.curWorldPose,
    });
  }

  teleportTo(x: number, z: number, headingDeg: number, y = 0, bringHorse = true) {
    this.cancelRestPose();
    this.director.cancel();
    this.transfer.reset();
    const wasMounted = this.mountCtrl.state === 'mounted';
    this.mountCtrl.forceUnmounted(this.horseLoco);
    const hRad = (headingDeg * Math.PI) / 180;
    this.loco.reset(x, z, hRad, y);
    this.actions.reset();
    if (this.settings.playtestMode === 'horse' || wasMounted) {
      this.horseLoco.reset(x, z, hRad, y);
      if (this.settings.playtestMode === 'horse') {
        const cs = Math.cos(hRad);
        const sn = Math.sin(hRad);
        this.loco.reset(x + cs * 1.6, z - sn * 1.6, hRad, y);
        this.actions.reset();
      } else if (wasMounted) {
        this.horseLoco.applyToModel(this.horseView, 1);
        this.mountCtrl.tryMount(this.loco, this.actions, this.horseLoco, this.horseView);
      }
    } else if (bringHorse) {
      this.placeHorseBesidePlayer(x, z, hRad, y);
    }
    this.horseLoco.applyToModel(this.horseView, 1);
    this.world.targetMarker.visible = false;
    const pivotY = y + (this.settings.cameraPreset === 'tps' ? 1.52 : 1.02);
    this.cam.sTarget.set(x, pivotY, z);
    if (this.cam.follow && this.settings.cameraPreset === 'tps') {
      this.cam.setAngles(hRad + Math.PI, 0.15, this.cam.dist, true);
    }
    this.schedulePersist();
  }

  /** Waktu (performance.now) gerak mouse-look terakhir — follow rotasi karakter dilepas selama mouse aktif. */
  private lastMouseLookMs = -Infinity;

  /**
   * Follow Character Rotation (TPS): setelah `followRotationDelay` detik tanpa gerak mouse, yaw kamera kembali mulus ke
   * belakang arah hadap karakter/kuda yang sedang bergerak. Gerak mouse apa pun langsung melepasnya lagi.
   */
  private setupVehicles(spawns: typeof GM_VEHICLE_SPAWNS | typeof NW_VEHICLE_SPAWNS | null, colliders: StaticCollider[] = GM_COLLIDERS) {
    if (this.rider.state !== 'none') this.finishExit(true);
    this.vehicles?.dispose();
    this.vehicles = null;
    if (!spawns) return;
    const terrain = this.terrain;
    this.vehicles = new VehicleManager(this.scene, { heightAt: (x, z) => terrain.heightAt(x, z) }, spawns, colliders);
  }

  /** Daftar objek yang bisa dikendalikan di playtest (dipakai panel "Control [V]" & tombol V). */
  controlTargets(): Array<{ id: string; label: string; kind: 'human' | 'horse' | 'truck' | 'pickup' | 'excavator' }> {
    const list: Array<{ id: string; label: string; kind: 'human' | 'horse' | 'truck' | 'pickup' | 'excavator' }> = [
      { id: 'human', label: 'Human', kind: 'human' },
      { id: 'horse', label: 'Horse', kind: 'horse' },
    ];
    for (const v of this.vehicles?.vehicles ?? []) list.push({ id: v.id, label: v.label, kind: v.kind });
    return list;
  }
  /** Objek yang sedang dikendalikan (id dari `controlTargets`). */
  currentControl(): string {
    if (this.rider.state !== 'none' && this.rider.state !== 'approach' && this.riderTarget) return this.riderTarget;
    return this.settings.playtestMode;
  }
  /** Pilih objek kendali: kendaraan = dinaiki (animasi naik penuh), human/horse = mode lama. */
  selectControl(id: string) {
    if (this.timeline?.drivesActor()) return;
    const cur = this.currentControl();
    if (cur === id) return;
    const v = this.vehicles?.byId(id) ?? null;
    if (this.rider.state === 'boarding' || this.rider.state === 'exiting') return;
    if (this.rider.state === 'seated') {
      // turun dulu; tujuan berikutnya dijalankan setelah selesai turun
      this.pendingControl = id;
      this.requestExitVehicle();
      return;
    }
    if (v) {
      if (this.settings.playtestMode !== 'human') this.setPlaytestMode('human');
      if (this.mountCtrl.isActive) this.interactMountOrDismount();
      this.boardVehicle(v, false);
      return;
    }
    if (id === 'human' || id === 'horse') this.setPlaytestMode(id);
  }
  private pendingControl: string | null = null;
  cycleControl() {
    const list = this.controlTargets();
    const i = list.findIndex((c) => c.id === this.currentControl());
    this.selectControl(list[(i + 1) % list.length].id);
  }

  /** Tombol E / tombol HUD: naik-turun objek terdekat (kendaraan atau kuda). */
  interact() {
    if (this.timeline?.drivesActor()) return;
    if (this.trainDriving) {
      this.exitTrain();
      return;
    }
    if (this.nearTrainCab()) {
      this.enterTrain();
      return;
    }
    if (this.rider.state === 'seated') {
      this.requestExitVehicle();
      return;
    }
    if (this.rider.state !== 'none') return; // sedang jalan ke / naik / turun kendaraan
    const v = this.settings.playtestMode === 'human' && !this.mountCtrl.isActive ? this.vehicles?.nearest(this.loco.x, this.loco.z) : null;
    const horseD = Math.hypot(this.horseLoco.x - this.loco.x, this.horseLoco.z - this.loco.z);
    if (v && this.vehicles) {
      const bp = this.vehicles.boardPoint(v);
      if (Math.hypot(bp.x - this.loco.x, bp.z - this.loco.z) < horseD) {
        this.boardVehicle(v, true);
        return;
      }
    }
    this.interactMountOrDismount();
  }
  /* ───────── Kereta: masinis di kabin lokomotif ───────── */

  /** Titik berdiri masinis di lantai kabin (sisi kanan menghadap depan). */
  private trainCab() {
    const train = this.world.train;
    if (!train) return null;
    const eng = train.frames[0];
    const p = carPoint(eng, -0.72, -4.35);
    return { ...p, y: DECK, yaw: eng.yaw, frame: eng };
  }

  /** Pemain (jalan kaki) dekat kabin & kereta hampir diam → bisa naik mengemudi. */
  nearTrainCab() {
    const cab = this.trainCab();
    if (!cab || this.trainDriving || this.settings.playtestMode !== 'human' || this.mountCtrl.isActive) return false;
    if (this.rider.state !== 'none' || this.actions.state !== 'grounded') return false;
    if (Math.abs(this.world.train!.service.speed) > 1.2) return false;
    return Math.hypot(cab.x - this.loco.x, cab.z - this.loco.z) < 4.2 && Math.abs(this.loco.groundS.value - DECK) < 2.2;
  }

  enterTrain() {
    const train = this.world.train;
    const cab = this.trainCab();
    if (!train || !cab) return;
    this.cancelRestPose();
    this.director.cancel();
    train.takeControl();
    this.loco.stance = 'stand';
    this.loco.reset(cab.x, cab.z, cab.yaw, DECK);
    this.actions.reset();
    this.trainDriving = true;
    this.camDistBeforeTrain = this.cam.dist;
    this.cam.dist = Math.max(this.cam.dist, 16);
    this.cam.yaw = cab.yaw + Math.PI; // mulai dari belakang lokomotif, menghadap rel di depan
    this.camPitchBeforeTrain = this.cam.pitch;
    this.cam.pitch = 0.38; // dari atas atap gerbong, bukan setinggi kabin
    this.trainNotice = '';
    if (this.world.train) this.world.train.cruise = null;
  }

  exitTrain(force = false) {
    const train = this.world.train;
    if (!this.trainDriving) return;
    if (!force && train && Math.abs(train.manual.v) > 0.8) {
      this.trainNotice = 'Rem dulu sampai berhenti (S / Spasi), baru turun.';
      this.trainNoticeAt = performance.now();
      return;
    }
    this.trainDriving = false;
    this.cam.dist = this.camDistBeforeTrain || this.cam.dist;
    this.cam.pitch = this.camPitchBeforeTrain;
    if (train) {
      train.cruise = null;
      train.manual.throttle = 0;
      const eng = train.frames[0];
      for (const side of [-1, 1]) {
        const p = carPoint(eng, side * 2.45, -4.35);
        const gy = this.terrain.heightAt(p.x, p.z, 0);
        if (this.terrain.collideCircle(p.x, p.z, 0.37, undefined, gy).hit) continue;
        this.loco.reset(p.x, p.z, eng.yaw + side * Math.PI / 2, gy);
        this.actions.reset();
        break;
      }
    }
  }

  /** Lepas kendali manual: kereta kembali ikut jadwal stasiun. */
  trainToSchedule() {
    if (this.trainDriving) this.exitTrain(true);
    this.world.train?.releaseToSchedule();
  }

  private stepTrainDriver(dt: number) {
    const train = this.world.train;
    if (!train) return;
    const l = this.loco;
    const eng = train.frames[0];
    if (!eng.contains(l.x, l.z) || Math.abs(l.groundS.value - DECK) > 0.5 || this.actions.state !== 'grounded') {
      this.trainDriving = false; // jatuh / terlempar dari kabin
      this.cam.dist = this.camDistBeforeTrain || this.cam.dist;
      return;
    }
    const v = train.manual.v;
    if (train.cruise !== null) {
      if (this.keys.has('space')) {
        // rem darurat mematikan tempomat
        train.cruise = null;
        this.trainNotice = 'Tempomat mati (rem darurat)';
        this.trainNoticeAt = performance.now();
      } else {
        train.stepCruise(dt, this.keys.has('w'), this.keys.has('s'));
        return;
      }
    }
    let throttle = 0, brake = 0;
    if (this.keys.has('w')) {
      if (v < -0.3) brake = 1;
      else throttle = 1;
    }
    if (this.keys.has('s')) {
      if (v > 0.3) brake = 1;
      else throttle = -1;
    }
    if (this.keys.has('space')) {
      brake = DRIVE.emergency / DRIVE.brake;
      throttle = 0;
    }
    train.stepManual(dt, throttle, brake);
  }

  private trainTelemetry(): TrainTelemetry | null {
    const train = this.world.train;
    if (!train) return null;
    const sv = train.service;
    const dir = sv.speed < -0.05 ? -1 : 1;
    let best: { name: string; d: number } | null = null;
    const L = ROUTE_LENGTH;
    for (const [name, at] of STOPS) {
      const d = ((((at - sv.s) * dir) % L) + L) % L;
      if (!best || d < best.d) best = { name, d };
    }
    if (this.trainNotice && performance.now() - this.trainNoticeAt > 3500) this.trainNotice = '';
    return {
      driving: this.trainDriving,
      near: this.nearTrainCab(),
      mode: train.drive,
      speedKmh: sv.speed * 3.6,
      throttle: train.manual.throttle,
      brake: train.manual.brake,
      nextStop: best?.name ?? null,
      nextStopM: best ? best.d : null,
      notice: this.trainNotice,
      cruiseKmh: train.cruise === null ? null : train.cruise * 3.6,
    };
  }

  /** Kendaraan yang sedang dinaiki/dituju pengemudi (untuk panel). */
  riderVehicle() {
    return this.vehicles?.byId(this.riderTarget) ?? null;
  }

  /** Naik kendaraan: jalan ke titik naik (walk) atau langsung diletakkan di titik naik, lalu animasi naik. */
  boardVehicle(v: Vehicle, walk: boolean) {
    const vm = this.vehicles;
    if (!vm || this.rider.state !== 'none') return;
    this.cancelRestPose();
    this.director.cancel();
    this.loco.stance = 'stand';
    const bp = vm.boardPoint(v);
    const dist = Math.hypot(bp.x - this.loco.x, bp.z - this.loco.z);
    this.riderTarget = v.id;
    if (walk && dist > 0.45) {
      this.rider.state = 'approach';
      this.approachT = 0;
      this.loco.moveTo(bp.x, bp.z, Math.min(this.settings.speed, 1.6), false, bp.y);
      return;
    }
    if (dist > 0.05) {
      this.loco.reset(bp.x, bp.z, this.rider.startYaw(v.access), bp.y);
      this.actions.reset();
    }
    this.startBoarding(v);
  }
  private startBoarding(v: Vehicle) {
    this.loco.stopCommand();
    captureWorldPose(this.loco, this.rig, this.riderFrom);
    this.rider.begin(v.id, v.access, this.riderFrom);
    this.camDistBeforeVehicle = this.cam.dist;
    this.cam.dist = Math.max(this.cam.dist, v.camDist * 0.55);
  }
  /** Minta turun: kendaraan dihentikan / house diluruskan dulu, baru animasi turun. */
  requestExitVehicle() {
    if (this.rider.state !== 'seated') return;
    this.exitPending = true;
    this.vehicles?.release();
  }
  private finishExit(force = false) {
    const p = this.rider.cur;
    if (this.rider.state !== 'none' && !force) {
      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(p.torsoQ);
      const h = Math.atan2(fwd.x, fwd.z);
      const gy = this.terrain.heightAt(p.pelvis.x, p.pelvis.z);
      this.loco.reset(p.pelvis.x, p.pelvis.z, h, gy);
      this.actions.reset();
    }
    this.rider.clear();
    this.riderTarget = null;
    this.exitPending = false;
    this.vehicles?.release();
    this.cam.dist = this.camDistBeforeVehicle;
    const next = this.pendingControl;
    this.pendingControl = null;
    if (next && !force) this.selectControl(next);
  }

  private applyFollowRotation(dt: number) {
    const st = this.settings;
    if (!st.followRotation || !this.cam.follow || st.cameraPreset !== 'tps' || this.loco.aiming) return;
    if (this.timeline?.drivesActor()) return;
    if ((performance.now() - this.lastMouseLookMs) / 1000 < (st.followRotationDelay ?? 2)) return;
    const riding = st.playtestMode === 'horse' || this.mountCtrl.isActive;
    const veh = this.rider.seated ? (this.vehicles?.driving ?? null) : null;
    const loco27 = this.trainDriving ? this.world.train?.frames[0] : undefined;
    // kendaraan mundur: kamera tetap di belakang badan (bukan berbalik ke arah gerak)
    const heading = loco27 ? loco27.yaw : veh ? veh.heading() : riding ? this.horseLoco.heading : this.loco.heading;
    const speed = loco27 ? Math.abs(this.world.train!.service.speed) * 1.4 : veh ? Math.abs(veh.speed()) * 1.4 : riding ? this.horseLoco.speed : this.loco.speed;
    if (speed < 0.3) return; // diam: biarkan sudut kamera pemain
    const want = heading + Math.PI;
    const d = Math.atan2(Math.sin(want - this.cam.yaw), Math.cos(want - this.cam.yaw));
    // makin cepat bergerak makin cepat kamera menyusul; kurva eksponensial (tanpa sentakan)
    const rate = 1 - Math.exp(-dt * (0.9 + Math.min(speed, 12) * 0.22) * (st.followRotationSpeed ?? 1));
    this.cam.yaw += d * rate;
  }

  resetCharacter() {
    this.cancelRestPose();
    this.director.cancel();
    this.mountCtrl.forceUnmounted(this.horseLoco);
    this.rig.clearAll(0.01);
    const sp = this.activeMapSpec ? this.activeMapSpec.spawn : MAP_INFO[this.settings.map].spawn;
    const y = (sp as { y?: number }).y ?? 0;
    const hRad = (sp.headingDeg * Math.PI) / 180;
    this.loco.reset(sp.x, sp.z, hRad, y);
    this.actions.reset();
    this.placeHorseBesidePlayer(sp.x, sp.z, hRad, y);
    this.horseLoco.applyToModel(this.horseView, 1);
    const activeX = this.settings.playtestMode === 'horse' ? this.horseLoco.x : sp.x;
    const activeZ = this.settings.playtestMode === 'horse' ? this.horseLoco.z : sp.z;
    this.world.targetMarker.visible = false;
    const pivotY = y + (this.settings.cameraPreset === 'tps' ? 1.52 : 1.02);
    this.cam.sTarget.set(activeX, pivotY, activeZ);
    if (this.cam.follow && this.settings.cameraPreset === 'tps') {
      this.cam.setAngles(hRad + Math.PI, 0.15, this.cam.dist, true);
    }
    this.schedulePersist();
  }

  /* ───────── layout: aspect ratio + letterbox ───────── */
  /** Render film: ukuran output piksel tetap (mis. 1920×1080). null = ikuti ukuran viewport. */
  renderOverride: { w: number; h: number } | null = null;
  /** Render film: dt tetap per frame (1/24) agar post-processing deterministik. */
  fixedRenderDt: number | null = null;
  /** Dipanggil tepat setelah frame studio selesai digambar (untuk menangkap canvas saat render film). */
  onAfterRender: ((canvas: HTMLCanvasElement) => void) | null = null;
  /** Layer 2D motion konten aktif (diisi stage tiap frame; null = tanpa overlay). */
  filmOverlay: { draw: OverlayDraw; t: number } | null = null;
  /** Mode shading viewport aktif (berlaku di Studio maupun Playtest). */
  viewportShading: 'wire' | 'solid' | 'material' | 'rendered' = 'material';
  /** Kendaraan playtest (peta tambang). */
  vehicles: VehicleManager | null = null;
  /** Pemain sedang mengemudikan kereta dari kabin lokomotif. */
  trainDriving = false;
  private camDistBeforeTrain = 0;
  private camPitchBeforeTrain = 0.15;
  private trainNotice = '';
  private trainNoticeAt = 0;
  /** Dipanggil saat H ditekan di kabin (studio memutar peluit). */
  onTrainWhistle: (() => void) | null = null;
  private camDistBeforeVehicle = 2.85;
  /** pengemudi kendaraan (animasi naik/duduk/turun) */
  rider = new VehicleRider();
  private riderTarget: string | null = null;
  private approachT = 0;
  private exitPending = false;
  private riderFrom = createWorldPose();
  private vehicleTarget = new THREE.Vector3();
  private overlayComp: OverlayCompositor | null = null;
  private overlaySize = new THREE.Vector2();
  private tmpClear = new THREE.Color();

  setRenderOverride(size: { w: number; h: number } | null) {
    this.renderOverride = size;
    this.layout();
  }

  layout() {
    const cw = this.container.clientWidth || window.innerWidth;
    const ch = this.container.clientHeight || window.innerHeight;
    const el = this.renderer.domElement;
    if (this.renderOverride) {
      const { w, h } = this.renderOverride;
      this.frame = { w, h };
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(w, h, false);
      const fit = Math.min(cw / w, ch / h);
      const dw = Math.round(w * fit);
      const dh = Math.round(h * fit);
      el.style.width = `${dw}px`;
      el.style.height = `${dh}px`;
      el.style.left = `${Math.round((cw - dw) / 2)}px`;
      el.style.top = `${Math.round((ch - dh) / 2)}px`;
      this.post.setSize(w, h, 1);
      this.cam.aspect = w / h;
      return;
    }
    const ar = ASPECTS[this.settings.aspect];
    let w = cw;
    let h = ch;
    if (ar && this.settings.letterbox) {
      if (cw / ch > ar) w = Math.round(ch * ar);
      else h = Math.round(cw / ar);
    }
    this.frame = { w, h };
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    el.style.left = `${Math.round((cw - w) / 2)}px`;
    el.style.top = `${Math.round((ch - h) / 2)}px`;
    this.post.setSize(w, h, pr);
    this.cam.aspect = w / h;
  }

  subscribeInputLog(cb: () => void): () => void {
    this.inputLogListeners.add(cb);
    return () => this.inputLogListeners.delete(cb);
  }

  private emitInputLog() {
    for (const cb of this.inputLogListeners) cb();
  }

  setInputLogEnabled(enabled: boolean) {
    if (this.inputLogEnabled === enabled) return;
    this.inputLogEnabled = enabled;
    if (enabled) {
      this.inputLogs = [];
      this.inputLogStartPerf = performance.now();
      this.keyDownPerf.clear();
      const nowPerf = performance.now();
      for (const k of this.keys) this.keyDownPerf.set(k, nowPerf);
    }
    this.emitInputLog();
  }

  clearInputLogs() {
    this.inputLogs = [];
    this.inputLogStartPerf = performance.now();
    this.emitInputLog();
  }

  getHeldKeyLabels(): string[] {
    const order: Array<[string, string]> = [
      ['shift', 'Shift'],
      ['w', 'W'],
      ['a', 'A'],
      ['s', 'S'],
      ['d', 'D'],
      ['space', 'Space'],
    ];
    const out: string[] = [];
    for (const [raw, label] of order) {
      if (this.keys.has(raw)) out.push(label);
    }
    return out;
  }

  formatInputLogsText(): string {
    if (this.inputLogs.length === 0) return '(Belum ada rekaman input)';
    return this.inputLogs
      .map((e) => {
        const holdStr = e.action === 'UP' && e.holdMs !== null ? ` (${e.holdMs}ms)` : '';
        const heldStr = e.heldNow.length ? `[${e.heldNow.join('+')}]` : '[-]';
        return `[+${e.relSec.toFixed(3)}s | ${e.clock}] ${e.action.padEnd(4)} ${e.keyLabel.padEnd(5)}${holdStr.padEnd(9)} held=${heldStr.padEnd(13)} spd=${e.speed.toFixed(2)} head=${e.headingDeg.toFixed(0)}° bank=${e.bankDeg >= 0 ? '+' : ''}${e.bankDeg.toFixed(1)}° turn=${e.turnRateDeg >= 0 ? '+' : ''}${e.turnRateDeg.toFixed(0)}°/s`;
      })
      .join('\n');
  }

  private recordKeyEvent(action: 'DOWN' | 'UP', normKey: string, keyLabel: string) {
    if (!this.inputLogEnabled || this.timeline?.drivesActor()) return;
    const nowPerf = performance.now();
    let holdMs: number | null = null;
    if (action === 'DOWN') {
      this.keyDownPerf.set(normKey, nowPerf);
    } else {
      const t0 = this.keyDownPerf.get(normKey);
      if (t0 !== undefined) {
        holdMs = Math.max(0, Math.round(nowPerf - t0));
        this.keyDownPerf.delete(normKey);
      }
    }
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    const ms = String(d.getMilliseconds()).padStart(3, '0');
    const r2d = 180 / Math.PI;
    const entry: PlaytestInputLogEntry = {
      id: this.inputLogSeq++,
      relSec: Math.max(0, (nowPerf - this.inputLogStartPerf) / 1000),
      clock: `${hh}:${mm}:${ss}.${ms}`,
      action,
      keyLabel,
      holdMs,
      heldNow: this.getHeldKeyLabels(),
      speed: this.loco.speed,
      headingDeg: this.loco.heading * r2d,
      bankDeg: this.rig.pose.torsoRoll * r2d,
      turnRateDeg: this.loco.turnRateS.value * r2d,
    };
    this.inputLogs.push(entry);
    if (this.inputLogs.length > MAX_INPUT_LOGS) {
      this.inputLogs.splice(0, this.inputLogs.length - MAX_INPUT_LOGS);
    }
    this.emitInputLog();
  }

  /* ───────── input: WASD + GTA Mouse-Look (Pointer Lock / Esc) + Tanpa Panning di Semua Mode ───────── */
  private bindInput() {
    const el = this.renderer.domElement;
    const onPointerLockChange = () => {
      if (document.pointerLockElement !== el) {
        this.mouseLookFallback = false;
      }
    };
    const mapPlayKey = (e: KeyboardEvent, onForm: boolean): { norm: string; label: string } | null => {
      const k = e.key.toLowerCase();
      if (e.key === 'Shift') return { norm: 'shift', label: 'Shift' };
      if (e.key === 'Control') return { norm: 'ctrl', label: 'Ctrl' };
      if (k === ' ') return { norm: 'space', label: 'Space' };
      if (k.length === 1 && 'wasd'.includes(k)) return { norm: k, label: k.toUpperCase() };
      if (!onForm && k === 'arrowup') return { norm: 'w', label: 'W(↑)' };
      if (!onForm && k === 'arrowdown') return { norm: 's', label: 'S(↓)' };
      if (!onForm && k === 'arrowleft') return { norm: 'a', label: 'A(←)' };
      if (!onForm && k === 'arrowright') return { norm: 'd', label: 'D(→)' };
      return null;
    };
    const kd = (e: KeyboardEvent) => {
      // Read the OS latch, including when focus returns with Caps Lock already on.
      this.capsLockOn = e.getModifierState('CapsLock');
      if (e.key === 'CapsLock') return;
      if (e.key === 'Escape') {
        this.exitMouseLook();
        return;
      }
      const t = e.target as HTMLInputElement;
      const tag = t?.tagName;
      const typing =
        tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && t.type !== 'range' && t.type !== 'checkbox');
      if (typing) return;
      const onForm = tag === 'INPUT';
      const k = e.key.toLowerCase();
      // Shortcut Playtest `F8`: langsung toggle aktif/matikan Input Logger tanpa perlu lepas Pointer Lock!
      if (e.key === 'F8' && !e.repeat && !this.timeline?.drivesActor()) {
        e.preventDefault();
        this.setInputLogEnabled(!this.inputLogEnabled);
        return;
      }
      const mapped = mapPlayKey(e, onForm);
      const wasDown = mapped ? this.keys.has(mapped.norm) : false;

      if (e.key === 'Shift') {
        this.keys.add('shift');
        if (!e.repeat && !this.timeline?.drivesActor()) {
          if (this.isDrivingHorse() && !this.mountCtrl.isHorseControlLocked) {
            // Sistem Progress `Shift` Dinamis + Latch Trot/Jog:
            //  • Klik Shift kecil pertama -> masuk `22%` (Trot/Jog) dan DIKUNCI di Trot/Jog sampai user melepas WASD (atau Ctrl)!
            //  • Klik Shift terus -> naik `44%` -> `66%` (Canter) -> `88%`/`100%` (Gallop); tahan Shift menyimpan progressnya!
            this.horseShiftReleasedSec = 0;
            this.horseJogLatched = true;
            this.horseLoco.cancelSlidingStop();
            this.horsePaceProgress =
              this.horsePaceProgress < 0.16 ? 0.22 : Math.min(1.0, this.horsePaceProgress + 0.22);
          }
          if (this.mountCtrl.isMounted) {
            this.mountCtrl.triggerSpurBurst();
          }
        }
      }
      if (e.key === 'Control') {
        if (!e.repeat) {
          this.horseCtrlHeldSec = 0;
          if (this.isDrivingHorse() && !this.mountCtrl.isHorseControlLocked && this.horseLoco.speed >= 4.0) {
            // Klik `Ctrl` saat kuda sedang kencang (>= 4.0 m/s) -> langsung picu Western Sliding Stop (nyeret kaki belakang + debu)!
            this.horseLoco.triggerSlidingStop();
            this.horsePaceProgress = 0;
            this.horseJogLatched = false;
          }
        }
        this.keys.add('ctrl');
      }

      if (!e.repeat && !this.timeline?.drivesActor()) {
        if (k === 't') {
          e.preventDefault();
          const nextScale = this.settings.timeScale < 0.95 ? 1.0 : 0.2;
          this.set({ timeScale: nextScale });
          return;
        }
      }

      if (!e.repeat && !this.timeline?.drivesActor() && this.cam.follow) {
        if (k === 'v') {
          e.preventDefault();
          // V = ganti objek kendali: manusia → kuda → tiap kendaraan di peta → manusia
          if (this.vehicles) this.cycleControl();
          else this.setPlaytestMode(this.settings.playtestMode === 'human' ? 'horse' : 'human');
          return;
        }
        if (k === 'e') {
          e.preventDefault();
          this.interact();
          return;
        }
        if (this.trainDriving) {
          if (k === 'h') {
            e.preventDefault();
            this.onTrainWhistle?.();
          }
          // C = tempomat: tahan kecepatan sekarang persis (W/S mengubah target), tekan lagi = momentum biasa
          if (k === 'c' && this.world.train) {
            e.preventDefault();
            const t = this.world.train;
            t.cruise = t.cruise === null ? t.manual.v : null;
            this.trainNotice = t.cruise === null ? 'Tempomat mati' : `Tempomat ${Math.abs(t.cruise * 3.6).toFixed(0)} km/h`;
            this.trainNoticeAt = performance.now();
            return;
          }
          // di kabin: hanya gas/rem (W/S/panah/Spasi) yang dicatat; aksi karakter lain dimatikan
          if (k === ' ') {
            e.preventDefault();
            this.keys.add('space');
          } else if (k === 'w' || k === 's' || k === 'arrowup' || k === 'arrowdown') {
            this.keys.add(k === 'arrowup' ? 'w' : k === 'arrowdown' ? 's' : k);
          }
          return;
        }
        // saat di kendaraan, tombol aksi karakter tidak berlaku (huruf dipakai kontrol kendaraan)
        if (this.rider.state !== 'none' && this.rider.state !== 'approach') return;
        // F = duduk (kursi/peti/tepian terdekat, atau di tanah), R = nyender ke tembok terdekat. Tekan lagi / WASD = berdiri.
        if ((k === 'f' || k === 'r') && !this.isDrivingHorse() && !this.mountCtrl.isActive) {
          e.preventDefault();
          this.toggleRest(k === 'f' ? 'sit' : 'lean');
          return;
        }
        // C = jongkok, X = mengendap (toggle; menekan lagi = berdiri). Tidak berlaku saat menunggang kuda.
        if ((k === 'c' || k === 'x') && !this.isDrivingHorse() && !this.mountCtrl.isActive && this.actions.state === 'grounded') {
          e.preventDefault();
          this.cancelRestPose();
          const want = k === 'c' ? 'crouch' : 'sneak';
          this.loco.stance = this.loco.stance === want ? 'stand' : want;
          return;
        }
        if (k === 'h') {
          e.preventDefault();
          this.whistleCallHorse();
          return;
        }
        if (k === 'g') {
          e.preventDefault();
          this.set({ horseAutoRoam: !this.settings.horseAutoRoam });
          return;
        }
        if (k === 'k') {
          e.preventDefault();
          this.horseLoco.triggerRagdoll();
          return;
        }
      }

      if (this.cam.follow && k === ' ') {
        e.preventDefault();
        this.keys.add('space');
        if (!e.repeat && !this.timeline?.drivesActor()) {
          this.director.cancel();
          if (this.isDrivingHorse()) {
            if (!this.mountCtrl.isMounted || !this.transfer.press(this.horseLoco))
              this.horseLoco.triggerSpaceAction();
          } else if (!this.mountCtrl.isActive) {
            this.mountCtrl.cancelApproach(this.horseLoco);
            this.loco.stance = 'stand';
            this.cancelRestPose();
            this.actions.jumpOrClimb();
          }
        }
      }
      // spectator: Space / E naik, Q turun (Space jangan menggulir halaman / menekan tombol yang sedang fokus)
      if (!this.cam.follow && (k === ' ' || k === 'e' || k === 'q')) {
        this.keys.add(k === ' ' ? 'space' : k);
        if (k === ' ') e.preventDefault();
      }
      if (k.length === 1 && 'wasd'.includes(k)) this.keys.add(k);
      else if (!onForm && k === 'arrowup') this.keys.add('w');
      else if (!onForm && k === 'arrowdown') this.keys.add('s');
      else if (!onForm && k === 'arrowleft') this.keys.add('a');
      else if (!onForm && k === 'arrowright') this.keys.add('d');

      if (mapped && !wasDown && !e.repeat) {
        this.recordKeyEvent('DOWN', mapped.norm, mapped.label);
      }
    };
    const ku = (e: KeyboardEvent) => {
      this.capsLockOn = e.getModifierState('CapsLock');
      if (e.key === 'CapsLock') return;
      const k = e.key.toLowerCase();
      const mapped = mapPlayKey(e, false);
      if (mapped) this.restHeldKeys.delete(mapped.norm);
      const wasDown = mapped ? this.keys.has(mapped.norm) : false;

      if (e.key === 'Shift') this.keys.delete('shift');
      if (e.key === 'Control') {
        if (this.keys.has('ctrl') && this.isDrivingHorse() && !this.mountCtrl.isHorseControlLocked && this.horseCtrlHeldSec < 0.24 && this.horsePaceProgress > 0) {
          // Tap singkat `Ctrl` saat kecepatan pelan/sedang -> turunkan progress kecepatan ~1 tahap (bila turun ke Walk, lepas latch Jog!)
          this.horsePaceProgress = Math.max(0, this.horsePaceProgress - 0.24);
          if (this.horsePaceProgress < 0.15) {
            this.horseJogLatched = false;
          }
        }
        this.keys.delete('ctrl');
      }
      if (k === ' ') {
        this.keys.delete('space');
        this.transfer.release();
        this.actions.setJumpHeld(false);
      }
      this.keys.delete(k);
      if (k === 'arrowup') this.keys.delete('w');
      if (k === 'arrowdown') this.keys.delete('s');
      if (k === 'arrowleft') this.keys.delete('a');
      if (k === 'arrowright') this.keys.delete('d');

      if (mapped && wasDown) {
        this.recordKeyEvent('UP', mapped.norm, mapped.label);
      }
    };
    const blur = () => {
      this.transfer.reset();
      this.restHeldKeys.clear();
      if (this.inputLogEnabled && this.keys.size > 0) {
        const active = Array.from(this.keys);
        this.keys.clear();
        for (const raw of active) {
          if (['w', 'a', 's', 'd', 'shift', 'space'].includes(raw)) {
            this.recordKeyEvent('UP', raw, raw === 'shift' ? 'Shift' : raw === 'space' ? 'Space' : raw.toUpperCase());
          }
        }
      } else {
        this.keys.clear();
      }
      this.mouseLookFallback = false;
    };

    const pd = (e: PointerEvent) => {
      this.lastXY = { x: e.clientX, y: e.clientY };
      this.floorDown = null;
      this.setNdc(e);

      if (this.timeline?.onViewportPointerDown?.(e, this.ndc, el)) {
        return;
      }

      // A) Mode Studio (`Object / Camera Mode`): MMB / RMB / Alt+LMB murni ROTASI Spectator (TANPA panning meski tahan Shift!)
      if (this.timeline?.drivesActor()) {
        if (e.button === 1 || e.button === 2 || (e.button === 0 && e.altKey)) {
          e.preventDefault();
          this.camDrag = 'orbit';
          el.setPointerCapture(e.pointerId);
        }
        return;
      }

      // B) Mode Playtest — Third-Person GTA & Spectator: klik di viewport langsung mengunci & memutar kamera ala GTA 5!
      if (this.isPlaytestRotatable()) {
        e.preventDefault();
        this.requestMouseLook();
        return;
      }

      // C) Mode Playtest — 4 Preset Kamera Tetap (`MOBA`, `Side`, `Cinema 85mm`, `Ortho Top`):
      //    TIDAK ada rotasi kamera dan TIDAK ada panning sama sekali!
      if (e.button !== 0 || e.altKey) {
        e.preventDefault();
        return;
      }

      // Klik Kiri pada 4 mode Preset Tetap: tetap bisa geser badan stickman atau klik lantai
      const controlLocked =
        this.actions.state === 'ragdoll' ||
        this.actions.state === 'revive' ||
        (this.actions.state === 'landing' && this.actions.landingVariant !== 'light');
      if (e.button === 0 && !controlLocked) {
        this.setNdc(e);
        this.ray.setFromCamera(this.ndc, this.cam.camera);
        const hits = this.ray.intersectObjects(this.view.pickables, false);
        if (hits.length) {
          const p = this.rayToPlane();
          if (p) {
            this.dragging = true;
            this.grab.set(this.loco.x - p.x, this.loco.z - p.z);
            this.lastPointer.copy(this.ndc);
            this.director.cancel();
            el.style.cursor = 'grabbing';
            el.setPointerCapture(e.pointerId);
            return;
          }
        }
        if (this.settings.clickFloorMode !== 'off') {
          this.floorDown = { x: e.clientX, y: e.clientY };
        }
      }
    };

    const pm = (e: PointerEvent) => {
      const rawDx = e.clientX - this.lastXY.x;
      const rawDy = e.clientY - this.lastXY.y;
      this.lastXY = { x: e.clientX, y: e.clientY };
      this.setNdc(e);
      if (this.timeline?.onViewportPointerMove?.(e, this.ndc, rawDx, rawDy, this.frame.h)) {
        return;
      }

      // Mode Studio (`Object / Camera Mode`): rotasi murni saat tahan MMB/RMB (0% panning)
      if (this.timeline?.drivesActor()) {
        if (this.camDrag === 'orbit') {
          this.cam.orbit(rawDx, rawDy, 0.0046);
        }
        return;
      }

      // Mode Playtest — GTA Mouse-Look & Spectator Mouse-Look: langsung berputar mulus mengikuti gerakan mouse!
      if (this.isMouseLookActive()) {
        const dx = document.pointerLockElement === el ? e.movementX : rawDx;
        const dy = document.pointerLockElement === el ? e.movementY : rawDy;
        if (Math.abs(dx) < 350 && Math.abs(dy) < 350) {
          const st = this.settings;
          this.cam.orbit(dx * (st.mouseSensX ?? 1), dy * (st.mouseSensY ?? 1) * (st.invertY ? -1 : 1), 0.0034 * st.mouseSensitivity);
          if (Math.abs(dx) + Math.abs(dy) > 0.5) this.lastMouseLookMs = performance.now();
          this.schedulePersist();
        }
        return;
      }

      if (this.dragging) {
        this.lastPointer.copy(this.ndc);
      }
    };

    const pu = (e: PointerEvent) => {
      if (this.timeline?.onViewportPointerUp?.(e)) {
        if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
        return;
      }
      if (this.camDrag !== 'none' && (e.button === 1 || e.button === 2 || e.button === 0)) {
        this.camDrag = 'none';
      }
      if (e.button === 0 && this.dragging) {
        this.dragging = false;
        this.loco.stopCommand();
        this.world.targetMarker.visible = false;
        el.style.cursor = this.hoveringBody ? 'grab' : 'default';
      } else if (e.button === 0 && this.floorDown) {
        const moved = Math.hypot(e.clientX - this.floorDown.x, e.clientY - this.floorDown.y);
        this.floorDown = null;
        if (moved < 6 && this.settings.clickFloorMode !== 'off') {
          this.setNdc(e);
          this.ray.setFromCamera(this.ndc, this.cam.camera);
          const floorHits = this.ray.intersectObjects(this.world.walkables, true);
          if (floorHits.length > 0) {
            const pt = floorHits[0].point;
            const tx = Math.round(pt.x * 100) / 100;
            const tz = Math.round(pt.z * 100) / 100;
            if (this.settings.clickFloorMode === 'waypoint') {
              if (this.onWaypointAdded) this.onWaypointAdded(tx, tz);
            } else if (this.settings.clickFloorMode === 'move') {
              this.clickMoveTo(tx, tz, pt.y);
            }
          }
        }
      }
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    };

    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      if (this.timeline?.onViewportWheel?.(delta)) return;
      if (!this.cam.follow) {
        // Spectator Playtest: scroll mengatur kecepatan terbang
        this.cam.zoom(delta);
        this.schedulePersist();
      } else if (this.settings.cameraPreset === 'tps') {
        // Third Person (GTA): scroll mengatur jarak dekat-sedang kamera di belakang karakter (1.4m .. 7.5m)
        const maxD = this.vehicles?.driving ? 45 : 7.5;
        this.cam.dist = Math.min(maxD, Math.max(1.4, this.cam.dist * Math.exp(delta * 0.001)));
        this.settings.distance = this.cam.dist;
        this.schedulePersist();
      }
    };

    const prevent = (e: Event) => e.preventDefault();

    const hover = (e: PointerEvent) => {
      if (this.timeline?.drivesActor() || this.isPlaytestRotatable()) {
        el.style.cursor = 'default';
        return;
      }
      if (this.dragging || this.camDrag !== 'none') return;
      this.setNdc(e);
      this.ray.setFromCamera(this.ndc, this.cam.camera);
      const hitBody = this.ray.intersectObjects(this.view.pickables, false).length > 0;
      this.hoveringBody = hitBody;
      if (hitBody) el.style.cursor = 'grab';
      else if (this.settings.clickFloorMode === 'waypoint') el.style.cursor = 'crosshair';
      else el.style.cursor = 'default';
    };

    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', blur);
    el.addEventListener('mousedown', (e) => {
      if (e.button === 1) e.preventDefault();
    });
    el.addEventListener('pointerdown', pd);
    el.addEventListener('pointermove', pm);
    el.addEventListener('pointermove', hover);
    el.addEventListener('pointerup', pu);
    el.addEventListener('pointercancel', pu);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('contextmenu', prevent);
    el.addEventListener('auxclick', prevent);
    const ro = new ResizeObserver(() => this.layout());
    ro.observe(this.container);
    this.disposeFns.push(() => {
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', blur);
      ro.disconnect();
    });
  }

  private setNdc(e: PointerEvent) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  private rayToPlane() {
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.loco.groundS.value);
    const out = new THREE.Vector3();
    return this.ray.ray.intersectPlane(plane, out);
  }

  /** WASD relatif kamera + drag mouse pada badan → perintah tingkat badan (Manusia atau Kuda RDR2!) */
  /* ───────── Duduk & Nyender (playtest) ───────── */
  /** Pose istirahat aktif: dekati titik → berbalik → tahan pose. */
  private restPose: {
    kind: 'sit' | 'lean';
    phase: 'approach' | 'turn' | 'hold';
    x: number;
    z: number;
    yaw: number;
    seat?: { h: number; back: number };
    wall?: { px: number; pz: number; nx: number; nz: number };
    t: number;
  } | null = null;
  private restRay = new THREE.Raycaster();
  private restHeldKeys = new Set<string>();
  /**
   * Salin SEKALI segitiga dunia di sekitar (cx, cz) ±r (tinggi y0..y1) ke satu mesh kecil sementara.
   * Raycast ke mesh peta gabungan (puluhan ribu segitiga per ubin) ratusan kali = layar membeku beberapa detik;
   * dengan mesh lokal ini seluruh pencarian dudukan/tembok cukup beberapa milidetik.
   */
  private localCollisionMesh(cx: number, cz: number, r: number, y0: number, y1: number) {
    const roots = this.world.supportGeometry ?? [this.world.group];
    const qb = new THREE.Box3(new THREE.Vector3(cx - r, y0, cz - r), new THREE.Vector3(cx + r, y1, cz + r));
    const wb = new THREE.Box3();
    const tb = new THREE.Box3();
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const out: number[] = [];
    for (const root of roots) {
      root.updateWorldMatrix(true, true);
      root.traverseVisible((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || m === this.world.targetMarker || !m.geometry?.attributes?.position) return;
        const g = m.geometry;
        if (!g.boundingBox) g.computeBoundingBox();
        wb.copy(g.boundingBox!).applyMatrix4(m.matrixWorld);
        if (!wb.intersectsBox(qb)) return;
        const pos = g.attributes.position;
        const idx = g.index;
        const n = idx ? idx.count : pos.count;
        const mw = m.matrixWorld;
        for (let k = 0; k + 2 < n; k += 3) {
          const i0 = idx ? idx.getX(k) : k;
          const i1 = idx ? idx.getX(k + 1) : k + 1;
          const i2 = idx ? idx.getX(k + 2) : k + 2;
          a.fromBufferAttribute(pos, i0).applyMatrix4(mw);
          b.fromBufferAttribute(pos, i1).applyMatrix4(mw);
          c.fromBufferAttribute(pos, i2).applyMatrix4(mw);
          tb.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c);
          if (!tb.intersectsBox(qb)) continue;
          out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
        }
      });
    }
    if (!out.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  }
  private rayHit(mesh: THREE.Mesh, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number) {
    this.restRay.set(new THREE.Vector3(ox, oy, oz), new THREE.Vector3(dx, dy, dz));
    this.restRay.far = far;
    const h = this.restRay.intersectObject(mesh, false)[0];
    if (!h || !h.face) return null;
    return { p: h.point.clone(), n: h.face.normal.clone(), d: h.distance };
  }
  /** Find an accessible edge with a level patch wide enough to support both hips. */
  private findSeat() {
    const L = this.loco;
    const g = L.groundS.value;
    const mesh = this.localCollisionMesh(L.x, L.z, 2.3, g + 0.15, g + 1.55);
    if (!mesh) return null;
    const down = (x: number, z: number) => {
      const hit = this.rayHit(mesh, x, g + 1.45, z, 0, -1, 0, 1.5);
      return hit && Math.abs(hit.n.y) > 0.82 ? hit.p.y - g : null;
    };
    const radius = BODY_R * 0.8;
    const col = { x: 0, z: 0, nx: 0, nz: 0, hit: false };
    const blocked = (x: number, z: number, r: number) =>
      this.terrain.collideCircle(x, z, r, col, g).hit ||
      this.terrain.collideElevatedBoxes(x, z, r, g, 0.55, col).hit;
    const clearPath = (x: number, z: number) => {
      const steps = Math.ceil(Math.hypot(x - L.x, z - L.z) / 0.12);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        if (blocked(L.x + (x - L.x) * t, L.z + (z - L.z) * t, radius)) return false;
      }
      return true;
    };
    // A chair back can hide the edge nearest the player. Try the two sides as well.
    const edgeAngles = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2];
    try {
      for (let r = 0.20; r <= 1.85; r += 0.09) {
        // Keep sample spacing tighter than half a stool seat, even on the outer rings.
        const samples = Math.max(24, Math.ceil(2 * Math.PI * r / 0.12));
        for (let k = 0; k < samples; k++) {
          const ang = L.heading + k * 2 * Math.PI / samples;
          const x = L.x + Math.sin(ang) * r, z = L.z + Math.cos(ang) * r;
          const h = down(x, z);
          if (h === null || h < 0.25 || h > 1.01) continue;
          for (const offset of edgeAngles) {
            const fx = -Math.sin(ang + offset), fz = -Math.cos(ang + offset);
            const front = down(x + fx * 0.17, z + fz * 0.17);
            if (front !== null && front > h - 0.16) continue;
            const sx = x - fx * 0.09, sz = z - fz * 0.09;
            const fits = [-0.105, 0.105].every(side =>
              [-0.065, 0.065].every(depth => {
                const y = down(sx + side * fz + depth * fx, sz - side * fx + depth * fz);
                return y !== null && Math.abs(y - h) < 0.035;
              })
            );
            if (!fits) continue;
            // moveTo reserves another 4 cm around the body. Find a real standing
            // point outside that clearance while keeping the hip on this surface.
            for (let back = 0.39; back <= 0.60; back += 0.04) {
              const tx = sx + fx * back, tz = sz + fz * back;
              if (!blocked(tx, tz, radius + 0.045) && clearPath(tx, tz)) {
                return { x: tx, z: tz, h: g + h, yaw: Math.atan2(fx, fz), back };
              }
            }
          }
        }
      }
      return null;
    } finally {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  /** Tembok terdekat (permukaan tegak) dalam 1.3 m setinggi dada; normal menghadap ke pemain. */
  private findWall(): { px: number; pz: number; nx: number; nz: number; d: number } | null {
    const L = this.loco;
    const g = L.groundS.value;
    const mesh = this.localCollisionMesh(L.x, L.z, 1.5, g + 0.9, g + 1.45);
    if (!mesh) return null;
    const y = g + 1.15;
    let best: { px: number; pz: number; nx: number; nz: number; d: number } | null = null;
    for (let k = 0; k < 36; k++) {
      const ang = (k / 36) * Math.PI * 2;
      const dx = Math.sin(ang);
      const dz = Math.cos(ang);
      const hit = this.rayHit(mesh, L.x, y, L.z, dx, 0, dz, 1.3);
      if (!hit || Math.abs(hit.n.y) > 0.35) continue;
      let nx = hit.n.x;
      let nz = hit.n.z;
      const nl = Math.hypot(nx, nz) || 1;
      nx /= nl;
      nz /= nl;
      if (nx * dx + nz * dz > 0) {
        nx = -nx;
        nz = -nz;
      }
      if (!best || hit.d < best.d) best = { px: hit.p.x, pz: hit.p.z, nx, nz, d: hit.d };
    }
    mesh.geometry.dispose();
    mesh.material.dispose();
    return best;
  }
  /** F / R: mulai duduk / nyender, atau berdiri bila pose yang sama sedang aktif. */
  toggleRest(kind: 'sit' | 'lean') {
    if (this.restPose?.kind === kind) {
      this.cancelRestPose();
      return;
    }
    if (this.actions.state !== 'grounded' || this.isDrivingHorse() || this.mountCtrl.isActive) return;
    const L = this.loco;
    const wall = kind === 'lean' ? this.findWall() : null;
    if (kind === 'lean' && !wall) return;
    const seat = kind === 'sit' ? this.findSeat() : null;
    this.cancelRestPose();
    this.director.cancel();
    L.stopCommand();
    L.stance = 'stand';
    if (wall) {
      this.restPose = { kind, phase: 'approach', x: wall.px + wall.nx * 0.41, z: wall.pz + wall.nz * 0.41,
        yaw: Math.atan2(wall.nx, wall.nz), wall, t: 0 };
    } else if (seat) {
      this.restPose = { kind, phase: 'approach', x: seat.x, z: seat.z,
        yaw: seat.yaw, seat, t: 0 };
    } else {
      this.restPose = { kind, phase: 'turn', x: L.x, z: L.z, yaw: L.heading, t: 0 };
    }
    L.bodyRScale = 0.8;
    this.manualMove = false;
    this.restHeldKeys = new Set([...this.keys].filter(k => ['w', 'a', 's', 'd'].includes(k)));
  }

  cancelRestPose() {
    if (!this.restPose) return;
    const L = this.loco;
    L.resting = false;
    L.bodyRScale = 1;
    L.faceTo(null);
    L.stopCommand();
    this.restPose = null;
    this.restHeldKeys.clear();
  }

  private updateRestPose(dt: number) {
    const rp = this.restPose;
    if (!rp) return;
    const L = this.loco;
    if (this.actions.state !== 'grounded' || this.isDrivingHorse() || this.mountCtrl.isActive) {
      this.cancelRestPose();
      return;
    }
    if (rp.phase === 'approach') {
      if (rp.t === 0) L.moveTo(rp.x, rp.z, 0.95, true);
      const d = Math.hypot(L.x - rp.x, L.z - rp.z);
      rp.t += dt;
      if (d < 0.055 || (rp.t > 0.75 && L.speed < 0.03 && d < 0.095)) {
        L.stopCommand();
        rp.phase = 'turn';
      } else if (rp.t > 5) {
        this.cancelRestPose();
      }
      return;
    }
    L.faceTo(rp.yaw);
    if (rp.phase === 'hold') return;
    const dyaw = rp.yaw - L.heading;
    if (Math.abs(Math.atan2(Math.sin(dyaw), Math.cos(dyaw))) > 0.055 || L.speed > 0.07 || L.restWeight > 0) return;
    // Correct for the actual stopping point so contact stays on the chosen surface.
    const forwardError = (L.x - rp.x) * Math.sin(rp.yaw) + (L.z - rp.z) * Math.cos(rp.yaw);
    if (rp.wall) {
      L.restSupport = { kind: 'wall', surfaceY: L.groundS.value, back: 0.41 + forwardError - DIM.torsoR * DIM.torsoDepth };
    } else if (rp.seat) {
      L.restSupport = { kind: 'seat', surfaceY: rp.seat.h, back: rp.seat.back + forwardError };
    } else {
      let back = 0.31;
      let y = this.terrain.heightAt(L.x - Math.sin(rp.yaw) * back, L.z - Math.cos(rp.yaw) * back, L.groundS.value);
      if (Math.abs(y - L.groundS.value) > 0.16) {
        back = 0;
        y = this.terrain.heightAt(L.x, L.z, L.groundS.value);
      }
      L.restSupport = { kind: 'floor', surfaceY: y, back };
    }
    L.resting = true;
    rp.phase = 'hold';
  }

  private applyManual(frameDt = 1 / 60) {
    this.loco.frontRefYaw = this.cam.sYaw;
    const drivingHorse = this.isDrivingHorse();
    const cr = this.recCruise;
    if (
      cr &&
      (this.keys.has('w') ||
        this.keys.has('s') ||
        this.keys.has('ctrl') ||
        this.dragging ||
        !this.cam.follow ||
        (cr.horse
          ? !drivingHorse || this.horseLoco.isRagdolling || this.mountCtrl.isHorseControlLocked
          : drivingHorse || this.mountCtrl.state !== 'unmounted' || this.actions.state === 'ragdoll' || this.actions.state === 'revive'))
    )
      this.recCruise = null;
    const cruise = this.recCruise;
    const lockedRideFlow = this.mountCtrl.isHorseControlLocked || (drivingHorse && this.horseLoco.isRagdolling);

    if (lockedRideFlow) {
      // Saat `dismount_braking` (tunggu berhenti otomatis lalu turun), `mounting` (termasuk Running Mount yang terus jalan!),
      // `dismounting`, atau `bail_dismount`: kunci input pemain agar kuda tidak bisa dikendalikan manual!
      this.manualMove = false;
      this.loco.stopCommand();
      this.horseLoco.setReinControl(false, 0);
      if (!this.mountCtrl.isRunningMountClimbing && this.mountCtrl.state !== 'dismount_braking') {
        this.horseLoco.stopCommand();
      }
      return;
    }

    const baseSp = this.settings.speed;
    // jongkok: jalan pelan / Shift = lari jongkok; mengendap: selalu pelan & hati-hati
    const stance = this.loco.stance;
    const sp =
      stance === 'crouch'
        ? this.keys.has('shift') ? 2.8 : Math.min(baseSp, 1.05)
        : stance === 'sneak'
          ? Math.min(baseSp, 0.72)
          : this.keys.has('shift') ? Math.max(baseSp * 2.4, 5.6) : cruise && !cruise.horse ? cruise.speed : baseSp;

    // Skema Progress `Shift` Dinamis + Latch `Trot / Jog`:
    //   • `0..14%`   : `Walk` (`1.42..1.85 m/s`)
    //   • `15..42%`  : `Trot / Jog` (`2.90..4.40 m/s` — klik `Shift` kecil mengunci di Trot/Jog sampai user melepas WASD!)
    //   • `43..72%`  : `Canter / Lope` (`4.90..6.95 m/s`)
    //   • `73..100%` : `Gallop` (`7.50..10.60 m/s`)
    const anyWasd = this.keys.has('w') || this.keys.has('a') || this.keys.has('s') || this.keys.has('d') || !!cruise;
    if (drivingHorse) {
      if (this.mountCtrl.justFinishedRunningMount) {
        // Selesai naik sambil lari (`running_mount`): langsung warisi momentum Trot/Jog (atau Canter jika Shift masih ditahan!)
        this.mountCtrl.justFinishedRunningMount = false;
        this.horseJogLatched = true;
        this.horsePaceProgress = Math.max(this.horsePaceProgress, this.keys.has('shift') ? 0.36 : 0.24);
      }
      if (!anyWasd) {
        // Begitu user melepas energi kuda (`WASD` dilepas), lepas latch Trot/Jog agar nanti mulai dari Walk lagi!
        this.horseJogLatched = false;
      }
      if (this.keys.has('ctrl')) {
        this.horseCtrlHeldSec += frameDt;
        if (this.horseCtrlHeldSec >= 0.20) {
          this.horseJogLatched = false;
          this.horsePaceProgress = Math.max(0, this.horsePaceProgress - frameDt * 2.6);
        }
      }
      if (cruise?.horse) {
        // tempomat rekam: gait awal ditahan (Shift tetap bisa menaikkan lewat ketukan)
        this.horseShiftReleasedSec = 0;
      } else if (this.keys.has('shift') && anyWasd && !this.keys.has('ctrl')) {
        this.horseShiftReleasedSec = 0;
        this.horseJogLatched = true;
        if (this.horsePaceProgress < 0.22) {
          this.horsePaceProgress = 0.22;
        }
      } else {
        this.horseShiftReleasedSec += frameDt;
        if (this.horseShiftReleasedSec >= 0.55) {
          // Jika `WASD` masih ditekan & sudah masuk Trot/Jog (`horseJogLatched`), JANGAN turun balik ke Walk — tahan di lantai `22%`!
          const floorPace = anyWasd && this.horseJogLatched ? 0.22 : 0;
          const decayRate = anyWasd ? 0.14 : 0.28;
          this.horsePaceProgress = Math.max(floorPace, this.horsePaceProgress - decayRate * frameDt);
        }
        if (!anyWasd && this.horseLoco.speed < 0.25) {
          this.horsePaceProgress = 0;
        }
      }
    } else {
      this.horsePaceProgress = 0;
      this.horseJogLatched = false;
    }

    const p = this.horsePaceProgress;
    let horseSp = 1.50;
    if (p <= 0.14) {
      // Walk santai gagah (`1.50..2.15 m/s`)
      horseSp = 1.50 + (p / 0.14) * 0.65;
    } else if (p <= 0.42) {
      // Trot / Jog pegas ringan (`3.60..5.80 m/s` — 1x klik Shift 22% = ~4.23 m/s!)
      horseSp = 3.60 + ((p - 0.14) / 0.28) * 2.20;
    } else if (p <= 0.72) {
      // Canter / Lope bertenaga (`6.80..10.50 m/s`)
      horseSp = 6.80 + ((p - 0.42) / 0.30) * 3.70;
    } else {
      // Gallop lari kencang asli kuda pacu (`11.50..16.50 m/s` ≈ 60 km/jam!)
      horseSp = 11.50 + ((p - 0.72) / 0.28) * 5.00;
    }

    // Selama karakter manusia sedang terkapar ragdoll, sedang animasi bangkit (`revive`), atau sedang guling/heavy-drop
    const bodyBusy =
      !drivingHorse &&
      (this.actions.state === 'traversal' || this.actions.state === 'ragdoll' ||
        this.actions.state === 'revive' ||
        (this.actions.state === 'landing' && this.actions.landingVariant !== 'light'));
    if (bodyBusy && this.cam.follow) {
      if (this.dragging) {
        this.dragging = false;
        this.world.targetMarker.visible = false;
      }
      this.manualMove = false;
      this.loco.stopCommand();
      return;
    }

    if (this.dragging && !drivingHorse) {
      this.cancelRestPose();
      this.ray.setFromCamera(this.lastPointer, this.cam.camera);
      const p = this.rayToPlane();
      if (p) {
        const tx = p.x + this.grab.x;
        const tz = p.z + this.grab.y;
        const dragDist = Math.hypot(tx - this.loco.x, tz - this.loco.z);
        const dragSp = Math.min(7.2, Math.max(baseSp, dragDist * 3.8));
        this.loco.moveTo(tx, tz, dragSp, true);
        this.world.targetMarker.visible = true;
        this.world.targetMarker.position.set(tx, this.terrain.heightAt(tx, tz) + 0.03, tz);
      }
      this.manualMove = true;
      return;
    }

    let f = 0;
    let rgt = 0;
    if (this.keys.has('w') && !this.restHeldKeys.has('w')) f += 1;
    if (this.keys.has('s') && !this.restHeldKeys.has('s')) f -= 1;
    if (this.keys.has('d') && !this.restHeldKeys.has('d')) rgt += 1;
    if (this.keys.has('a') && !this.restHeldKeys.has('a')) rgt -= 1;
    if (cruise) f = 1; // tempomat rekam = W ditahan (A / D tetap membelokkan)

    // Spectator (Follow mati): WASD menerbangkan KAMERA, bukan karakter.
    if (!this.cam.follow) {
      let u = 0;
      if (this.keys.has('space') || this.keys.has('e')) u += 1;
      if (this.keys.has('q')) u -= 1;
      this.cam.flyInput = { f, r: rgt, u };
      this.cam.flyFast = this.keys.has('shift');
      this.horseLoco.setReinControl(false, 0);
      if (this.manualMove) {
        this.manualMove = false;
        this.loco.stopCommand();
        this.horseLoco.stopCommand();
      }
      f = rgt = 0;
    } else {
      this.cam.flyInput = { f: 0, r: 0, u: 0 };
    }

    const ctrlReinHeld = drivingHorse && this.cam.follow && this.keys.has('ctrl') && this.horseCtrlHeldSec >= 0.20;
    this.horseLoco.setReinControl(ctrlReinHeld, rgt);
    this.mountCtrl.setSpurState(
      drivingHorse && !ctrlReinHeld && this.cam.follow && this.horsePaceProgress >= 0.72 && (f !== 0 || rgt !== 0)
    );

    if (ctrlReinHeld) {
      // `Ctrl` di RDR2 mengesampingkan gas maju WASD untuk mengerem aktif lalu mundur sangat pelan!
      this.director.cancel();
      this.loco.stopCommand();
      this.horseLoco.stopCommand();
      this.world.targetMarker.visible = false;
      this.manualMove = true;
    } else if (f !== 0 || rgt !== 0) {
      this.director.cancel();
      const fw = this.cam.groundForward(this.tmp2);
      const rt = this.cam.groundRight(this.tmp2b);
      let vx = fw.x * f + rt.x * rgt;
      let vz = fw.y * f + rt.y * rgt;
      const m = Math.hypot(vx, vz);
      if (drivingHorse) {
        vx = (vx / m) * horseSp;
        vz = (vz / m) * horseSp;
        this.horseLoco.setVelocityCommand(vx, vz);
        this.loco.stopCommand();
      } else if (this.mountCtrl.state === 'running_mount') {
        // JANGAN batalkan `running_mount` saat pemain masih menahan `W+Shift`!
        // Izinkan W/A/D mengarahkan arah kuda secara halus; hanya batalkan jika pemain sengaja menekan `S` (mundur menjauh)!
        if (f < 0 && rgt === 0) {
          this.mountCtrl.cancelApproach(this.horseLoco);
          vx = (vx / m) * sp;
          vz = (vz / m) * sp;
          this.loco.setVelocity(vx, vz);
        } else {
          this.mountCtrl.steerRunningMount(Math.atan2(vx, vz));
        }
      } else {
        this.cancelRestPose();
        // Keep the planted feet under the body until it can carry its own weight.
        if (this.loco.restWeight > 0.40) return;
        this.mountCtrl.cancelApproach(this.horseLoco);
        // Shift uses the same run command as free locomotion, in every direction.
        const speed = this.loco.aiming && !this.keys.has('shift')
          ? Math.min(sp, m / Math.hypot(f / (f < 0 ? 1.55 : 2), rgt / 1.38))
          : sp;
        this.loco.setVelocity((vx / m) * speed, (vz / m) * speed);
      }
      this.world.targetMarker.visible = false;
      this.manualMove = true;
    } else if (this.manualMove) {
      this.manualMove = false;
      if (!this.mountCtrl.isApproaching) this.loco.stopCommand();
      if (drivingHorse) this.horseLoco.stopCommand();
    }


    // Tampilkan cincin target saat sedang menuju titik klik-lantai
    if (!drivingHorse && !this.dragging && !this.director.running && this.loco.cmd.mode === 'target' && !this.restPose) {
      const c = this.loco.cmd;
      this.world.targetMarker.visible = true;
      this.world.targetMarker.position.set(c.tx, this.terrain.heightAt(c.tx, c.tz) + 0.03, c.tz);
    } else if (!this.dragging) {
      this.world.targetMarker.visible = false;
    }
  }

  /* ───────── loop utama (Fixed 120Hz Simulation + Smooth Render) ───────── */
  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    // peta sedang dibangun bertahap → jangan simulasi/render (dunia belum lengkap); loader viewport yang tampil
    if (this.mapLoad.active) {
      this.last = now;
      return;
    }
    const rawDt = (now - this.last) / 1000;
    const dt = this.fixedRenderDt ?? Math.min(Math.max(rawDt, 0.0005), 0.1);
    this.last = now;
    this.fpsAvg = this.fpsAvg * 0.92 + (1 / Math.max(rawDt, 0.001)) * 0.08;

    this.timeline?.beforeFrame(now);
    const live = !this.timeline?.drivesActor();
    const aim = live && this.capsLockOn && this.cam.follow && this.settings.playtestMode === 'human'
      && this.mountCtrl.state === 'unmounted' && this.rider.state === 'none' && !this.trainDriving
      && !this.restPose && !this.dragging && !this.director.running
      && (this.actions.state === 'grounded' || this.actions.state === 'jump_anticipation'
        || this.actions.state === 'airborne' || (this.actions.state === 'landing' && this.actions.landingVariant === 'light'));
    this.loco.setBodyAim(aim ? this.cam.sYaw + Math.PI : null, this.settings.cameraPreset === 'tps' ? this.cam.sPitch : 0);
    if (live) {
      if (this.trainDriving) {
        this.manualMove = false;
        this.loco.stopCommand();
      } else this.applyManual(dt * this.settings.timeScale);
    } else if (!this.cam.follow) {
      let f = 0, rgt = 0, u = 0;
      if (this.keys.has('w')) f += 1;
      if (this.keys.has('s')) f -= 1;
      if (this.keys.has('d')) rgt += 1;
      if (this.keys.has('a')) rgt -= 1;
      if (this.keys.has('e') || (this.camDrag !== 'none' && this.keys.has('space'))) u += 1;
      if (this.keys.has('q')) u -= 1;
      this.cam.flyInput = { f, r: rgt, u };
      this.cam.flyFast = this.keys.has('shift');
    }
    if (!live || !this.cam.follow || !this.mountCtrl.isMounted) this.transfer.reset();
    this.acc = live ? this.acc + dt * this.settings.timeScale : 0;
    let n = 0;
    while (this.acc >= FIXED_DT && n < 24) {
      if (this.trainDriving) this.stepTrainDriver(FIXED_DT);
      this.world.train?.update(this.simTime + FIXED_DT,
        this.mountCtrl.isActive || this.rider.active ? undefined : this.actions, this.horseLoco);
      this.updateRestPose(FIXED_DT);
      this.hazardCols.length = 0;
      const hasHazards = this.activeMapSpec ? !!this.activeMapSpec.hazards : this.settings.map === 'arena';
      if (hasHazards) {
        evalArenaHazards(this.simTime, this.hazardCols);
      }

      // 1) Step fisika & animasi prediktif Kuda + VFX Debu Tanah proporsional kecepatan rem/skid!
      if (this.settings.playtestMode === 'human' && this.mountCtrl.state === 'unmounted' && !this.director.running) {
        this.mountCtrl.stepUrgentAutoAlign(FIXED_DT, this.loco, this.actions, this.horseLoco, this.terrain);
      }
      if (this.keys.has('ctrl') || !this.mountCtrl.isMounted) this.transfer.reset();
      else this.transfer.matchPace(this.horseLoco);
      this.horseLoco.step(FIXED_DT);
      const dustTel = this.horseLoco.getDustTelemetry();
      this.horseDust.updateFromHorse(
        FIXED_DT,
        this.horseLoco.curSnap.hooves,
        this.horseLoco.vx,
        this.horseLoco.vz,
        dustTel.slideIntensity,
        dustTel.brakeIntensity,
        dustTel.gallopIntensity
      );
      // Debu tanah halus saat karakter ragdoll keseret di atas tanah dengan momentum kencang!
      if (this.actions.state === 'ragdoll') {
        const rp = this.actions.curWorldPose.pelvis;
        const rpp = this.actions.prevWorldPose.pelvis;
        const rgY = this.terrain.heightAt(rp.x, rp.z, rp.y);
        const rvx = (rp.x - rpp.x) / FIXED_DT;
        const rvz = (rp.z - rpp.z) / FIXED_DT;
        const rSpd = Math.hypot(rvx, rvz);
        if (rp.y - rgY < 0.44 && rSpd > 1.8 && Math.random() < Math.min(0.42, rSpd * 0.05)) {
          this.horseDust.emitPuff(
            rp.x + (Math.random() - 0.5) * 0.25,
            rgY + 0.06,
            rp.z + (Math.random() - 0.5) * 0.25,
            -rvx * 0.14 + (Math.random() - 0.5) * 0.7,
            0.45 + Math.random() * 0.55,
            -rvz * 0.14 + (Math.random() - 0.5) * 0.7,
            0.38,
            1.65 + Math.random() * 0.6,
            0.45 + Math.random() * 0.25,
            0.34
          );
        }
      }

      // 2) Jika kuda baru saja tabrakan/jatuh masuk Ragdoll saat ada penunggang -> lontarkan penunggang ke Ragdoll FISIKA MURNI 1.0x!
      if (this.horseLoco.justEnteredRagdoll) {
        this.horseLoco.justEnteredRagdoll = false;
        this.horsePaceProgress = 0;
        this.horseJogLatched = false;
        if (this.mountCtrl.isActive) {
          const p = this.mountCtrl.curRiderPose;
          const rGround = this.terrain.heightAt(p.pelvis.x, p.pelvis.z, this.horseLoco.groundY);
          this.mountCtrl.forceUnmounted(this.horseLoco);
          this.loco.handoffFromExternal({
            x: p.pelvis.x,
            z: p.pelvis.z,
            y: rGround,
            vx: this.horseLoco.ragdollCrashPreVx,
            vz: this.horseLoco.ragdollCrashPreVz,
            heading: this.horseLoco.heading,
            leftAnkle: { x: p.ankle[0].x, z: p.ankle[0].z },
            rightAnkle: { x: p.ankle[1].x, z: p.ankle[1].z },
          });
          this.actions.state = 'grounded';
          copyWorldPose(this.actions.curWorldPose, p);
          copyWorldPose(this.actions.prevWorldPose, p);
          writeWorldPoseToRig(p, this.loco, this.rig);
          this.actions.applyImpact({ vx: 0, vy: 0, vz: 0, forceRagdoll: true });
        }
      }

      // Debu tanah saat ragdoll kuda terpelanting/keseret kencang
      if (this.horseLoco.isRagdolling && this.horseLoco.speed > 1.8 && Math.random() < 0.35) {
        this.horseDust.emitPuff(
          this.horseLoco.x + (Math.random() - 0.5) * 0.5,
          this.horseLoco.groundY + 0.12,
          this.horseLoco.z + (Math.random() - 0.5) * 0.5,
          -this.horseLoco.vx * 0.12,
          0.55 + Math.random() * 0.5,
          -this.horseLoco.vz * 0.12,
          0.55,
          2.0,
          0.60,
          0.38
        );
      }

      // 1b) Kendaraan (physics sendiri; tidak jalan saat film) + pengemudi
      const filmDriven = !!this.timeline?.drivesActor();
      const vm = this.vehicles;
      if (vm && !filmDriven) {
        vm.inputEnabled = this.rider.seated && this.cam.follow;
        const rv = vm.byId(this.riderTarget);
        if (this.exitPending && rv && rv.prepareExit(FIXED_DT)) {
          this.exitPending = false;
          this.rider.beginExit();
        }
        vm.step(FIXED_DT);
        if (rv) {
          this.rider.steer = rv.steerVis();
          this.rider.sticks = rv.stickVis();
        }
        if (this.rider.state === 'approach' && rv) {
          this.approachT += FIXED_DT;
          const bp = vm.boardPoint(rv);
          const d = Math.hypot(bp.x - this.loco.x, bp.z - this.loco.z);
          if (d < 0.35 || this.approachT > 12 || (this.loco.cmd.mode === 'none' && d < 1.2)) {
            if (d > 0.05) this.loco.reset(bp.x, bp.z, this.rider.startYaw(rv.access), bp.y);
            this.rider.state = 'none';
            this.startBoarding(rv);
          }
        }
        if (this.rider.active) {
          const r = this.rider.step(FIXED_DT);
          if (this.rider.seated && rv && vm.driving !== rv && !this.exitPending) vm.enter(rv);
          // karakter mengikuti kendaraan (posisi logis untuk ruang/kamera)
          this.loco.x = this.rider.cur.pelvis.x;
          this.loco.z = this.rider.cur.pelvis.z;
          if (r === 'exited') this.finishExit();
        }
      }
      const inVehicle = this.rider.active;

      // 2) Step Manusia: bila sedang memanjat/duduk/turun pelana -> dikendalikan `mountCtrl`;
      //    bila di tanah (termasuk saat `approaching` berjalan menghampiri sanggurdi!) -> `actions.step` normal!
      if (inVehicle) {
        // karakter "duduk di kabin": dibekukan & disembunyikan selama mengemudi
      } else if (this.mountCtrl.isActive) {
        this.horseLoco.applyToModel(this.horseView, 1);
        this.mountCtrl.step(
          FIXED_DT,
          this.loco,
          this.rig,
          this.actions,
          this.horseLoco,
          this.horseView,
          this.cam.sYaw,
          { source: 'Playtest', simTimeSec: this.simTime }
        );
        if (this.cam.follow && this.settings.playtestMode === 'human')
          this.transfer.step(FIXED_DT, this.mountCtrl, this.horseLoco, this.actions);
      } else {
        this.director.tick(FIXED_DT);
        this.actions.step(FIXED_DT, this.hazardCols);

        // Pemisahan lembut saat manusia berjalan kaki menyentuh badan kuda (`0.58m` agar sanggurdi `0.74m` bebas dijangkau!)
        if (this.actions.state === 'grounded') {
          const dx = this.loco.x - this.horseLoco.x;
          const dz = this.loco.z - this.horseLoco.z;
          const d = Math.hypot(dx, dz);
          const minSep = 0.58;
          if (d > 1e-4 && d < minSep && Math.abs(this.loco.groundS.value - this.horseLoco.groundY) < 0.85) {
            const push = (minSep - d) * 0.55;
            const nx = dx / d;
            const nz = dz / d;
            this.terrain.refY = this.loco.groundS.value;
            const pushed = this.terrain.collideCircle(
              this.loco.x + nx * push,
              this.loco.z + nz * push,
              0.30
            );
            this.loco.x = pushed.x;
            this.loco.z = pushed.z;
          }
        }

        // Bila pemain menekan `[E]` dari jarak menengah/jauh, pandu langkah mendekat sampai menyentuh sanggurdi lalu mulai memanjat!
        if (this.mountCtrl.isApproaching) {
          this.horseLoco.applyToModel(this.horseView, 1);
          const startedClimb = this.mountCtrl.stepApproach(
            FIXED_DT,
            this.loco,
            this.actions,
            this.horseLoco,
            this.horseView,
            this.terrain,
            { source: 'Playtest', simTimeSec: this.simTime }
          );
          if (startedClimb && this.cam.follow && this.settings.cameraPreset === 'tps' && this.cam.dist < 3.6) {
            this.cam.dist = 3.75;
            this.settings.distance = 3.75;
          }
        }
      }

      if (this.arenaNpcs && this.arenaNpcs.enabled) {
        this.arenaNpcs.step(FIXED_DT, this.hazardCols);
      }

      // Resolusi tabrakan 3D Badan + Kepala antar-karakter manusia
      this.actorScratch.length = 0;
      if (!this.mountCtrl.isActive) {
        this.actorScratch.push({ id: 'player', loco: this.loco, rig: this.rig, actions: this.actions });
      }
      if (this.arenaNpcs && this.arenaNpcs.enabled) {
        for (const npc of this.arenaNpcs.npcs) this.actorScratch.push(npc);
      }
      const studioOthers = this.timeline?.getCharacterActors?.();
      if (studioOthers) {
        for (const sa of studioOthers) this.actorScratch.push(sa);
      }
      if (this.actorScratch.length > 1) {
        resolveCharacterCollisions(this.actorScratch, this.terrain);
      }

      this.simTime += FIXED_DT;
      this.acc -= FIXED_DT;
      n++;
    }
    if (n === 24) this.acc = 0;
    if (live && n > 0 && (this.loco.speed > 0.05 || this.horseLoco.speed > 0.05 || !this.cam.follow)) {
      this.schedulePersist();
    }

    // Air mengikuti playhead saat scrub/ekspor, termasuk saat melompat mundur.
    const wp07Film = this.activeMapSpec?.id === WP07_FILM_ID;
    const daylight = wp07Film || this.activeMapSpec?.look === 'wp07';
    const filmTime = !live && ((this.activeMapSpec?.base ?? this.settings.map) === 'town' || wp07Film)
      ? this.timeline?.filmTimeSec?.() : undefined;
    const alpha = Math.min(1, Math.max(0, this.acc / FIXED_DT));
    const renderTime = Math.max(0, this.simTime - (1 - alpha) * FIXED_DT);
    // The underwater insert belongs to the film timeline, never to the playtest clock.
    this.world.updateDynamic?.(filmTime ?? this.simTime, live ? (wp07Film ? 0 : renderTime) : filmTime);
    this.arenaNpcs?.updateViews(live);

    const activeRoomX = this.isDrivingHorse() ? this.horseLoco.x : this.loco.x;
    const activeRoomZ = this.isDrivingHorse() ? this.horseLoco.z : this.loco.z;
    const activeRoomY = this.isDrivingHorse() ? this.horseLoco.groundY : this.loco.groundS.value;

    if (live) {
      this.room = this.terrain.roomAt(activeRoomX, activeRoomZ, activeRoomY);
      // di dalam ruangan kamera turun ke belakang bahu (pitch ≤ 0.42 rad ≈ 24°) agar isi ruangan terlihat di bawah plafon
      const inTrain = this.world.train?.cabin(activeRoomX, activeRoomY, activeRoomZ);
      this.cam.pitchLimit = inTrain ? 0.28 : this.room ? 0.42 : Infinity;
      this.cam.allowLift = !this.room && !inTrain;
    } else {
      this.cam.pitchLimit = Infinity;
      this.cam.allowLift = true;
    }

    const interaction = this.dragging ? 'drag' : this.hoveringBody ? 'hover' : 'idle';
    let focusX = this.loco.x;
    let focusZ = this.loco.z;
    let charBaseY =
      this.actions.state === 'grounded'
        ? this.loco.groundS.value
        : this.actions.curWorldPose.pelvis.y - 0.9;
    let pivotOffsetY = this.settings.cameraPreset === 'tps' ? 1.52 : 1.02;

    if (live) {
      this.horseLoco.applyToModel(this.horseView, alpha);

      if (this.rider.active) {
        blendWorldPoses(this.rider.prev, this.rider.cur, alpha, this.renderPose);
        this.view.applyWorldPose(this.renderPose, this.rig, 'idle');
      } else if (this.mountCtrl.isActive) {
        blendWorldPoses(this.mountCtrl.prevRiderPose, this.mountCtrl.curRiderPose, alpha, this.renderPose);
        this.view.applyWorldPose(this.renderPose, this.rig, 'idle');
      } else {
        blendWorldPoses(this.actions.prevWorldPose, this.actions.curWorldPose, alpha, this.renderPose,
          this.actions.state === 'grounded' && this.loco.aimWeight > 0);
        this.view.applyWorldPose(this.renderPose, this.rig, interaction);
      }
      this.horseView.setReinHands(this.mountCtrl.isActive && !this.rider.active ? this.renderPose.hand : null);
      this.view.contactShadow.visible = !this.mountCtrl.isMounted;
      this.playerWardrobe?.updateWorld(this.renderPose);

      if (this.settings.playtestMode === 'horse') {
        focusX = this.horseView.group.position.x;
        focusZ = this.horseView.group.position.z;
        charBaseY = this.horseView.group.position.y;
        pivotOffsetY = this.settings.cameraPreset === 'tps' ? 1.38 : 1.05;
      } else if (this.mountCtrl.isActive || this.rider.active) {
        focusX = this.renderPose.pelvis.x;
        focusZ = this.renderPose.pelvis.z;
        charBaseY = this.renderPose.pelvis.y - 0.95;
        pivotOffsetY = this.settings.cameraPreset === 'tps' ? 1.48 : 1.05;
      } else {
        focusX = this.renderPose.pelvis.x;
        focusZ = this.renderPose.pelvis.z;
        if (this.actions.state === 'grounded') {
          const posture = Math.max(this.loco.stanceCrouchS, this.loco.stanceSneakS, this.loco.restWeight);
          pivotOffsetY += posture * Math.min(0, this.renderPose.pelvis.y - this.renderPose.groundY - IDLE_HIP_H);
        }
        charBaseY =
          this.actions.state === 'grounded'
            ? this.renderPose.groundY
            : this.renderPose.pelvis.y - 0.9;
      }
    }
    this.timeline?.afterPose();

    if (this.vehicles) {
      const film = !!this.timeline?.drivesActor();
      this.vehicles.setVisible(!film);
      this.world.setFilmMode?.(film);
      this.vehicles.sync();
      if (live && this.rider.seated && this.vehicles.driving) {
        this.vehicles.cameraTarget(this.vehicleTarget);
        focusX = this.vehicleTarget.x;
        focusZ = this.vehicleTarget.z;
        charBaseY = this.vehicleTarget.y;
        pivotOffsetY = 0;
      }
    }
    if (live && this.trainDriving && this.world.train) {
      // kamera masinis: ikuti lokomotif dari atas-belakang (bukan terjepit di dalam kabin)
      const eng = this.world.train.frames[0];
      focusX = eng.x;
      focusZ = eng.z;
      charBaseY = 5.2;
      pivotOffsetY = 0;
    }

    this.focusPt.set(focusX, charBaseY + pivotOffsetY, focusZ);
    this.timeline?.beforeCamera();
    if (live) this.applyFollowRotation(dt);
    this.cam.update(dt, this.simTime, this.focusPt);

    const s = this.settings;
    const focus = s.autoFocus ? this.cam.distanceTo(this.focusPt) : s.focusDist;
    if (s.autoFocus) s.focusDist = focus;

    const studioRender = this.timeline?.resolveRenderCamera?.(dt, this.frame.w / Math.max(1, this.frame.h));
    if (studioRender) {
      // Di Object/Camera Mode, matikan seluruh gizmo debug matematika playtest & titik waypoint lama!
      this.gizmos.group.visible = false;
      this.world.targetMarker.visible = false;

      // Bayangan matahari (`sun`) & deteksi ruangan mengikuti VIEWPORT AKTIF USER saat ini (bukan karakter playtest!)
      const vCam = studioRender.mainCamera;
      vCam.updateMatrixWorld();
      const vPos = vCam.position;
      vCam.getWorldDirection(this.tmpCamDir);
      // Pusatkan kotak bayangan 14m di depan mata kamera viewport aktif agar area yang dilihat selalu tajam berbayang
      const anchorX = vPos.x + this.tmpCamDir.x * 14;
      const anchorZ = vPos.z + this.tmpCamDir.z * 14;
      const anchorY = this.terrain.heightAt(anchorX, anchorZ, 0);
      this.room = this.terrain.roomAt(vPos.x, vPos.z, Math.max(0, vPos.y - 1.2));

      const shading = studioRender.shading ?? this.viewportShading;
      const isFinalLook = shading === 'rendered';
      const sun = this.world.sun;
      sun.castShadow = isFinalLook;
      const sScale = Math.max(1, Math.abs(sun.shadow.camera.right) / 22);
      const sx = isFinalLook ? 22 : 12;
      const sy = isFinalLook ? 15.5 : 30;
      const sz = isFinalLook ? 14 : 10;
      const snapped = snapShadowAnchor(sun, anchorX, anchorY, anchorZ, sx, sy, sz);
      sun.position.set(snapped.x + sx * sScale, snapped.y + sy * sScale, snapped.z + sz * sScale);
      sun.target.position.copy(snapped);
      sun.target.updateMatrixWorld();

      if (this.lastPostCamera !== studioRender.mainCamera) {
        this.post.setCamera(studioRender.mainCamera);
        this.post.motion.fresh = true;
        this.lastPostCamera = studioRender.mainCamera;
      }
      this.renderer.toneMapping = isFinalLook ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping;
      this.renderer.toneMappingExposure = Math.pow(2, studioRender.exposure) * (isFinalLook ? 0.98 : 0.95);
      this.scene.environmentIntensity = isFinalLook ? 0.70 : shading === 'material' ? 0.18 : 0;
      this.post.setCinematic(isFinalLook, daylight);
      const cv = this.renderer.domElement;
      this.post.setDof(
        studioRender.dofFocus,
        studioRender.dofAperture,
        studioRender.dofFstop && studioRender.dofFocal
          ? { fstop: studioRender.dofFstop, focalMm: studioRender.dofFocal, aspect: cv.width / Math.max(1, cv.height) }
          : undefined
      );
      this.post.setMotion(studioRender.motionBlur);
      // Mode shading viewport ala Blender: wire/solid = material pengganti SEMENTARA (data scene tidak berubah)
      const prevBg = this.scene.background;
      const prevFog = this.scene.fog;
      if (shading === 'wire' || shading === 'solid') {
        this.scene.overrideMaterial = shading === 'wire' ? this.shadeWireMat : this.shadeSolidMat;
        this.scene.background = shading === 'wire' ? this.shadeWireBg : this.shadeSolidBg;
        this.scene.fog = null;
      }
      // Overlay 2D: gambar dulu → bila hide3D, lewati render 3D (segmen 2D murni = ringan)
      let ov: OverlayResult | null = null;
      if (this.filmOverlay) {
        this.overlayComp ??= new OverlayCompositor();
        this.renderer.getDrawingBufferSize(this.overlaySize);
        ov = this.overlayComp.draw(this.filmOverlay.draw, this.overlaySize.x, this.overlaySize.y, this.filmOverlay.t, studioRender.mainCamera);
      }
      if (ov?.hide3D) {
        this.renderer.setRenderTarget(null);
        const pc = this.renderer.getClearColor(this.tmpClear);
        const pa = this.renderer.getClearAlpha();
        this.renderer.setClearColor(ov.clear ?? 0x000000, 1);
        this.renderer.clear(true, true, false);
        this.renderer.setClearColor(pc, pa);
      } else {
        if (!this.scene.overrideMaterial) runPreRenderHooks(this.renderer, this.scene);
        this.post.render(dt);
      }
      this.scene.overrideMaterial = null;
      this.scene.background = prevBg;
      this.scene.fog = prevFog;
      if (ov && this.overlayComp) this.overlayComp.composite(this.renderer);

      if (studioRender.pipCamera) {
        studioRender.hideHelpersForShot?.(true);
        studioRender.pipCamera.updateMatrixWorld();
        const pipPos = studioRender.pipCamera.position;
        studioRender.pipCamera.getWorldDirection(this.tmpCamDir);
        const pxAnchor = pipPos.x + this.tmpCamDir.x * 12;
        const pzAnchor = pipPos.z + this.tmpCamDir.z * 12;
        const pyAnchor = this.terrain.heightAt(pxAnchor, pzAnchor, 0);
        // PiP melihat area yang hampir sama dengan viewport → pakai ulang shadow map render utama (hemat 1 pass bayangan penuh)
        const reuseShadow = Math.hypot(pxAnchor - anchorX, pzAnchor - anchorZ) < 6;
        const prevShadowAuto = this.renderer.shadowMap.autoUpdate;
        if (reuseShadow) {
          this.renderer.shadowMap.autoUpdate = false;
        } else {
          sun.position.set(pxAnchor + 14 * sScale, pyAnchor + 26 * sScale, pzAnchor + 10 * sScale);
          sun.target.position.set(pxAnchor, pyAnchor, pzAnchor);
          sun.target.updateMatrixWorld();
        }

        const pa = studioRender.pipAspect ?? 16 / 9;
        const { w: pw, h: ph } = pipSize(this.frame.w, pa);
        // proyeksi kamera PiP dikunci ke rasio film (tidak gepeng), dikembalikan sesudah render
        const pipPersp = (studioRender.pipCamera as THREE.PerspectiveCamera).isPerspectiveCamera
          ? (studioRender.pipCamera as THREE.PerspectiveCamera)
          : null;
        const oldAspect = pipPersp?.aspect ?? 1;
        if (pipPersp) {
          pipPersp.aspect = pa;
          pipPersp.updateProjectionMatrix();
        }
        const pad = 14;
        const px = Math.max(8, this.frame.w - pw - pad);
        const py = pad;
        const prevAutoClear = this.renderer.autoClear;
        this.renderer.autoClear = false;
        this.renderer.setViewport(px, py, pw, ph);
        this.renderer.setScissor(px, py, pw, ph);
        this.renderer.setScissorTest(true);
        this.renderer.clearDepth();
        this.renderer.render(this.scene, studioRender.pipCamera);
        this.renderer.shadowMap.autoUpdate = prevShadowAuto;
        if (pipPersp) {
          pipPersp.aspect = oldAspect;
          pipPersp.updateProjectionMatrix();
        }
        this.renderer.setScissorTest(false);
        this.renderer.setViewport(0, 0, this.frame.w, this.frame.h);
        this.renderer.autoClear = prevAutoClear;
        studioRender.hideHelpersForShot?.(false);

        const reSnap = snapShadowAnchor(sun, anchorX, anchorY, anchorZ, sx, sy, sz);
        sun.position.set(reSnap.x + sx * sScale, reSnap.y + sy * sScale, reSnap.z + sz * sScale);
        sun.target.position.copy(reSnap);
        sun.target.updateMatrixWorld();
      }
      this.onAfterRender?.(this.renderer.domElement);
      return;
    }

    // Mode Live Sandbox / Playtest: bayangan matahari mengikuti pemain (atau 12m di depan mata Spectator bila Follow mati)
    const sun = this.world.sun;
    const sScalePlay = Math.max(1, Math.abs(sun.shadow.camera.right) / 22);
    this.cam.camera.updateMatrixWorld();
    let playAnchorX = focusX;
    let playAnchorZ = focusZ;
    let playAnchorY = charBaseY;
    if (!this.cam.follow) {
      this.cam.camera.getWorldDirection(this.tmpCamDir);
      playAnchorX = this.cam.camera.position.x + this.tmpCamDir.x * 12;
      playAnchorZ = this.cam.camera.position.z + this.tmpCamDir.z * 12;
      playAnchorY = this.terrain.heightAt(playAnchorX, playAnchorZ, 0);
    }

    // Gizmo diagnostik matematika di kaki player hanya tampil bila dinyalakan eksplisit oleh user di Playtest Toolbar!
    this.gizmos.group.visible = s.showGaitGizmos || s.showWaypoints || s.showFocusPlane;
    if (this.gizmos.group.visible) {
      const activeSteps = this.director.running ? this.director.getSteps() : this.previewSteps;
      this.gizmos.update(this.terrain, this.loco, this.rig, this.cam.camera, this.cam.sTarget, {
        showGaitGizmos: s.showGaitGizmos,
        showWaypoints: s.showWaypoints,
        showFocusPlane: s.showFocusPlane,
        focusDist: focus,
        steps: activeSteps,
        activeStepIndex: this.director.getActiveStepIndex(),
      });
    }

    if (this.lastPostCamera !== this.cam.camera) {
      this.post.setCamera(this.cam.camera);
      this.post.motion.fresh = true;
      this.lastPostCamera = this.cam.camera;
    }
    const pcam = this.cam.camera as THREE.PerspectiveCamera;
    if (this.gameMode && pcam.isPerspectiveCamera) this.screenCull.update(pcam, this.renderer.domElement.height);
    const pShade = this.viewportShading;
    const isPlayFinal = pShade === 'rendered';
    sun.castShadow = isPlayFinal;
    const psx = isPlayFinal ? 22 : 12;
    const psy = isPlayFinal ? 15.5 : 30;
    const psz = isPlayFinal ? 14 : 10;
    const pSnap = snapShadowAnchor(sun, playAnchorX, playAnchorY, playAnchorZ, psx, psy, psz);
    sun.position.set(pSnap.x + psx * sScalePlay, pSnap.y + psy * sScalePlay, pSnap.z + psz * sScalePlay);
    sun.target.position.copy(pSnap);
    sun.target.updateMatrixWorld();
    this.renderer.toneMapping = isPlayFinal ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = Math.pow(2, s.exposure) * (isPlayFinal ? 0.98 : 0.95);
    this.scene.environmentIntensity = isPlayFinal ? 0.70 : pShade === 'material' ? 0.18 : 0;
    this.post.setCinematic(isPlayFinal, daylight);
    this.post.setDof(focus, isPlayFinal ? s.aperture : 0);
    this.post.setMotion(isPlayFinal ? s.motionBlur : 0);
    const prevBgP = this.scene.background;
    const prevFogP = this.scene.fog;
    if (pShade === 'wire' || pShade === 'solid') {
      this.scene.overrideMaterial = pShade === 'wire' ? this.shadeWireMat : this.shadeSolidMat;
      this.scene.background = pShade === 'wire' ? this.shadeWireBg : this.shadeSolidBg;
      this.scene.fog = null;
    }
    this.post.render(dt);
    this.scene.overrideMaterial = null;
    this.scene.background = prevBgP;
    this.scene.fog = prevFogP;
  };

  dispose() {
    cancelAnimationFrame(this.raf);
    this.vehicles?.dispose();
    this.vehicles = null;
    this.disposeFns.forEach((f) => f());
    this.horseView.dispose();
    this.horseDust.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
