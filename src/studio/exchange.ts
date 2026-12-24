/**
 * Keluar masuk file `.rigmo`. Project utuh berupa ZIP (server/package.ts). Bagian-bagiannya (look, map, kamera, grafis,
 * pemeran, rekaman gerak) berupa JSON yang bisa dibaca dan diedit: { rigmo: jenis, versi, nama, isi }.
 */
import { fileName, openFiles, saveFile, type OpenedFile } from '../desktop';
import { BASE_MAPS } from '../maps/catalog';
import { lookPreset, type SceneLook } from '../look/look';
import type { RigmoMapSpec } from '../sim/customMap';
import { findCastAsset, newCastAssetId, saveCastAsset, type CastAsset } from './castAssets';
import type { SavedLook } from './lookEdit';
import { RIGMO_FORMAT_ID, rigmoId, type MotionClip2D, type RigmoCamera } from './rigmoFormat';
import type { RigmoSession } from './rigmoSession';
import type { TakeClip } from './anim/takes';

const EXT = ['rigmo'], LABEL = 'File Rigmo', VERSION = 1;

/** Satu jenis isi. `take` membaca dari sesi (id = yang dipilih di panelnya), `put` memasangnya dan menjelaskan hasilnya. */
interface Part<T> {
  label: string;
  take(s: RigmoSession, id?: string): { nama: string; isi: T } | null | Promise<{ nama: string; isi: T } | null>;
  /** Isinya memang jenis ini. */
  ok(isi: T): boolean;
  put(s: RigmoSession, isi: T, nama: string): string | Promise<string>;
}
const part = <T,>(p: Part<T>) => p;

export const PARTS = {
  look: part<{ look: SceneLook; preset: SavedLook[] }>({
    label: 'Look',
    take(s) {
      const { data, lib } = s.look, used = [data.preset, ...(data.clips ?? []).map((c) => c.preset)];
      return { nama: `${lookPreset(data.preset)?.name ?? 'Look'} · ${s.project.title}`, isi: { look: data, preset: lib.items.filter((p) => used.includes(p.id)) } };
    },
    ok: (i) => typeof i?.look?.preset === 'string' && Array.isArray(i.preset),
    async put(s, { look, preset }) {
      for (const p of preset) if (!s.look.lib.items.some((x) => x.id === p.id)) await s.look.lib.save(p);
      s.look.refreshPresets();
      s.pushUndoSnapshot();
      s.project.look = structuredClone(look);
      s.commit();
      return `Look applied to ${s.project.title}`;
    },
  }),
  map: part<RigmoMapSpec>({
    label: 'Map',
    take: (s) => ({ nama: s.map.name, isi: s.map }),
    ok: (i) => !!i?.spawn && !!i.navBounds,
    async put(s, spec, nama) {
      if (!BASE_MAPS.some((b) => b.spec.base === spec.base)) throw new Error(`This map uses the world "${spec.base}", which does not exist here.`);
      const id = rigmoId('base');
      await s.mapLib.save({ id, name: nama, spec: { ...structuredClone(spec), id, name: nama, from: `${id}@1` }, savedAt: new Date().toISOString(), about: 'Imported from a file.' });
      s.notify();
      return `${nama} added to the base maps. Use it from Scene > Change Map`;
    },
  }),
  kamera: part<RigmoCamera>({
    label: 'Camera',
    take: (s) => ({ nama: s.selectedCamera.name, isi: s.selectedCamera }),
    ok: (i) => (Array.isArray(i?.positionKeys) || Array.isArray((i as { transformKeys?: unknown })?.transformKeys)) && Array.isArray(i.eye),
    put(s, cam) {
      s.addCameraCopy(cam);
      return `Camera ${cam.name} added`;
    },
  }),
  grafis: part<MotionClip2D>({
    label: 'Graphic',
    take(s, id) {
      const pick = id ?? (s.selectedItem?.kind === 'motion2d' ? s.selectedItem.clipId : ''), clip = s.motionClips.find((c) => c.id === pick);
      return clip ? { nama: clip.label, isi: clip } : null;
    },
    ok: (i) => typeof i?.sceneId === 'string' && i.f1 > i.f0,
    put(s, clip) {
      const made = s.addMotionClip(clip.sceneId, false, (clip.f1 - clip.f0) / s.project.fps, clip.data);
      if (!made) throw new Error(`The graphic "${clip.sceneId}" does not exist here.`);
      return `Graphic ${clip.label} placed at the playhead`;
    },
  }),
  pemeran: part<CastAsset>({
    label: 'Cast',
    take(_s, id = '') {
      const a = findCastAsset(id);
      return a ? { nama: a.name, isi: a } : null;
    },
    ok: (i) => i?.kind === 'human' || i?.kind === 'horse',
    put(s, asset, nama) {
      saveCastAsset({ ...structuredClone(asset), id: newCastAssetId(asset.kind), name: nama });
      s.notify();
      return `${nama} added to the cast list`;
    },
  }),
  gerak: part<TakeClip>({
    label: 'Motion Recording',
    async take(s, id = '') {
      const clip = await s.getTakeClip(id);
      return clip ? { nama: clip.name, isi: clip } : null;
    },
    ok: (i) => i?.n > 0 && Array.isArray(i.human),
    put(s, clip, nama) {
      s.addRecordedTake({ ...clip, id: rigmoId('take'), name: nama });
      return `${nama} added to the motion recordings`;
    },
  }),
};
export type PartId = keyof typeof PARTS;

