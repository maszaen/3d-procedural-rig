/**
 * castAssets.ts: aset pemeran Rigmo (manusia & kuda) yang bisa dipakai ulang di project mana pun.
 *
 *  • Bawaan: semua karakter CAST dari film-film (kostum asli lewat pustaka garmen) dan kuda bernama dari film.
 *  • Custom: dibuat user (biasanya disalin dari aset lain lalu diubah), disimpan permanen di localStorage + disk
 *    dev server (`/__rigmo_cast` → `rigmo-data/cast/<id>.json`), dan ikut disalin ke file .rigmo yang
 *    memakainya (`RigmoFile.castAssets`) supaya project tetap tampil sama di komputer lain.
 *
 *  Aktor scene merujuk aset lewat `Actor.character` (id CAST atau id aset custom). `findLook(id)` mengubahnya jadi
 *  `Look` yang dipakai `Wardrobe`.
 */
import type { FaceStyle } from '../sim/faceView';
import {
  DEFAULT_HORSE_HAIR,
  DEFAULT_HORSE_TACK,
  type HorseCoatId,
  type HorseHairConfig,
  type HorseTackConfig,
} from '../sim/horseCustomization';
import { CAST, type Look } from './cast';
import { DEFAULT_OUTFIT, LEGACY_OUTFITS, type BodyShape, type Outfit } from './wardrobeParts';

export interface HumanAsset {
  kind: 'human';
  id: string;
  name: string;
  role?: string;
  shirt: string;
  trim: string;
  pants: string;
  hair: string;
  skin: string;
  /** tinggi relatif (1 = standar) */
  scale: number;
  face: FaceStyle;
  body: BodyShape;
  outfit: Outfit;
  savedAt: string;
  /** asal (aset bawaan / aset yang disalin) */
  source?: string;
}
export interface HorseAsset {
  kind: 'horse';
  id: string;
  name: string;
  coat: HorseCoatId;
  tack: HorseTackConfig;
  hair: HorseHairConfig;
  savedAt: string;
  source?: string;
}
export type CastAsset = HumanAsset | HorseAsset;

/* ───────── bawaan ───────── */

const lookToAsset = (l: Look): HumanAsset => ({
  kind: 'human',
  id: l.id,
  name: l.name,
  role: l.role,
  shirt: l.shirt,
  trim: l.trim,
  pants: l.pants,
  hair: l.hair,
  skin: l.skin,
  scale: l.scale,
  face: { ...(l.face ?? {}) },
  body: l.body ?? 'default',
  outfit: structuredClone(l.outfitSpec ?? LEGACY_OUTFITS[l.id] ?? DEFAULT_OUTFIT),
  savedAt: '',
  source: 'bawaan',
});
let builtinHumanCache: HumanAsset[] | null = null;
export function builtinHumans(): HumanAsset[] {
  return (builtinHumanCache ??= CAST.map(lookToAsset));
}

const horse = (id: string, name: string, coat: HorseCoatId, tack: Partial<HorseTackConfig> = {}): HorseAsset => ({
  kind: 'horse',
  id,
  name,
  coat,
  tack: { ...DEFAULT_HORSE_TACK, ...tack },
  hair: { ...DEFAULT_HORSE_HAIR },
  savedAt: '',
  source: 'bawaan',
});
/** Kuda bernama dari film-film Rigmo (bulu sesuai filmnya, perlengkapan standar). */
export const BUILTIN_HORSES: HorseAsset[] = [
  horse('h_blaze', 'Blaze', 'chestnut'),
  horse('h_copper', 'Copper', 'chestnut'),
  horse('h_dusty', 'Dusty', 'buckskin'),
  horse('h_dusty_pinto', 'Dusty (pinto)', 'pintoTobiano'),
  horse('h_ghost', 'Ghost', 'dappleGray'),
  horse('h_shadow', 'Shadow', 'pintoPiebald'),
  horse('h_ranger', 'Ranger', 'appaloosaLeopard'),
  horse('h_belle', 'Belle', 'cremello'),
  horse('h_rosie', 'Rosie', 'strawberryRoan'),
  horse('h_walt', 'Walt\'s Horse', 'dappleGray'),
  horse('h_jack', 'Jack\'s Horse', 'bay'),
  horse('h_cole', 'Cole\'s Horse', 'bay'),
  horse('h_hank', 'Hank\'s Horse', 'blueRoan'),
  horse('h_abe', 'Abe\'s Horse', 'blueRoan'),
  horse('h_mara', 'Mara\'s Horse', 'grulla'),
  horse('h_nora', 'Nora\'s Horse', 'chestnut'),
  horse('h_benny', 'Benny\'s Horse', 'palomino'),
  horse('h_overo', 'Overo Horse', 'pintoOvero'),
  horse('h_appa_blanket', 'Blanket Appaloosa Horse', 'appaloosaBlanket'),
];

/* ───────── custom (permanen) ───────── */

