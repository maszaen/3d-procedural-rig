/**
 * engine.ts — Menyatukan renderer, scene, karakter, kamera, gizmo 3D, input (WASD + drag badan + klik lantai
 *             + kamera Blender ramah trackpad), tema Studio Gelap / Siang Terang, dan post-processing GPU.
 *
 * Loop: akumulator waktu-tetap. Setiap tick tetap (1/120 s):
 *      director.tick → loco.step (badan) → rig.update (anggota tubuh)
 * Render hanya MEMBACA hasil. Frame-rate render tidak mempengaruhi hasil simulasi sama sekali.
 */
import * as THREE from 'three';
import { Terrain } from './terrain';
import { Locomotion, V_WALK_MAX } from './locomotion';
import { NAV_R } from './nav';
import { NavSystem } from './nav';
import { Rig } from './rig';
import { StickmanView } from './view';
import { Director, Step, PRESET_FILM_SCENES } from './director';
import { buildTerrain, createWorld, describeZone, MAP_INFO, MapId, SceneTheme, World } from './world';
import { CameraRig, fovFromFocal, focalFromFov, Projection } from './cameraRig';
import { PostFX } from './post';
import { SimGizmos } from './gizmos';
import { ActionMachine, type ActionState, type LandingVariant } from './actionMachine';
import type { ActionConfig } from './actionConfig';
import type { DynamicCollider } from './ragdoll';
import { bakeRagdollClip, type BakedRagdollClip } from './ragdollBaker';
import { writeWorldPoseToRig } from './worldPose';
import { evalArenaHazards } from './hazards';
import { ArenaNpcManager, resolveCharacterCollisions, type CharacterActor } from './npcs';

export const FIXED_DT = 1 / 120;

export type AspectKey = 'window' | '2.39:1' | '21:9' | '16:9' | '4:3' | '1:1' | '9:16';
export const ASPECTS: Record<AspectKey, number | null> = {
  window: null,
  '2.39:1': 2.39,
  '21:9': 21 / 9,
  '16:9': 16 / 9,
  '4:3': 4 / 3,
  '1:1': 1,
  '9:16': 9 / 16,
};

export type ClickFloorMode = 'move' | 'waypoint' | 'off';
export type CameraPresetId = 'moba' | 'side' | 'cinema85' | 'orthoTop';

export interface Settings {
  map: MapId;
  theme: SceneTheme;
  speed: number;
  timeScale: number;
  clickFloorMode: ClickFloorMode;
  arenaNpcs: boolean;
  showGaitGizmos: boolean;
  showWaypoints: boolean;
  showFocusPlane: boolean;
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
}

export class Engine {
  openTimeline?:()=>void;
  timeline: {
    beforeFrame(now:number):void;
    drivesActor():boolean;
    afterPose():void;
    beforeCamera():void;
    getDynamicColliders?():DynamicCollider[];
    getCharacterActors?():CharacterActor[];
  } | null = null;
  container: HTMLElement;
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  terrain: Terrain;
  loco: Locomotion;
  rig: Rig;
  actions: ActionMachine;
  view: StickmanView;
  world: World;
  arenaNpcs: ArenaNpcManager | null = null;
  director: Director;
  gizmos: SimGizmos;
  cam = new CameraRig();
  post: PostFX;

