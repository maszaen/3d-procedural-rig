/**
 * Menerbangkan kamera drone: membaca keyboard, mouse, dan stik, menjalankan drone-nya (sim/drone.ts), dan merekam posenya
 * di tiap frame film.
 *
 * Selama terbang posenya dikirim langsung ke hitungan kamera (`setLiveCamera`), jadi lensa, fokus, dan grafis bekerja
 * seperti biasa. Saat merekam, jam filmnya mengikuti pilot: komputer yang lambat tidak membuat rekamannya meleset.
 */
import type { Engine } from '../sim/engine';
import { Drone, DRONE_PRESETS, IDLE, NO_GUIDE, presetOf, type DroneGuide, type DroneInput, type DronePresetId, type DroneWorld } from '../sim/drone';
import { clamp } from '../sim/mathx';
import { evalRawTransformAt, rotOfDir, setLiveCamera, spotOf, type ActorLocator } from './cameraEval';
import { takeAt, takePose, takeVelocity, windAt, type DroneSetup } from './cameraTake';
import { rigmoId, type RigmoCamera } from './rigmoFormat';
import type { RigmoSession } from './rigmoSession';
import { FPS, type V3 } from './scene';

/** Derajat per piksel mouse pada lensa 35 mm. */
const MOUSE = 0.11, PRESETS = Object.keys(DRONE_PRESETS) as DronePresetId[];
const PAD = { record: 0, land: 1, lock: 2, preset: 3, slow: 4, boost: 5, down: 6, up: 7, faster: 12, slower: 13 } as const;

export class DronePilot {
  private readonly drone = new Drone({ eye: [0, 0, 0], tilt: 0, pan: 0, lean: 0 });
  private last = 0;
  /** Jam film selama merekam (frame pecahan). */
  private clock = 0;
  private path: number[] = [];
  /** Id rekaman berikutnya. Anginnya bergantung padanya, jadi yang terlihat sama dengan hasilnya. */
  private id = '';
  /** Pose saat lepas landas atau mulai merekam. */
  private start: { eye: V3; rot: V3 } = { eye: [0, 0, 0], rot: [0, 0, 0] };
  /** Titik di tengah pandangan, dipakai selama belum ada benda yang dipilih. */
  private spot: V3 | null = null;
  private locked = false;
  private pressed: boolean[] = [];
  private told = 0;

  constructor(
    private readonly engine: Engine,
    private readonly session: RigmoSession,
    private readonly stage: { locate: ActorLocator; pointAhead: () => V3; pickAhead: () => DroneSetup['subject']; busy: () => boolean }
  ) {
    document.addEventListener('pointerlockchange', this.onLock);
    for (const type of ['gamepadconnected', 'gamepaddisconnected']) window.addEventListener(type, this.onPad);
  }

  dispose() {
    document.removeEventListener('pointerlockchange', this.onLock);
    for (const type of ['gamepadconnected', 'gamepaddisconnected']) window.removeEventListener(type, this.onPad);
    setLiveCamera(null);
  }

  get flight() {
    return this.session.drone.flight;
  }
  /** Laju filmnya bukan laju biasa, jadi suaranya didiamkan. */
  get offSpeed() {
    return this.flight?.phase === 'recording' && this.session.drone.habits.rate !== 1;
  }

  /* ───────── lepas landas, merekam, mendarat ───────── */

  /** Terbang, atau mendarat. Yang sedang direkam disimpan dulu. */
  toggle(cameraId = this.session.selectedCamera.id) {
    if (this.flight?.phase === 'recording') this.finish();
    else if (this.flight) this.land();
    else this.takeOff(cameraId);
  }
  /** Esc: mendarat. Sedang merekam, hanya mouse-nya yang lepas. */
  escape() {
    if (this.flight && this.flight.phase !== 'recording') this.land();
  }

