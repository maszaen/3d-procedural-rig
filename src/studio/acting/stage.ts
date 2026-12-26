/**
 * Panggung film akting: pemain, warga, benda, ucapan, bunyi, dan percikan satu scene, lalu menggambarnya tiap frame.
 * Film cukup menulis cerita, pose, kamera, dan penempatannya. Panduannya di docs/akting-kartun.md.
 *
 *   export const stage = new Stage({ id: 'scene_id', pace: 1.4, lines: LINES });
 *   const rani = stage.person('rani', { look: 'clara', x: 0, z: 0, yaw: 0 });
 *   stage.show.shot('halo', 60, { cam: [...] }, (f) => { rani.look(f(4), 'senang.2'); stage.say(f(6), 'r_halo'); });
 *   stage.open();
 */
import * as T from 'three';
import { Bursts } from '../../assets/burst';
import { henModel, type HenModel } from '../../assets/hen';
import { Dialog, type Line } from '../../sim/acting/dialog';
import { Hen } from '../../sim/acting/hen';
import { HorseActor } from '../../sim/acting/horse';
import { Human, type HumanOpts, type V3 } from '../../sim/acting/human';
import { Lever, Platform } from '../../sim/acting/platform';
import { Show, registerStage } from '../../sim/acting/show';
import { Things } from '../../sim/acting/things';
import type { Solid } from '../../sim/acting/anatomy';
import type { HorseCoatId } from '../../sim/horseCustomization';
import { StickmanView } from '../../sim/view';
import type { Look } from '../cast';
import { registerFilmSet, type FilmSet, type FilmSetActors, type FilmSetWorld } from '../filmSets';
import { Wardrobe } from '../models';

export interface StageOpts<Id extends string> {
  /** Id scene, sama dengan yang tersimpan di project. */
  id: string;
  /** Titik nol panggung di dunia. Semua letak di naskah relatif ke sini: +z ke penonton. */
  origin?: V3;
  /** Frame film per frame akting. Lebih besar = film lebih tenang. */
  pace?: number;
  /** Naskah ucapan, dibuat scripts/suara/ucapan.py. */
  lines?: Record<Id, Line>;
  /** Benih percikan. */
  seed?: number;
  /** Badan karet kartun lama untuk semua pemain: lengan bisa memanjang, sendi bebas, tangan bola. Tanpa ini badannya sungguhan. */
  elastic?: boolean;
  /** Pemain yang diparkir di x ini atau lebih jauh sedang tidak bermain. Isi untuk panggung yang luas. Tanpa ini: lebih dari 30 m. */
  far?: number;
}
/** Bunyi yang dicatat untuk campuran suara. */
export interface Cue { t: number; name: string; gain: number; at?: V3 }
/** Pemeran di Studio: tubuhnya digambar panggung utama, geraknya dari sini. `look` = id di src/studio/cast.ts. */
export interface PersonOpts extends HumanOpts { look: string; surface?: Human['surface'] }
/** Yang sedang tampil pada satu frame: pemeran Studio, kuda, dan ayam-ayam panggung ini. */
export interface OnStage extends FilmSetActors { hens: ReadonlyMap<string, HenModel> }
/**
 * Yang digambar panggung selain pemain: benda khusus film, pasar, balon, benjol. Dipanggil sekali untuk membuatnya di `set`.
 * Kembaliannya menggerakkannya tiap frame sesudah para pemain; `hide` membereskan yang menempel di luar `set`.
 */
export type Gadget = (set: T.Group, world: FilmSetWorld) => ((t: number, on: OnStage) => void) | { update(t: number, on: OnStage): void; hide?(): void } | void;

const FPS = 24;
/** Pemain yang sedang tidak bermain diparkir di x lebih dari ini, dan tidak digambar. */
const AWAY = 30;
/** Warga latar yang menyingkir ke x ini tidak digambar. */
const PARKED = 59.5;