const LS = 'rigmo.max.castAssets.v1';
function readLocal(): CastAsset[] {
  try {
    const raw = localStorage.getItem(LS);
    const arr = raw ? (JSON.parse(raw) as CastAsset[]) : [];
    return Array.isArray(arr) ? arr.filter(valid) : [];
  } catch {
    return [];
  }
}
function valid(a: unknown): a is CastAsset {
  const x = a as CastAsset | null;
  return !!x && typeof x.id === 'string' && (x.kind === 'human' ? !!x.outfit : x.kind === 'horse' ? !!x.coat : false);
}
let custom: CastAsset[] = typeof localStorage === 'undefined' ? [] : readLocal();
let rev = 0;
const listeners = new Set<() => void>();
const emit = () => {
  rev++;
  for (const f of listeners) f();
};
export const castAssetsRev = () => rev;
export function onCastAssetsChange(f: () => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}
function writeLocal() {
  try {
    localStorage.setItem(LS, JSON.stringify(custom));
  } catch {
    // kuota penuh: disk tetap menyimpan
  }
}
async function diskPut(a: CastAsset) {
  try {
    await fetch(`/__rigmo_cast?id=${encodeURIComponent(a.id)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(a, null, 1) });
  } catch {
    // tanpa dev server: browser saja
  }
}

export const customCastAssets = (): CastAsset[] => custom;
export const isBuiltinAsset = (id: string) => CAST.some((c) => c.id === id) || BUILTIN_HORSES.some((h) => h.id === id);

export function allHumans(): HumanAsset[] {
  return [...builtinHumans(), ...custom.filter((a): a is HumanAsset => a.kind === 'human')];
}
export function allHorses(): HorseAsset[] {
  return [...BUILTIN_HORSES, ...custom.filter((a): a is HorseAsset => a.kind === 'horse')];
}
export function findCastAsset(id: string): CastAsset | undefined {
  return custom.find((a) => a.id === id) ?? builtinHumans().find((a) => a.id === id) ?? BUILTIN_HORSES.find((a) => a.id === id);
}

export function newCastAssetId(kind: 'human' | 'horse') {
  return `${kind === 'human' ? 'hum' : 'hrs'}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

/** Simpan / perbarui aset custom (aset bawaan tidak bisa ditimpa: salin dulu). */
export function saveCastAsset(a: CastAsset) {
  if (isBuiltinAsset(a.id)) return;
  const next = { ...structuredClone(a), savedAt: new Date().toISOString() } as CastAsset;
  const i = custom.findIndex((x) => x.id === a.id);
  custom = i >= 0 ? custom.map((x, k) => (k === i ? next : x)) : [...custom, next];
  writeLocal();
  void diskPut(next);
  emit();
  return next;
}
export function deleteCastAsset(id: string) {
  custom = custom.filter((a) => a.id !== id);
  writeLocal();
  void fetch(`/__rigmo_cast?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => undefined);
  emit();
}

/** Aset yang ikut tersimpan di file .rigmo: daftarkan bila belum ada / lebih baru (tanpa menulis ulang ke disk). */
export function registerEmbeddedCastAssets(list: CastAsset[] | undefined) {
  if (!list?.length) return;
  let changed = false;
  for (const a of list) {
    if (!valid(a) || isBuiltinAsset(a.id)) continue;
    const cur = custom.find((x) => x.id === a.id);
    if (cur && (cur.savedAt ?? '') >= (a.savedAt ?? '')) continue;
    custom = cur ? custom.map((x) => (x.id === a.id ? structuredClone(a) : x)) : [...custom, structuredClone(a)];
    changed = true;
  }
  if (changed) {
    writeLocal();
    emit();
  }
}

/** Sinkron dari disk dev server (aset dari sesi / browser lain). */
export async function syncCastAssetsFromDisk() {
  try {
    const r = await fetch('/__rigmo_cast');
    if (!r.ok) return;
    const arr = (await r.json()) as CastAsset[];
    if (!Array.isArray(arr)) return;
    let changed = false;
    for (const a of arr) {
      if (!valid(a)) continue;
      const cur = custom.find((x) => x.id === a.id);
      if (cur && (cur.savedAt ?? '') >= (a.savedAt ?? '')) continue;
      custom = cur ? custom.map((x) => (x.id === a.id ? a : x)) : [...custom, a];
      changed = true;
    }
    // aset yang hanya ada di browser ini → tulis ke disk
    for (const a of custom) if (!arr.some((d) => d.id === a.id)) void diskPut(a);
    if (changed) {
      writeLocal();
      emit();
    }
  } catch {
    // tanpa dev server
  }
}

/* ───────── resolusi tampilan ───────── */

const lookCache = new Map<string, { at: string; look: Look }>();
/** `Look` untuk id CAST atau aset manusia custom (objek stabil selama aset tidak berubah). */
export function findLook(id: string | null | undefined): Look | undefined {
  if (!id) return undefined;
  const c = CAST.find((x) => x.id === id);
  if (c) return c;
  const a = custom.find((x): x is HumanAsset => x.id === id && x.kind === 'human');
  if (!a) return undefined;
  const hit = lookCache.get(id);
  if (hit && hit.at === a.savedAt) return hit.look;
  const look: Look = {
    id: a.id,
    name: a.name,
    role: a.role ?? 'Custom Character',
    outfit: '',
    shirt: a.shirt,
    trim: a.trim,
    pants: a.pants,
    hair: a.hair,
    skin: a.skin,
    scale: a.scale,
    face: a.face,
    outfitSpec: a.outfit,
    body: a.body,
  };
  lookCache.set(id, { at: a.savedAt, look });
  return look;
}

/** Tanda tangan tampilan (untuk membangun ulang kostum aktor bila asetnya diubah). */
export function lookSignature(id: string | null | undefined): string {
  const l = findLook(id);
  return l ? `${l.id}|${(l as Look & { outfitSpec?: unknown }).outfitSpec ? lookCache.get(l.id)?.at ?? '' : 'b'}|${l.body ?? ''}` : '';
}