  takeOff(cameraId = this.session.selectedCamera.id): boolean {
    const { session: s } = this, cam = s.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked || s.studioMode !== 'animate' || s.sceneRec || this.stage.busy()) return false;
    s.pause();
    if (s.spectatorPositioning) s.setSpectatorPositioning(false);
    if (!cam.drone) s.drone.makeDrone(cam.id);
    s.setViewMode('viewfinder', false);
    s.setPickMode(null);
    this.id = rigmoId('fly');
    this.spot = null;
    this.last = 0;
    this.park(this.poseOf(cam));
    s.drone.flight = { cameraId: cam.id, phase: 'hover', f0: s.frame, last: s.project.duration, countdownEndsAt: 0, joins: null };
    s.selectedCameraId = cam.id;
    this.grabMouse();
    this.show(cam, 0);
    s.notify();
    return true;
  }

  /** Mulai merekam (lepas landas dulu kalau perlu). Sedang merekam = selesai. */
  record(cameraId = this.flight?.cameraId ?? this.session.selectedCamera.id): boolean {
    const { session: s } = this;
    if (this.flight && this.flight.phase !== 'hover') return this.finish();
    if (!this.flight && !this.takeOff(cameraId)) return false;
    const { flight } = this, cam = s.cameras.find((c) => c.id === flight?.cameraId), o = s.sceneRecOpts;
    if (!flight || !cam) return false;
    s.pause();
    if (o.startFrom === 'shotStart') s.seek(s.activeShotSpan()?.start ?? 0);
    const f0 = s.frame, end = o.autoStop === 'shotEnd' ? s.activeShotSpan()?.last ?? s.project.duration : o.autoStop === 'workEnd' ? s.project.workArea[1] : s.project.duration;
    const last = Math.min(end > f0 + 2 ? end : s.project.duration, s.project.duration);
    if (last - f0 < 3) {
      s.setSceneRecResult(false, 'No frames left to record here. Move the playhead back, or make the scene longer.');
      return false;
    }
    // Belum bergerak dari klip di bawah playhead: terbangnya dilanjutkan dari sana, lengkap dengan lajunya.
    const over = takeAt(cam, f0), at = over ? takePose(over, f0, 0) : null, { pose } = this.drone;
    const joins = !!over && !!at && Math.hypot(at.eye[0] - pose.eye[0], at.eye[1] - pose.eye[1], at.eye[2] - pose.eye[2]) < 0.05 && Math.abs(at.rot[0] - pose.tilt) + Math.abs(at.rot[1] - pose.pan) < 0.5;
    if (over && joins) this.park(at!, takeVelocity(over, f0));
    this.start = { eye: [...pose.eye], rot: [pose.tilt, pose.pan, 0] };
    Object.assign(flight, { phase: 'countdown', f0, last, countdownEndsAt: performance.now() + o.countdownSec * 1000, joins: joins && f0 > over!.f0 ? over!.id : null });
    this.over = over?.id ?? null;
    this.grabMouse();
    s.notify();
    return true;
  }
  private over: string | null = null;

  /** Rekaman selesai dan menjadi klip. */
  finish(): boolean {
    const { session: s, flight } = this;
    if (!flight || flight.phase !== 'recording') return this.cancel(), false;
    const { cameraId, f0, joins } = flight, { path, id, over } = this, cam = s.cameras.find((c) => c.id === cameraId);
    this.end();
    const take = cam ? s.drone.place(cameraId, f0, path, id, over, !!joins) : null;
    s.seek(f0);
    s.selectedCameraId = cameraId;
    if (!cam || !take) {
      s.setSceneRecResult(false, 'The flight was too short. Nothing changed.');
      return false;
    }
    const last = f0 + path.length / 6 - 1, shot = s.activeCameraAtPlayhead;
    s.setSceneRecResult(true, `${take.name} recorded on ${cam.name}: f${f0} to f${last} (${((last - f0 + 1) / FPS).toFixed(1)} s). ${
      shot.id === cam.id ? 'Space to watch it, F9 to fly it again.' : `This shot still shows ${shot.name}. Press Ctrl+B to switch it to ${cam.name} from here.`}`);
    return true;
  }

  /** Buang rekaman yang sedang berjalan. Drone kembali ke titik mulainya, siap dicoba lagi. */
  cancel() {
    const { session: s, flight } = this;
    if (!flight) return;
    if (flight.phase === 'hover') return this.land();
    const { f0 } = flight;
    this.clockOff();
    flight.phase = 'hover';
    this.park(this.start);
    s.seek(f0);
    s.setSceneRecResult(false, 'Flight cancelled. Nothing changed.');
  }

  /** Berhenti terbang. Tempat yang ditinggalkan disimpan sebagai posisi kameranya, kecuali di dalam klip. */
  land(keep = true) {
    const { session: s, flight } = this;
    if (!flight) return;
    const cam = s.cameras.find((c) => c.id === flight.cameraId), { eye, tilt, pan } = this.drone.pose, from = this.start;
    const moved = flight.phase === 'hover' && Math.hypot(eye[0] - from.eye[0], eye[1] - from.eye[1], eye[2] - from.eye[2]) + Math.abs(tilt - from.rot[0]) + Math.abs(pan - from.rot[1]) > 0.02;
    this.end();
    if (keep && moved && cam && !cam.locked) {
      const at: V3 = [+eye[0].toFixed(3), +eye[1].toFixed(3), +eye[2].toFixed(3)], rot: V3 = [+tilt.toFixed(2), +(((((pan + 180) % 360) + 360) % 360) - 180).toFixed(2), 0];
      if (!cam.takes?.length && !cam.positionKeys.length && !cam.aimKeys.length) {
        s.pushUndoSnapshot();
        Object.assign(cam, { eye: at, aimMode: 'rotation', rot });
        s.commit();
      } else if (!takeAt(cam, s.frame)) s.updateCameraTransform(cam.id, { eye: at, rot }, { recordUndo: true });
    }
    s.notify();
  }

  private end() {
    this.clockOff();
    this.session.drone.flight = null;
    setLiveCamera(null);
    this.locked = false;
    if (document.pointerLockElement === this.engine.renderer.domElement) document.exitPointerLock();
  }
  private clockOff() {
    this.session.recClock = null;
    this.session.playing = false;
  }

  /* ───────── tiap gambar ───────── */

  /** Dipanggil sebelum jam film maju. */
  step(now: number) {
    const dt = this.last ? clamp((now - this.last) / 1000, 0, 0.1) : 0, { session: s, flight } = this;
    this.last = now;
    if (!flight) return;
    const cam = s.cameras.find((c) => c.id === flight.cameraId);
    if (!cam || s.studioMode !== 'animate' || s.viewMode !== 'viewfinder' || this.stage.busy()) return void (flight.phase === 'recording' ? this.finish() : this.land(false));
    const setup = s.drone.setup(cam), pad = this.pad(cam);
    if (this.flight !== flight) return;
    const input = this.input(cam, pad);
    if (flight.phase === 'recording') this.roll(dt * s.drone.habits.rate, input, setup);
    else {
      // Yang melanjutkan klip menunggu di tempat, supaya sambungannya pas.
      if (!flight.joins) this.fly(dt, input, setup, s.exactFrame);
      if (flight.phase === 'countdown' && now >= flight.countdownEndsAt) {
        flight.phase = 'recording';
        this.clock = flight.f0;
        this.path = [];
        this.id = rigmoId('fly');
        this.sample();
        s.recClock = () => this.clock;
        s.playing = true;
      }
    }
    if (this.flight !== flight) return;
    this.show(cam, now);
    this.measure(setup);
    if (now - this.told > 80) {
      this.told = now;
      s.notify();
    }
  }

  private fly(dt: number, input: DroneInput, setup: DroneSetup, frame: number) {
    this.drone.step(dt, input, setup.tune, this.guide(setup, frame), setup.avoid ? this.world : null);
  }

  /** Maju sejauh `dt` detik film, dan catat pose tepat di setiap frame yang dilewati. Frame berikutnya dihitung dari yang
   *  sudah tercatat, jadi tidak ada yang terlewat walau waktunya jatuh tepat di batas frame. */
  private roll(dt: number, input: DroneInput, setup: DroneSetup) {
    const { flight } = this;
    for (let left = dt; flight; ) {
      const next = flight.f0 + this.path.length / 6, need = Math.max(0, (next - this.clock) / FPS);
      if (left < need - 1e-9) {
        this.fly(left, input, setup, this.clock);
        this.clock += left * FPS;
        return;
      }
      this.fly(need, input, setup, this.clock);
      left -= need;
      this.clock = next;
      this.sample();
      if (next >= flight.last) return void this.finish();
    }
  }
  private sample() {
    const { eye, tilt, pan, lean } = this.drone.view;
    this.path.push(...eye, tilt, pan, lean);
  }

  private show(cam: RigmoCamera, now: number) {
    const { tune } = this.session.drone.setup(cam), { eye, tilt, pan, lean } = this.drone.view;
    const air = tune.wind > 0 ? windAt(this.id, this.flight?.phase === 'recording' ? this.clock / FPS : now / 1000, tune.wind) : { move: [0, 0, 0], turn: [0, 0, 0] };
    setLiveCamera({ id: cam.id, eye: [eye[0] + air.move[0], eye[1] + air.move[1], eye[2] + air.move[2]], rot: [clamp(tilt + air.turn[0], -89.5, 89.5), pan + air.turn[1], (lean * tune.bank) / 100 + air.turn[2]] });
  }

  private measure(setup: DroneSetup) {
    const { eye } = this.drone.pose, { subject } = this.guide(setup, this.session.exactFrame);
    const out = this.session.drone.readout;
    out.speed = this.drone.speed;
    out.height = eye[1] - this.world.floor(...eye);
    out.away = subject ? Math.hypot(subject.at[0] - eye[0], subject.at[1] - eye[1], subject.at[2] - eye[2]) : null;
  }

  private readonly world: DroneWorld = {
    floor: (x, y, z) => this.engine.terrain.heightAt(x, z, y),
    clear: (at, d, max) => this.engine.terrain.raycastSolids(at[0], at[1], at[2], d[0], d[1], d[2], max),
  };

  private guide(setup: DroneSetup, frame: number): DroneGuide {
    if (setup.assist === 'free') {
      this.spot = null;
      return NO_GUIDE;
    }
    const { subject: who, assist, orbitSpeed, turnWith } = setup, at = who ? spotOf(who.actorId, who.bone, frame, this.stage.locate) : null;
    // Belum ada benda yang dipilih (atau bendanya hilang): titik di tengah pandangan saat bantuannya dinyalakan.
    const subject = who && at ? { id: `${who.actorId}|${who.bone}`, ...at } : { id: 'titik', at: (this.spot ??= this.stage.pointAhead()), heading: 0 };
    return { assist, subject, orbitSpeed, turnWith };
  }

  private poseOf(cam: RigmoCamera): { eye: V3; rot: V3 } {
    const { exactFrame } = this.session, take = takeAt(cam, exactFrame);
    if (take && !take.aimByKeys) return takePose(take, exactFrame, 0);
    const free = evalRawTransformAt(cam, exactFrame, this.stage.locate), [tilt, pan] = free.aimMode === 'rotation' ? free.rot : rotOfDir(free.eye, free.target);
    return { eye: free.eye, rot: [tilt, pan, 0] };
  }
  private park(p: { eye: V3; rot: V3 }, velocity?: V3) {
    this.drone.place({ eye: [...p.eye], tilt: p.rot[0], pan: p.rot[1], lean: 0 }, velocity);
    this.start = { eye: [...p.eye], rot: [...p.rot] };
  }

  /* ───────── keyboard, mouse, stik ───────── */

  private input(cam: RigmoCamera, pad: DroneInput): DroneInput {
    const k = this.engine.held, on = (name: string) => (k.has(name) ? 1 : 0), sum = (a: number, b: number) => clamp(a + b, -1, 1);
    return {
      forward: sum(on('w') - on('s'), pad.forward), right: sum(on('d') - on('a'), pad.right), up: sum(on('e') - on('q'), pad.up),
      turn: pad.turn, tilt: pad.tilt, boost: pad.boost || k.has('shift'), zoom: this.zoom(cam),
    };
  }
  /** Lensa panjang membuat belokan kecil terasa besar. */
  private zoom(cam: RigmoCamera) {
    return clamp(35 / this.session.evalCameraAtCurrentFrame(cam.id).focal, 0.06, 1.4);
  }

  /** Mouse di atas viewport. Tanpa kunci mouse, dipakai selama tombolnya ditekan. */
  mouse(e: PointerEvent, dx: number, dy: number) {
    const free = document.pointerLockElement === this.engine.renderer.domElement, { flight } = this, cam = this.flown;
    if (!cam || !flight || (!free && !e.buttons) || (flight.phase === 'countdown' && flight.joins)) return;
    const { mouse, invert } = this.session.drone.habits, x = free ? e.movementX : dx, y = free ? e.movementY : dy, k = MOUSE * mouse * this.zoom(cam);
    // Sebagian browser sesekali mengirim satu loncatan besar saat mouse dikunci.
    if (Math.abs(x) < 400 && Math.abs(y) < 400) this.drone.look(x * k, (invert ? y : -y) * k);
  }
  private get flown(): RigmoCamera | undefined {
    return this.session.cameras.find((c) => c.id === this.flight?.cameraId);
  }
  /** Kunci bidikan pada benda di tengah gambar, atau lepaskan. */
  lockAim() {
    const cam = this.flown;
    if (!cam) return;
    const free = this.session.drone.setup(cam).assist === 'free';
    this.session.drone.set(cam.id, free ? { assist: 'aim', subject: this.stage.pickAhead() } : { assist: 'free' });
  }
  /** Rasa terbang berikutnya: Cine, Normal, Sport. */
  nextFeel() {
    const cam = this.flown;
    if (!cam) return;
    const now = presetOf(this.session.drone.setup(cam).tune);
    this.session.drone.set(cam.id, { tune: { ...DRONE_PRESETS[now ? PRESETS[(PRESETS.indexOf(now) + 1) % PRESETS.length] : 'cine'].tune } });
  }

  /** Scroll mengatur kecepatan paling tinggi. */
  wheel(delta: number) {
    const cam = this.flown;
    if (cam) this.faster(cam, Math.exp(-clamp(delta, -240, 240) * 0.0012));
  }
  private faster(cam: RigmoCamera, times: number) {
    this.session.drone.tune(cam.id, { topSpeed: +(this.session.drone.setup(cam).tune.topSpeed * times).toFixed(2) });
  }

  grabMouse() {
    const el = this.engine.renderer.domElement;
    if (document.pointerLockElement === el) return;
    try {
      // Browser menolak sebentar sesudah Esc. Terbangnya tetap jalan, tinggal klik viewport.
      void (el.requestPointerLock?.() as unknown as Promise<void> | undefined)?.catch?.(() => undefined);
    } catch {
      // tidak didukung: seret saja
    }
  }
  private readonly onLock = () => {
    const on = document.pointerLockElement === this.engine.renderer.domElement, lost = this.locked && !on;
    this.locked = on;
    // Esc melepas mouse. Yang sedang direkam tetap jalan, selain itu berarti selesai terbang.
    if (lost) this.escape();
    if (this.flight) this.session.notify();
  };
  private readonly onPad = () => this.session.notify();
  get mouseLocked() {
    return this.locked;
  }

  /** Stik yang tersambung. Browser baru mengenalinya setelah salah satu tombolnya ditekan. */
  get gamepad(): Gamepad | null {
    return navigator.getGamepads?.().find((g) => g?.connected && g.axes.length >= 4) ?? null;
  }
  private pad(cam: RigmoCamera): DroneInput {
    const g = this.gamepad, { stick, invert } = this.session.drone.habits;
    if (!g) return IDLE;
    const down = (b: number) => !!g.buttons[b]?.pressed, value = (b: number) => g.buttons[b]?.value ?? 0, was = this.pressed;
    this.pressed = g.buttons.map((b) => b.pressed);
    const hit = (b: number) => down(b) && !was[b];
    if (hit(PAD.record)) this.record();
    else if (hit(PAD.land)) this.cancel();
    else if (hit(PAD.lock)) this.lockAim();
    else if (hit(PAD.preset)) this.nextFeel();
    if (down(PAD.faster) !== down(PAD.slower)) this.faster(cam, down(PAD.faster) ? 1.02 : 1 / 1.02);
    // Tengah stik tidak pernah tepat nol, dan dorongan kecil dibuat halus.
    const soft = (v: number) => Math.sign(v) * (Math.max(0, Math.abs(v) - 0.12) / 0.88) ** 1.7, [lx, ly, rx, ry] = g.axes.map(soft), lift = value(PAD.up) - value(PAD.down), calm = down(PAD.slow) ? 0.35 : 1;
    const at = stick === 'game' ? { forward: -ly, right: lx, up: lift, turn: rx, tilt: -ry } : { forward: -ry, right: rx, up: -ly, turn: lx, tilt: lift };
    return { forward: at.forward * calm, right: at.right * calm, up: at.up * calm, turn: at.turn * calm, tilt: at.tilt * calm * (invert ? -1 : 1), boost: down(PAD.boost), zoom: 1 };
  }
}