  settings: Settings = {
    map: 'arena',
    theme: 'dark',
    speed: 2.0,
    timeScale: 1,
    clickFloorMode: 'move',
    arenaNpcs: true,
    showGaitGizmos: true,
    showWaypoints: true,
    showFocusPlane: false,
    follow: true,
    focal: 35,
    fov: fovFromFocal(35),
    distance: 11.5,
    focusDist: 11.5,
    autoFocus: true,
    aperture: 0,
    roll: 0,
    motionBlur: 0,
    shake: 0,
    exposure: 0.1,
    smoothing: 0.25,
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
  private previewSteps: Step[] = PRESET_FILM_SCENES[0].steps;
  private fpsAvg = 60;
  private acc = 0;
  private last = 0;
  private raf = 0;
  private keys = new Set<string>();
  private manualMove = false;
  private ray = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private dragging = false;
  private hoveringBody = false;
  private grab = new THREE.Vector2();
  private lastPointer = new THREE.Vector2(0, 0);
  private camDrag: 'none' | 'orbit' | 'pan' = 'none';
  private floorDown: { x: number; y: number } | null = null;
  private lastXY = { x: 0, y: 0 };
  private frame = { w: 1, h: 1 };
  private focusPt = new THREE.Vector3();
  private tmp2 = new THREE.Vector2();
  private tmp2b = new THREE.Vector2();
  private hazardCols: DynamicCollider[] = [];
  private actorScratch: CharacterActor[] = [];
  private disposeFns: (() => void)[] = [];

  constructor(container: HTMLElement) {
    this.container = container;
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1;
    r.domElement.style.position = 'absolute';
    r.domElement.style.touchAction = 'none';
    container.appendChild(r.domElement);
    container.style.background = '#000';

    this.terrain = buildTerrain(this.settings.map);
    this.world = createWorld(this.scene, this.terrain, this.settings.map);
    this.loco = new Locomotion(this.terrain);
    this.loco.nav = new NavSystem(this.terrain, MAP_INFO[this.settings.map].nav, NAV_R);
    const sp0 = MAP_INFO[this.settings.map].spawn;
    this.loco.reset(sp0.x, sp0.z, (sp0.headingDeg * Math.PI) / 180);
    this.rig = new Rig(this.loco);
    this.actions = new ActionMachine(this.loco, this.rig);
    this.view = new StickmanView();
    this.scene.add(this.view.group);
    if (this.settings.map === 'arena') {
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
      const info = this.room ? this.terrain.rooms.find((r) => r.id === this.room) : undefined;
      if (info) free = Math.min(free, this.terrain.roomExit(info, o.x, o.y, o.z, d.x, d.y, d.z));
      return free;
    };
    this.cam.yaw = 0;
    this.applyTheme(this.settings.theme);
    this.applyAll();
    this.layout();
    this.bindInput();
    this.view.apply(this.loco, this.rig, 'idle');
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);

    (window as unknown as { stickman: Director; stickmanEngine: Engine }).stickman = this.director;
    (window as unknown as { stickmanEngine: Engine }).stickmanEngine = this;
  }

  setPreviewSteps(steps: Step[]) {
    this.previewSteps = steps;
  }

  /** Ganti peta: bangun ulang terrain (lantai + dinding padat) & visual, lalu taruh karakter di titik spawn. */
  private loadMap(map: MapId) {
    this.director.cancel();
    this.arenaNpcs?.dispose(this.scene);
    this.arenaNpcs = null;
    this.world.dispose(this.scene);
    this.terrain = buildTerrain(map);
    this.loco.terrain = this.terrain;
    this.loco.nav = new NavSystem(this.terrain, MAP_INFO[map].nav, NAV_R);
    this.world = createWorld(this.scene, this.terrain, map);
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
  }