export class Stage<Id extends string = string> {
  readonly id: string;
  readonly origin: V3;
  readonly elastic: boolean;
  readonly far?: number;
  /** Benda padat di panggung: pagar, tiang, jeruji. Lengan lewat di luarnya, dan `filmRules` memeriksa seluruh badan terhadapnya. */
  readonly solids: Solid[] = [];
  readonly show: Show;
  readonly bursts: Bursts;
  readonly things = new Things();
  readonly dialog: Dialog<Id>;
  readonly cues: Cue[] = [];
  /** Pemeran di Studio, menurut id aktornya, dan wujudnya. */
  readonly people: Record<string, Human> = {};
  readonly looks: Record<string, string> = {};
  readonly hens: Hen[] = [];
  readonly horses: Array<{ actor: HorseActor; coat: HorseCoatId; x: number; z: number; yaw: number }> = [];
  /** Warga yang hanya ada di panggung ini, digambar sendiri. */
  readonly extras: Array<{ h: Human; look: Look }> = [];
  private treads: Array<{ h: Human; name: string; from: number; to: number; gain: number | ((t: number) => number) }> = [];
  private strays = new Set<Hen>();
  private gadgets: Gadget[] = [];
  private still: T.Matrix4;

  constructor(o: StageOpts<Id>) {
    this.id = o.id;
    this.origin = o.origin ?? [0, 0, 0];
    this.elastic = o.elastic ?? false;
    this.far = o.far;
    this.show = new Show(o.pace);
    this.bursts = new Bursts(o.seed);
    this.dialog = new Dialog<Id>(o.lines ?? ({} as Record<Id, Line>), this.show, (who) => this.people[who]);
    this.still = new T.Matrix4().makeTranslation(...this.origin);
  }

  /* ───────── Pemain ───────── */

  /** Ia sedang diparkir di luar panggung dan tidak digambar. */
  parked(h: Human, t: number) { const x = h.body.ch.x.goal(t); return this.far === undefined ? x > AWAY : x >= this.far; }
  /** Tanah di sekitar panggung, `space` untuk pemain yang tidak naik apa-apa. */
  ground = () => this.still;
  /** Tempat berdiri yang bergoyang di titik nol panggung: gerobak, perahu. `at`-nya menjadi `space` pemain di atasnya. */
  platform() { return new Platform(this.origin); }
  /** Papan pengungkit bertumpu di `pivot`, ujung bebasnya di z = `tip`. Orang di atasnya memakai `space: lever.on(z)`. */
  lever(pivot: { y: number; z: number }, tip: number, sag = 0) { return new Lever(this.origin, pivot, tip, sag); }
  person(id: string, { look, surface, ...o }: PersonOpts) {
    const h = (this.people[id] = new Human(id, { space: this.ground, elastic: this.elastic, ...o }));
    if (surface) h.surface = surface;
    h.solids = this.solids;
    this.looks[id] = look;
    return h;
  }
  hen(id: string, { space, ...home }: Hen['home'] & { space?: (t: number) => T.Matrix4 }) {
    const h = new Hen(id, home, space ?? this.ground);
    this.hens.push(h);
    return h;
  }
  /** Ayam milik warga: berkeliaran sepanjang film bersama mereka. */
  stray(id: string, home: Hen['home']) {
    const h = this.hen(id, home);
    this.strays.add(h);
    return h;
  }
  /** Kuda yang berdiri di scene dengan id ini. */
  horse(id: string, o: { coat: HorseCoatId; x: number; z: number; yaw: number }) {
    const actor = new HorseActor(id);
    this.horses.push({ actor, ...o });
    return actor;
  }

  /* ───────── Bunyi dan ucapan ───────── */

  /** Bunyi di frame `t`. Namanya bebas, artinya diberikan di campuran suaranya. */
  cue = (t: number, name: string, gain = 1, at?: T.Vector3 | V3) => void this.cues.push({ t, name, gain, at: at instanceof T.Vector3 ? (at.toArray() as V3) : at });
  /** Bunyi langkah tokoh ini, tepat saat sepatunya menapak antara `from` dan `to`. `gain` boleh mengikuti jaraknya. */
  footsteps(h: Human, name: string, from: number, to: number, gain: number | ((t: number) => number) = 1) { this.treads.push({ h, name, from, to, gain }); }
  /** Saat bunyi-bunyi ini terdengar, yang berjarak kurang dari `gap` frame dihitung sekali. */
  heard(names: string[], gap = 0) {
    return this.cues.filter((c) => names.includes(c.name)).map((c) => c.t).sort((a, b) => a - b).filter((t, i, l) => !i || t - l[i - 1] > gap);
  }
  get say() { return this.dialog.say; }

  /* ───────── Letak ───────── */

