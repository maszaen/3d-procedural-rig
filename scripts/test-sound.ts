/** Suara: katalog cocok dengan berkasnya, dan pemutar film memilih bunyi yang benar.
 *  npm test sound */
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { HOOVES, MOODS, RECORDINGS, SOUNDS, layersOf, recordingUrl, type Sound } from '../src/sound/library';
import { FilmSound, type SoundFrame } from '../src/sound/film';
import type { RigmoProject } from '../src/studio/rigmoFormat';

/* Setiap rekaman terdaftar, setiap yang terdaftar ada. */
const files = ['sfx', 'music'].flatMap((d) => readdirSync(`public/audio/${d}`).map((f) => `${d}/${f}`)).sort();
assert.deepEqual(Object.values(RECORDINGS).map((r) => r.file).sort(), files, 'daftarkan rekaman baru di src/sound/library.ts');
for (const r of Object.values(RECORDINGS)) assert.ok(statSync(`public/audio/${r.file}`).size > 5000 && r.sec > 0 && r.about.length > 8, r.name);
assert.equal(new Set(Object.values(SOUNDS).map((s) => s.name)).size, Object.keys(SOUNDS).length, 'nama efek unik');
// Derap: tidak ada jeda bunyi saat kuda bertambah cepat.
for (let v = 0.5; v < 12; v += 0.1) assert.ok(HOOVES.reduce((s, h) => s + h.at(v), 0) > 0.55, `derap hilang pada ${v.toFixed(1)} m/dtk`);
assert.equal(HOOVES.reduce((s, h) => s + h.at(0), 0), 0);

/* Tiruan Web Audio yang hanya mencatat apa yang dibunyikan. */
type Played = { url?: string; osc?: boolean; at: number; loop: boolean };
let played: Played[] = [];
let stopped = 0;
const param = () => ({ value: 0, setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
const node = (extra = {}) => {
  const n: Record<string, unknown> = { connect: (to: unknown) => to, disconnect() {}, gain: param(), pan: param(), frequency: param(), Q: param(), detune: param(), threshold: param(), ratio: param(), ...extra };
  return n;
};
class Ctx {
  sampleRate = 100;
  destination = node();
  state = 'running';
  currentTime = 0;
  createGain = () => node();
  createStereoPanner = () => node();
  createBiquadFilter = () => node();
  createDynamicsCompressor = () => node();
  createBuffer = (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n) });
  createOscillator = () => node({ start: (at: number) => played.push({ osc: true, at, loop: false }), stop() {} });
  createBufferSource() {
    const n = node({ buffer: null as unknown, loop: false, playbackRate: param(), stop: () => void stopped++ });
    n.start = (at: number) => played.push({ url: (n.buffer as { url?: string }).url, at, loop: n.loop as boolean });
    return n;
  }
  decodeAudioData = async (raw: { url: string }) => ({ url: raw.url, duration: 30 });
}
Object.assign(globalThis, { OfflineAudioContext: Ctx, fetch: async (url: string) => ({ ok: !url.includes('hilang'), arrayBuffer: async () => ({ url }) }) });

const cue = (sound: Sound, sec: number) => ({ id: sound, kind: 'sound', frame: sec * 24, sound, gain: 1 });
const scene = (p: object) => ({ id: 'uji', fps: 24, duration: 240, aiStage: { actors: [], horses: [], keys: [], ...p } }) as unknown as RigmoProject;
async function run(p: RigmoProject, frame: (t: number) => Partial<SoundFrame> = () => ({})) {
  played = [];
  stopped = 0;
  const s = new FilmSound(new Ctx() as never), lost = await s.load(p);
  for (let f = 0; f < p.duration; f++) {
    const cues = p.aiStage.keys.flatMap((k) => (k.kind === 'sound' && k.frame === f ? [{ sound: k.sound, gain: k.gain }] : []));
    s.tick(p, f / 24, f / 24, { cues, ...frame(f / 24) });
  }
  return { lost, urls: played.map((x) => x.url).filter(Boolean) };
}
const track = (url: string, a: number, b: number, more = {}) => ({ url, f0: a * 24, f1: b * 24, gain: 1, fadeIn: 0, fadeOut: 0, ...more });

// Hening kalau tidak ada yang dipasang.
await run(scene({}));
assert.equal(played.length, 0);
// Efek dengan rekaman memakai rekamannya, yang tanpa rekaman tetap berbunyi.
await run(scene({ keys: [cue('gunshot', 1), cue('bell', 2)] }));
assert.deepEqual(played.filter((x) => x.url).map((x) => x.url), layersOf('gunshot').map((l) => recordingUrl(l.rec)));
assert.ok(played.some((x) => x.osc && x.at === 2), 'bel disintesis');
// Setiap efek berbunyi.
for (const id of Object.keys(SOUNDS) as Sound[]) {
  await run(scene({ keys: [cue(id, 1)] }));
  assert.ok(played.length, id);
}
// Musik sekali jalan, suasana diulang, keduanya berhenti di ujungnya.
await run(scene({ music: [track('/a.mp3', 1, 4)], ambience: [track('/b.mp3', 0, 10)] }));
assert.deepEqual(played.map((x) => [x.url, x.at, x.loop]), [['/b.mp3', 0, true], ['/a.mp3', 1, false]]);
assert.equal(stopped, 1);
// Mix jadi: efek, derap, dan musik penanda diam selama diputar.
const horses = { h: { x: 0, y: 0, z: 5, v: 7 } };
const full = { ...scene({ horses: [{ id: 'h' }], keys: [cue('gunshot', 1), cue('gunshot', 9)], music: [track('/mix.mp3', 0, 8, { direct: true })] }), audioMood: 'chase' } as RigmoProject;
const mixed = await run(full, () => ({ horses }));
assert.equal(mixed.urls[0], '/mix.mp3');
assert.ok(played.slice(1).every((x) => x.at >= 8), 'tidak ada bunyi lain selama mix jadi');
assert.ok(played.some((x) => x.url === recordingUrl('hoof_gallop') && x.loop && x.at === 8));
// Musik penanda hanya saat dipilih.
await run({ ...scene({}), audioMood: Object.keys(MOODS)[0] } as RigmoProject);
assert.ok(played.length > 10);
// Rekaman yang hilang ketahuan sebelum render.
assert.deepEqual((await run(scene({ music: [track('/hilang.mp3', 0, 2)] }))).lost, ['/hilang.mp3']);
console.log(`suara ok: ${files.length} rekaman, ${Object.keys(SOUNDS).length} efek`);