/** Simpan satu bagian ke file. Hasil: pesan untuk user, null kalau dibatalkan. */
export async function exportPart(s: RigmoSession, id: PartId, pick?: string): Promise<string | null> {
  const p = PARTS[id], got = await p.take(s, pick);
  if (!got) throw new Error(`Pick a ${p.label.toLowerCase()} first.`);
  const text = JSON.stringify({ rigmo: id, versi: VERSION, nama: got.nama, isi: got.isi }, null, 1);
  const at = await saveFile({ title: `Export ${p.label}`, label: LABEL, ext: EXT, name: fileName(`${got.nama}.${id}`, 'rigmo') }, () => new TextEncoder().encode(text));
  return at && `${p.label} saved: ${at}`;
}

/** Simpan project yang terbuka beserta suara, skrip, dan preset look-nya. */
export async function exportProject(s: RigmoSession): Promise<string | null> {
  const at = await saveFile({ title: 'Save a Copy of the Project', label: LABEL, ext: EXT, name: fileName(s.file.title, 'rigmo') }, async () => {
    if (!(await s.saveNow())) throw new Error('The project could not be written to disk.');
    const r = await fetch(`/__rigmo_package?id=${encodeURIComponent(s.docId)}`);
    if (!r.ok) throw new Error(((await r.json()) as { error: string }).error);
    return new Uint8Array(await r.arrayBuffer());
  });
  return at && `Project saved: ${at}`;
}

/** Buka satu file: project jadi project baru, bagian lain dipasang di project ini. `trust` ditanya kalau membawa kode. */
export async function importFile(s: RigmoSession, { name, bytes }: OpenedFile, trust: (name: string) => Promise<boolean>): Promise<string> {
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const send = async (scripts?: boolean) => {
      const r = await fetch(`/__rigmo_package${scripts === undefined ? '' : `?scripts=${+scripts}`}`, { method: 'POST', body: bytes });
      const got = (await r.json()) as { id?: string; scripts?: boolean; error?: string };
      if (got.error) throw new Error(got.error);
      return got;
    };
    let got = await send();
    if (got.scripts) got = await send(await trust(name));
    await s.refreshDocs();
    if (s.look.lib) await s.look.lib.sync().then(() => s.look.refreshPresets());
    await s.openDoc(got.id!);
    return `Project ${s.file.title} opened`;
  }
  const text = new TextDecoder().decode(bytes), data = JSON.parse(text) as { rigmo?: PartId; format?: string; versi?: number; nama?: string; isi?: unknown };
  if (data.format === RIGMO_FORMAT_ID || !data.rigmo) {
    s.importRigmoText(text);
    return `Project ${s.file.title} opened`;
  }
  const p = PARTS[data.rigmo] as Part<unknown> | undefined;
  if (!p || (data.versi ?? 0) > VERSION) throw new Error('This file was made by a newer Rigmo.');
  if (!p.ok(data.isi)) throw new Error('The file is incomplete.');
  return p.put(s, data.isi, data.nama ?? p.label);
}

export const pickFiles = () => openFiles({ title: 'Open or Import', label: LABEL, ext: [...EXT, 'json'], many: true });