  /** Titik dunia → ruang set, untuk sasaran kamera dan tatapan. */
  inSet = (p: T.Vector3) => new T.Vector3(p.x - this.origin[0], p.y - this.origin[1], p.z - this.origin[2]);
  /** Titik ruang set → dunia. */
  world = (p: T.Vector3 | V3) => (Array.isArray(p) ? new T.Vector3(...p) : p.clone()).applyMatrix4(this.still);
  /** Letak kamera film di dunia. */
  lens = (t: number) => new T.Vector3(...this.show.camera(t).eye).add(new T.Vector3(...this.origin));

  /* ───────── Menggambar ───────── */

  add(g: Gadget) { this.gadgets.push(g); }
  /** Dipanggil sekali sesudah semua adegan ditulis: menyiapkan langkah kaki semua pemain, lalu mendaftarkan panggungnya ke Studio. */
  open() {
    const { show } = this, late = show.length + 30;
    for (const { h } of this.extras) h.prepare(-24, late);
    for (const h of this.strays) h.prepare(-24, late);
    for (const h of [...Object.values(this.people), ...this.hens.filter((q) => !this.strays.has(q))]) h.prepare(-24, show.length + 2);
    for (const { h, name, from, to, gain } of this.treads) for (const { t } of h.footfalls(from, to)) this.cue(t, name, typeof gain === 'number' ? gain : gain(t));
    registerFilmSet(this.id, { build: (world) => this.build(world) });
    registerStage(this.id, { show, extras: this.extras, origin: this.origin, cast: this.looks, horses: this.horses.map(({ actor, ...h }) => ({ id: actor.id, ...h })), people: this.people, cues: this.cues, voices: this.dialog.voices, solids: this.solids });
  }
  private build(world: FilmSetWorld): FilmSet {
    const { show } = this, set = new T.Group();
    set.name = this.id;
    world.scene.add(set);
    const hens = new Map(this.hens.map((h) => [h.id, henModel()]));
    for (const m of hens.values()) set.add(m.root);
    set.add(this.bursts.group);
    const folk = this.extras.map(({ h, look }) => {
      const view = new StickmanView(), wardrobe = new Wardrobe(look, view);
      view.selectRing.visible = false;
      set.add(view.group);
      // Garis tinta tidak perlu ikut menjatuhkan bayangan: bentuk di dalamnya sudah.
      view.group.traverse((o) => { if (o instanceof T.Mesh && o.material instanceof T.MeshBasicMaterial) o.castShadow = false; });
      return { h, view, wardrobe };
    });
    let shown: FilmSetActors | null = null;
    const gadgets = this.gadgets.map((g) => g(set, world)).map((g) => (typeof g === 'function' ? { update: g } : g)), things = this.things.build(set);
    return {
      update: (sec: number, cast: FilmSetActors) => {
        shown = cast;
        const t = Math.min(show.script(sec * FPS), show.length - 0.001), on: OnStage = { ...cast, hens };
        for (const [id, h] of Object.entries(this.people)) {
          const a = cast.actors.get(id);
          if (!a) continue;
          a.view.group.visible = !this.parked(h, t);
          if (a.view.group.visible) h.draw(t, a.view, a.wardrobe);
        }
        for (const h of this.hens) { const m = hens.get(h.id)!; h.draw(t, m); m.root.visible = h.body.ch.x.goal(t) < AWAY; }
        for (const { h, view, wardrobe } of folk) { view.group.visible = h.body.ch.x.goal(t) < PARKED; if (view.group.visible) h.draw(t, view, wardrobe); }
        for (const { actor } of this.horses) { const m = cast.horses?.get(actor.id)?.model; if (m) actor.draw(t, m); }
        for (const g of gadgets) g?.update(t, on);
        things.update(t, (who) => cast.actors.get(who)?.view.headGroup);
        this.bursts.update(t);
      },
      hide: () => {
        world.scene.remove(set);
        things.release();
        for (const id of Object.keys(this.people)) { const a = shown?.actors.get(id); if (a) Human.release(a.view); }
        for (const g of gadgets) if (g && 'hide' in g) g.hide?.();
      },
    };
  }
}
/** Panggung film mana pun. Naskah ucapannya milik tiap film, jadi alat bersama tidak menyentuhnya. */
export type AnyStage = Omit<Stage, 'dialog' | 'say'>;