  applyCameraPreset(preset: CameraPresetId) {
    switch (preset) {
      case 'moba':
        this.cam.setAngles(0, 0.92, 11.5);
        this.set({
          projection: 'perspective',
          focal: 35,
          distance: 11.5,
          aperture: 0,
          roll: 0,
          follow: true,
        });
        break;
      case 'side':
        this.cam.setAngles(0, 0.16, 6.2);
        this.set({
          projection: 'perspective',
          focal: 50,
          distance: 6.2,
          aperture: 0,
          roll: 0,
          follow: true,
        });
        break;
      case 'cinema85':
        this.cam.setAngles(0.52, 0.24, 9.2);
        this.set({
          projection: 'perspective',
          focal: 85,
          distance: 9.2,
          autoFocus: true,
          aperture: 34,
          aspect: '2.39:1',
          letterbox: true,
          follow: true,
        });
        break;
      case 'orthoTop':
        this.cam.setAngles(0, 1.15, 13.5);
        this.set({
          projection: 'orthographic',
          focal: 35,
          distance: 13.5,
          aperture: 0,
          roll: 0,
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
    c.far = Math.max(s.far, s.near + 1);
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

    return {
      fps: Math.round(this.fpsAvg),
      speed: L.speed,
      leanDeg: L.leanF * rad2deg,
      gait: L.gaitLabel,
      flight: L.flight,
      hopCm: L.hopY * 100,
      cadence: L.state === 'moving' ? L.gp.f * 2 : 0,
      stride: L.state === 'moving' ? L.gp.lam : 0,
      duty: L.gp.beta,
      pelvisY: L.pelvisY,
      ground: L.groundS.value,
      x: L.x,
      z: L.z,
      headingDeg: L.heading * rad2deg,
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
      zoneName: describeZone(this.settings.map, L.x, L.z, L.groundS.value, this.room),
      reactionSummary: this.rig.reactionSummary(),
      state: L.state,
      actionState: this.actions.state,
      actionLabel: this.actions.label,
      actualFallDist: this.actions.actualFallDistance,
      lastLanding: this.actions.lastLanding,
      scriptRunning: this.director.running,
      activeStepIndex: this.director.getActiveStepIndex(),
    };
  }

  getActionConfig(): ActionConfig {
    return { ...this.actions.config };
  }

  updateActionConfig(patch: Partial<ActionConfig>) {
    Object.assign(this.actions.config, patch);
  }

  triggerJump(power?: number) {
    this.actions.triggerJump(power !== undefined ? { power } : { power: 0.65 });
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

  teleportTo(x: number, z: number, headingDeg: number, y = 0) {
    this.director.cancel();
    this.loco.reset(x, z, (headingDeg * Math.PI) / 180, y);
    this.actions.reset();
    this.world.targetMarker.visible = false;
  }

  resetCharacter() {
    this.director.cancel();
    this.rig.clearAll(0.01);
    const sp = MAP_INFO[this.settings.map].spawn;
    this.loco.reset(sp.x, sp.z, (sp.headingDeg * Math.PI) / 180);
    this.actions.reset();
    this.world.targetMarker.visible = false;
  }

  /* ───────── layout: aspect ratio + letterbox ───────── */
  layout() {
    const cw = this.container.clientWidth || window.innerWidth;
    const ch = this.container.clientHeight || window.innerHeight;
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
    const el = this.renderer.domElement;
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    el.style.left = `${Math.round((cw - w) / 2)}px`;
    el.style.top = `${Math.round((ch - h) / 2)}px`;
    this.post.setSize(w, h, pr);
    this.cam.aspect = w / h;
  }

  /* ───────── input: WASD + Drag Badan + Klik Lantai + Kamera Blender (MMB / RMB / Alt+LMB) ───────── */
  private bindInput() {
    const el = this.renderer.domElement;
    const kd = (e: KeyboardEvent) => {
      const t = e.target as HTMLInputElement;
      const tag = t?.tagName;
      const typing =
        tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && t.type !== 'range' && t.type !== 'checkbox');
      if (typing) return;
      const onForm = tag === 'INPUT';
      const k = e.key.toLowerCase();
      if (e.key === 'Shift') this.keys.add('shift');
      if (this.cam.follow && k === ' ') {
        e.preventDefault();
        if (!e.repeat && !this.timeline?.drivesActor()) {
          this.director.cancel();
          this.actions.triggerJump();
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
    };
    const ku = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.key === 'Shift') this.keys.delete('shift');
      if (k === ' ') {
        this.keys.delete('space');
        this.actions.setJumpHeld(false);
      }
      this.keys.delete(k);
      if (k === 'arrowup') this.keys.delete('w');
      if (k === 'arrowdown') this.keys.delete('s');
      if (k === 'arrowleft') this.keys.delete('a');
      if (k === 'arrowright') this.keys.delete('d');
    };
    const blur = () => this.keys.clear();

    const pd = (e: PointerEvent) => {
      if (this.timeline?.drivesActor()) return;
      this.lastXY = { x: e.clientX, y: e.clientY };
      this.floorDown = null;

      // 1) Kamera Orbit / Pan: MMB (button 1), RMB (button 2), atau Alt + LMB (ramah laptop/trackpad!)
      if (e.button === 1 || e.button === 2 || (e.button === 0 && e.altKey)) {
        e.preventDefault();
        this.camDrag = e.shiftKey ? 'pan' : 'orbit';
        el.setPointerCapture(e.pointerId);
        return;
      }

      // 2) Klik Kiri: cek apakah mengenai badan stickman (drag langsung) atau lantai/rintangan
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
        // Simpan posisi awal klik lantai (dieksekusi saat pointerup bila bukan geseran)
        if (this.settings.clickFloorMode !== 'off') {
          this.floorDown = { x: e.clientX, y: e.clientY };
        }
      }
    };

    const pm = (e: PointerEvent) => {
      const dx = e.clientX - this.lastXY.x;
      const dy = e.clientY - this.lastXY.y;
      this.lastXY = { x: e.clientX, y: e.clientY };
      if (this.camDrag === 'orbit') this.cam.orbit(dx, dy);
      else if (this.camDrag === 'pan') this.cam.pan(dx, dy, this.frame.h);
      else if (this.dragging) {
        this.setNdc(e);
        this.lastPointer.copy(this.ndc);
      }
    };

    const pu = (e: PointerEvent) => {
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
              this.director.cancel();
              this.loco.moveTo(tx, tz, this.settings.speed, false, pt.y);
            }
          }
        }
      }
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    };

    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (this.timeline?.drivesActor()) return;
      this.cam.zoom(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY);
    };

    const prevent = (e: Event) => e.preventDefault();

    const hover = (e: PointerEvent) => {
      if (this.dragging || this.camDrag !== 'none') return;
      this.setNdc(e);
      this.ray.setFromCamera(this.ndc, this.cam.camera);
      const hitBody = this.ray.intersectObjects(this.view.pickables, false).length > 0;
      this.hoveringBody = hitBody;
      if (hitBody) el.style.cursor = 'grab';
      else if (this.settings.clickFloorMode === 'waypoint') el.style.cursor = 'crosshair';
      else el.style.cursor = 'default';
    };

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

  /** WASD relatif kamera + drag mouse pada badan → perintah tingkat badan */
  private applyManual() {
    this.loco.frontRefYaw = this.cam.sYaw;
    const baseSp = this.settings.speed;
    const sp = this.keys.has('shift') ? Math.max(baseSp * 2.4, 5.6) : baseSp;

    // Selama karakter sedang terkapar ragdoll, sedang animasi bangkit (`revive`), atau sedang guling/heavy-drop,
    // kunci pergerakan WASD/drag supaya posisi tidak jalan sendiri dan baru merespons dari titik berdiri setelah selesai!
    const bodyBusy =
      this.actions.state === 'ragdoll' ||
      this.actions.state === 'revive' ||
      (this.actions.state === 'landing' && this.actions.landingVariant !== 'light');
    if (bodyBusy && this.cam.follow) {
      if (this.dragging) {
        this.dragging = false;
        this.world.targetMarker.visible = false;
      }
      this.manualMove = false;
      this.loco.stopCommand();
      return;
    }

    if (this.dragging) {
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
    if (this.keys.has('w')) f += 1;
    if (this.keys.has('s')) f -= 1;
    if (this.keys.has('d')) rgt += 1;
    if (this.keys.has('a')) rgt -= 1;

    // Spectator (Follow mati): WASD menerbangkan KAMERA, bukan karakter. Karakter tetap bisa diklik-pindah.
    if (!this.cam.follow) {
      let u = 0;
      if (this.keys.has('space') || this.keys.has('e')) u += 1;
      if (this.keys.has('q')) u -= 1;
      this.cam.flyInput = { f, r: rgt, u };
      this.cam.flyFast = this.keys.has('shift');
      if (this.manualMove) {
        this.manualMove = false;
        this.loco.stopCommand();
      }
      f = rgt = 0;
    } else {
      this.cam.flyInput = { f: 0, r: 0, u: 0 };
    }

    if (f !== 0 || rgt !== 0) {
      this.director.cancel();
      const fw = this.cam.groundForward(this.tmp2);
      const rt = this.cam.groundRight(this.tmp2b);
      let vx = fw.x * f + rt.x * rgt;
      let vz = fw.y * f + rt.y * rgt;
      const m = Math.hypot(vx, vz);
      vx = (vx / m) * sp;
      vz = (vz / m) * sp;
      this.loco.setVelocity(vx, vz);
      this.world.targetMarker.visible = false;
      this.manualMove = true;
    } else if (this.manualMove) {
      this.manualMove = false;
      this.loco.stopCommand();
    }

    // Tampilkan cincin target saat sedang menuju titik klik-lantai
    if (!this.dragging && !this.director.running && this.loco.cmd.mode === 'target') {
      const c = this.loco.cmd;
      this.world.targetMarker.visible = true;
      this.world.targetMarker.position.set(c.tx, this.terrain.heightAt(c.tx, c.tz) + 0.03, c.tz);
    } else if (!this.dragging && this.loco.cmd.mode !== 'target') {
      this.world.targetMarker.visible = false;
    }
  }

  /* ───────── loop utama (Fixed 120Hz Simulation + Smooth Render) ───────── */
  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const rawDt = (now - this.last) / 1000;
    const dt = Math.min(Math.max(rawDt, 0.0005), 0.1);
    this.last = now;
    this.fpsAvg = this.fpsAvg * 0.92 + (1 / Math.max(rawDt, 0.001)) * 0.08;

    this.timeline?.beforeFrame(now);
    const live = !this.timeline?.drivesActor();
    if (live) this.applyManual();
    this.acc = live ? this.acc + dt * this.settings.timeScale : 0;
    let n = 0;
    while (this.acc >= FIXED_DT && n < 24) {
      this.hazardCols.length = 0;
      if (this.settings.map === 'arena') {
        evalArenaHazards(this.simTime, this.hazardCols);
      }
      this.director.tick(FIXED_DT);
      this.actions.step(FIXED_DT, this.hazardCols);
      if (this.arenaNpcs && this.arenaNpcs.enabled) {
        this.arenaNpcs.step(FIXED_DT, this.hazardCols);
      }

      // Resolusi tabrakan 3D Badan + Kepala antar-karakter (memicu langkah prosedural ke arah berlawanan / ragdoll!)
      this.actorScratch.length = 0;
      this.actorScratch.push({ id: 'player', loco: this.loco, rig: this.rig, actions: this.actions });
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

    this.world.updateDynamic?.(this.simTime);
    this.arenaNpcs?.updateViews(live);

    this.room = this.terrain.roomAt(this.loco.x, this.loco.z, this.loco.groundS.value);
    // di dalam ruangan kamera turun ke belakang bahu (pitch ≤ 0.42 rad ≈ 24°) agar isi ruangan terlihat di bawah plafon
    this.cam.pitchLimit = this.room ? 0.42 : Infinity;
    this.cam.allowLift = !this.room;

    const interaction = this.dragging ? 'drag' : this.hoveringBody ? 'hover' : 'idle';
    this.view.apply(this.loco, this.rig, interaction);
    this.timeline?.afterPose();

    // Bayangan matahari mengikuti karakter
    const sun = this.world.sun;
    sun.position.set(this.loco.x + 14, 26, this.loco.z + 10);
    sun.target.position.set(this.loco.x, 0, this.loco.z);
    sun.target.updateMatrixWorld();

    this.focusPt.set(this.loco.x, this.loco.groundS.value + 0.9, this.loco.z);
    this.timeline?.beforeCamera();
    this.cam.update(dt, this.simTime, this.focusPt);

    const s = this.settings;
    const focus = s.autoFocus ? this.cam.distanceTo(this.focusPt) : s.focusDist;
    if (s.autoFocus) s.focusDist = focus;

    // Update gizmo visualisasi 3D
    const activeSteps = this.director.running ? this.director.getSteps() : this.previewSteps;
    this.gizmos.update(this.terrain, this.loco, this.rig, this.cam.camera, this.cam.sTarget, {
      showGaitGizmos: s.showGaitGizmos,
      showWaypoints: s.showWaypoints,
      showFocusPlane: s.showFocusPlane,
      focusDist: focus,
      steps: activeSteps,
      activeStepIndex: this.director.getActiveStepIndex(),
    });

    this.post.setDof(focus, s.aperture);
    this.post.setMotion(s.motionBlur);
    this.post.render(dt);
  };

  dispose() {
    cancelAnimationFrame(this.raf);
    this.disposeFns.forEach((f) => f());
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
