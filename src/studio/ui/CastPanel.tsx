/**
 * CastPanel.tsx: tab Pemeran di panel Properties.
 *
 *  • Tambah ke scene: pilih aset manusia / kuda (bawaan dari film atau buatan kamu), muncul di tengah pandangan.
 *  • Aset: aset bawaan hanya bisa disalin; aset custom bisa diubah (bentuk badan, warna, wajah, potongan kostum
 *    dari pustaka garmen; untuk kuda: bulu, surai, ekor, pelana, selimut, dan perlengkapan lain).
 *  • Di scene ini: daftar pemeran scene aktif, ganti asetnya, ganti nama, hapus.
 */
import { fileAction } from './fileActions';
import { useState, useSyncExternalStore } from 'react';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import {
  allHorses,
  allHumans,
  castAssetsRev,
  deleteCastAsset,
  findCastAsset,
  isBuiltinAsset,
  newCastAssetId,
  onCastAssetsChange,
  saveCastAsset,
  type CastAsset,
  type HorseAsset,
  type HumanAsset,
} from '../castAssets';
import { BODY_SHAPES, PIECES, PIECE_CATS, type OutfitBase, type PieceCat } from '../wardrobeParts';
import {
  HORSE_COATS,
  type HorseBedrollStyle,
  type HorseBlanketStyle,
  type HorseBridleStyle,
  type HorseCoatId,
  type HorseHairColorId,
  type HorseHornStyle,
  type HorseManeStyle,
  type HorseSaddleStyle,
  type HorseSaddlebagStyle,
  type HorseStirrupStyle,
  type HorseTailStyle,
} from '../../sim/horseCustomization';
import { BlenderCheck, BlenderColor, BlenderPropRow, BlenderScrub, BlenderSection, BlenderSelect, Btn, InfoLabel, Segmented } from './BlenderWidgets';
import { IconHorse, IconHuman, IconTrash } from './BlenderIcons';

type Kind = 'human' | 'horse';

const TEXT_CLS =
  'h-[20px] w-full min-w-0 rounded-[4px] bg-[#1D1D1D] px-[8px] text-[11px] text-[#E6E6E6] outline-none selection:bg-[#4772B3] focus:bg-[#181818]';

/* ───────── label opsi kuda ───────── */
const MANE: Array<[HorseManeStyle, string]> = [['flowing', 'Tergerai'], ['long', 'Panjang'], ['short', 'Pendek'], ['braided', 'Kepang'], ['mohawk', 'Dipangkas tegak']];
const TAIL: Array<[HorseTailStyle, string]> = [['natural', 'Alami'], ['long', 'Panjang'], ['short', 'Pendek'], ['braided', 'Kepang'], ['wild', 'Liar']];
const HAIRC: Array<[HorseHairColorId, string]> = [
  ['match', 'Ikut warna bulu'], ['charcoal', 'Kelabu arang'], ['espresso', 'Cokelat tua'], ['chestnut', 'Cokelat kastanye'],
  ['copper', 'Merah tembaga'], ['flaxen', 'Krem jerami'], ['blonde', 'Pirang emas'], ['silver', 'Putih perak'],
];
const SADDLE: Array<[HorseSaddleStyle, string]> = [['none', 'Tanpa pelana'], ['frontier', 'Frontier barat'], ['vaquero', 'Vaquero hias perak'], ['cavalry', 'Kavaleri McClellan'], ['rancher', 'Rancher (roping)'], ['outlaw', 'Outlaw gelap berpaku']];
const HORN: Array<[HorseHornStyle, string]> = [['none', 'Tanpa'], ['classic', 'Klasik'], ['brass', 'Kuningan'], ['silver', 'Perak'], ['roping', 'Roping']];
const STIRRUP: Array<[HorseStirrupStyle, string]> = [['none', 'Tanpa'], ['wood', 'Kayu'], ['iron', 'Besi'], ['brass', 'Kuningan'], ['hooded', 'Bertudung']];
const BLANKET: Array<[HorseBlanketStyle, string]> = [['none', 'Tanpa'], ['navajo_red', 'Navajo merah'], ['turquoise_stripe', 'Garis pirus'], ['ochre_sun', 'Matahari oker'], ['cavalry_blue', 'Biru kavaleri'], ['sheepskin', 'Kulit domba']];
const BAG: Array<[HorseSaddlebagStyle, string]> = [['none', 'Tanpa'], ['leather', 'Kulit'], ['studded', 'Kulit berpaku'], ['canvas', 'Kanvas'], ['collector', 'Kolektor']];
const BEDROLL: Array<[HorseBedrollStyle, string]> = [['none', 'Tanpa'], ['canvas', 'Kanvas'], ['plaid_red', 'Kotak merah'], ['oilskin', 'Oilskin'], ['pelt', 'Kulit bulu']];
const BRIDLE: Array<[HorseBridleStyle, string]> = [['none', 'Tanpa'], ['classic', 'Klasik'], ['silver', 'Perak'], ['rope_halter', 'Tali halter'], ['cavalry', 'Kavaleri']];
const opts = <T extends string>(arr: Array<[T, string]>) => arr.map(([id, label]) => ({ id, label }));

const COAT_ITEMS = (Object.keys(HORSE_COATS) as HorseCoatId[]).map((id) => ({
  id,
  label: HORSE_COATS[id].label,
  group: HORSE_COATS[id].group === 'classic' ? 'Polos & dun' : 'Bercorak',
}));

/* ───────── panel ───────── */

export function CastPanel({ session, stage }: { session: RigmoSession; stage: RigmoStage }) {
  useSyncExternalStore(onCastAssetsChange, castAssetsRev);
  const kind: Kind = session.castPanelKind;
  const setKind = (k: Kind) => session.setCastPanelKind(k);
  const [selHuman, setSelHuman] = useState('walt');
  const [selHorse, setSelHorse] = useState('h_blaze');
  const [copyName, setCopyName] = useState<string | null>(null);
  const humans = allHumans();
  const horses = allHorses();
  const selId = kind === 'human' ? selHuman : selHorse;
  const setSel = kind === 'human' ? setSelHuman : setSelHorse;
  const asset: CastAsset | undefined = findCastAsset(selId) ?? (kind === 'human' ? humans[0] : horses[0]);
  const builtin = !asset || isBuiltinAsset(asset.id);
  const st = session.project.aiStage;
  const members = [
    ...st.actors.map((a) => ({ id: a.id, name: a.name, kind: 'human' as Kind, asset: a.character })),
    ...(st.horses ?? []).map((h) => ({ id: h.id, name: h.name, kind: 'horse' as Kind, asset: h.asset ?? '' })),
  ];
  const usedHere = asset ? members.filter((m) => m.asset === asset.id).length : 0;
  const selMember = session.animSel?.actorId;

  const items =
    kind === 'human'
      ? humans.map((h) => ({ id: h.id, label: h.role ? `${h.name} · ${h.role}` : h.name, group: isBuiltinAsset(h.id) ? 'Bawaan (film)' : 'Buatan kamu' }))
      : horses.map((h) => ({ id: h.id, label: `${h.name} · ${HORSE_COATS[h.coat].label}`, group: isBuiltinAsset(h.id) ? 'Bawaan (film)' : 'Buatan kamu' }));
  // aset buatan kamu ditampilkan dulu
  items.sort((a, b) => (a.group === b.group ? 0 : a.group === 'Buatan kamu' ? -1 : 1));

  const doCopy = () => {
    if (!asset || copyName === null) return;
    const name = copyName.trim() || `${asset.name} (salinan)`;
    const next = { ...structuredClone(asset), id: newCastAssetId(asset.kind), name, source: asset.name } as CastAsset;
    saveCastAsset(next);
    setSel(next.id);
    setCopyName(null);
  };

  return (
    <div data-cast-panel>
      <div className="flex h-[32px] items-center gap-1.5 border-b border-[#1C1C1C] bg-[#2A2A2A] px-2">
        <span className="text-[#CFCFCF]">{kind === 'human' ? <IconHuman width={15} height={15} /> : <IconHorse width={15} height={15} />}</span>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-[12px] font-medium text-white">Pemeran</div>
          <div className="text-[9.5px] text-[#8E8E8E]">Manusia & kuda, aset bawaan dan buatan kamu</div>
        </div>
      </div>

      <div className="px-[8px] py-[6px]">
        <Segmented
          items={[
            { id: 'human', label: 'Manusia' },
            { id: 'horse', label: 'Kuda' },
          ]}
          value={kind}
          onChange={(k) => {
            setKind(k);
            setCopyName(null);
          }}
        />
      </div>

      <BlenderSection title="Tambah ke scene">
        <div data-cast-pick>
          <BlenderPropRow label="Aset">
            <BlenderSelect
              value={asset?.id ?? ''}
              items={items}
              onChange={(id) => {
                setSel(id);
                setCopyName(null);
              }}
            />
          </BlenderPropRow>
        </div>
        <div className="flex gap-[4px] pl-[calc(min(40%,110px)+6px)]">
          <Btn
            className="flex-1"
            disabled={!asset || session.playing}
            title="Tambahkan ke scene di tengah pandangan, menghadap kamera"
            onClick={() => {
              if (!asset) return;
              const id = stage.spawnCast(asset.kind, asset.id);
              if (id) session.selectAnimActor(id);
            }}
          >
            Tambah ke scene
          </Btn>
        </div>
      </BlenderSection>

      {asset && (
        <BlenderSection title={builtin ? 'Aset' : 'Edit aset'}>
          {builtin ? (
            <InfoLabel>Aset bawaan dari film. Salin dulu untuk mengubah {asset.kind === 'human' ? 'badan, warna, wajah, atau kostum' : 'bulu, rambut, atau perlengkapan'}.</InfoLabel>
          ) : (
            <BlenderPropRow label="Nama">
              <input
                data-cast-name
                className={TEXT_CLS}
                value={asset.name}
                onChange={(e) => saveCastAsset({ ...asset, name: e.target.value })}
              />
            </BlenderPropRow>
          )}
          {copyName === null ? (
            <div className="flex gap-[4px]">
              <Btn className="flex-1" onClick={() => setCopyName(`${asset.name} (salinan)`)} title="Buat aset baru dari aset ini">
                Salin jadi aset baru
              </Btn>
              <Btn title="Simpan pemeran ini ke file, untuk dipakai di komputer lain" onClick={() => void fileAction(session, 'pemeran', asset.id)}>
                Ekspor
              </Btn>
              {!builtin && (
                <Btn
                  variant="danger"
                  disabled={usedHere > 0}
                  title={usedHere > 0 ? `Dipakai ${usedHere} pemeran di scene ini. Ganti dulu asetnya atau hapus pemerannya.` : 'Hapus aset ini dari daftar'}
                  onClick={() => {
                    deleteCastAsset(asset.id);
                    setSel(kind === 'human' ? 'walt' : 'h_blaze');
                  }}
                >
                  <IconTrash width={10} height={10} />
                  Hapus
                </Btn>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-[4px]" data-cast-copy>
              <BlenderPropRow label="Nama baru">
                <input
                  autoFocus
                  className={TEXT_CLS}
                  value={copyName}
                  onChange={(e) => setCopyName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') doCopy();
                    if (e.key === 'Escape') setCopyName(null);
                  }}
                />
              </BlenderPropRow>
              <div className="flex gap-[4px] pl-[calc(min(40%,110px)+6px)]">
                <Btn className="flex-1" active onClick={doCopy}>
                  Simpan aset
                </Btn>
                <Btn onClick={() => setCopyName(null)}>Batal</Btn>
              </div>
            </div>
          )}
        </BlenderSection>
      )}

      {asset && !builtin && asset.kind === 'human' && <HumanEditor a={asset} />}
      {asset && !builtin && asset.kind === 'horse' && <HorseEditor a={asset} />}

      <BlenderSection title={`Di scene ini (${members.length})`}>
        {members.length === 0 && <div className="text-[11px] text-[#9E9E9E]">Belum ada pemeran.</div>}
        <div className="flex flex-col gap-px" data-cast-members>
          {members.map((m) => {
            const a = findCastAsset(m.asset);
            const on = selMember === m.id;
            return (
              <div
                key={m.id}
                onClick={() => session.selectAnimActor(m.id)}
                className={`flex h-[22px] cursor-pointer items-center gap-[6px] rounded-[3px] px-[6px] text-[11px] ${on ? 'bg-[#4772B3] text-white' : 'text-[#E6E6E6] hover:bg-[#3A3A3A]'}`}
              >
                <span className="shrink-0 opacity-80">{m.kind === 'human' ? <IconHuman width={12} height={12} /> : <IconHorse width={12} height={12} />}</span>
                <span className="min-w-0 flex-1 truncate">{m.name}</span>
                <span className={`max-w-[45%] truncate text-[10.5px] ${on ? 'text-[#DCE6F6]' : 'text-[#9E9E9E]'}`}>{a?.name ?? 'Tanpa aset'}</span>
              </div>
            );
          })}
        </div>
        {selMember && members.some((m) => m.id === selMember) && (() => {
          const m = members.find((x) => x.id === selMember)!;
          const canApply = !!asset && asset.kind === m.kind && asset.id !== m.asset;
          return (
            <div className="mt-[4px] flex flex-col gap-[4px]" data-cast-member-actions>
              <BlenderPropRow label="Nama">
                <input key={m.id} className={TEXT_CLS} defaultValue={m.name} onBlur={(e) => session.renameCastMember(m.id, e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
              </BlenderPropRow>
              <div className="flex gap-[4px]">
                <Btn
                  className="flex-1"
                  disabled={!canApply}
                  title={canApply ? `Pakai "${asset!.name}" untuk ${m.name}. Gerak & animasinya tetap.` : 'Pilih aset dengan jenis yang sama di atas'}
                  onClick={() => asset && session.setCastMemberAsset(m.id, asset.id)}
                >
                  Pakai aset terpilih
                </Btn>
                <Btn variant="danger" title={`Hapus ${m.name} dari scene (bisa Ctrl+Z)`} onClick={() => session.removeCastMember(m.id)}>
                  <IconTrash width={10} height={10} />
                  Hapus
                </Btn>
              </div>
            </div>
          );
        })()}
      </BlenderSection>
    </div>
  );
}

/* ───────── editor manusia ───────── */

function HumanEditor({ a }: { a: HumanAsset }) {
  const up = (p: Partial<HumanAsset>) => saveCastAsset({ ...a, ...p });
  const upBase = (p: Partial<OutfitBase>) => up({ outfit: { ...a.outfit, base: { ...a.outfit.base, ...p } } });
  const face = a.face ?? {};
  const upFace = (p: Partial<typeof face>) => {
    const next = { ...face, ...p } as Record<string, unknown>;
    for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === false) delete next[k];
    up({ face: next });
  };
  const piecesOf = (cat: PieceCat) => Object.entries(PIECES).filter(([, p]) => p.cat === cat).map(([id, p]) => ({ id, label: p.label }));
  const worn = (cat: PieceCat) => a.outfit.pieces.filter((id) => PIECES[id]?.cat === cat);
  const setPieces = (cat: PieceCat, ids: string[]) =>
    up({ outfit: { ...a.outfit, pieces: [...a.outfit.pieces.filter((id) => PIECES[id]?.cat !== cat), ...ids] } });
  const b = a.outfit.base;
  const colorRow = (label: string, v: string, set: (hex: string) => void) => (
    <BlenderPropRow label={label}>
      <BlenderColor value={v} onChange={set} />
    </BlenderPropRow>
  );
  const toggleColor = (label: string, key: 'mustache' | 'beard' | 'lips', def: string) => (
    <BlenderPropRow label={label}>
      <div className="flex items-center gap-[6px]">
        <BlenderCheck label="" checked={!!face[key]} onChange={(on) => upFace({ [key]: on ? def : undefined })} />
        {face[key] && (
          <div className="min-w-0 flex-1">
            <BlenderColor value={face[key] as string} onChange={(hex) => upFace({ [key]: hex })} />
          </div>
        )}
      </div>
    </BlenderPropRow>
  );
  return (
    <>
      <BlenderSection title="Badan">
        <div data-cast-body>
          <BlenderPropRow label="Bentuk badan">
            <BlenderSelect value={a.body} items={BODY_SHAPES.map((s) => ({ id: s.id, label: s.label, title: s.hint }))} onChange={(body) => up({ body })} />
          </BlenderPropRow>
        </div>
        <BlenderPropRow label="Tinggi">
          <BlenderScrub label="" value={a.scale} min={0.75} max={1.25} step={0.005} digits={3} unit="×" resetTo={1} onChange={(scale) => up({ scale: +scale.toFixed(3) })} />
        </BlenderPropRow>
        {colorRow('Kulit', a.skin, (skin) => up({ skin }))}
        {colorRow('Rambut', a.hair, (hair) => up({ hair }))}
      </BlenderSection>

      <BlenderSection title="Wajah">
        {toggleColor('Kumis', 'mustache', a.hair)}
        <BlenderPropRow label="">
          <BlenderCheck label="Kumis setang" checked={!!face.handlebar} onChange={(on) => upFace({ handlebar: on || undefined })} />
        </BlenderPropRow>
        {toggleColor('Jenggot', 'beard', a.hair)}
        <BlenderPropRow label="">
          <BlenderCheck label="Brewok tipis" checked={!!face.stubble} onChange={(on) => upFace({ stubble: on ? 'rgba(60,45,40,0.5)' : undefined })} />
        </BlenderPropRow>
        {colorRow('Alis', face.brow ?? a.hair, (brow) => upFace({ brow }))}
        <BlenderPropRow label="">
          <div className="grid grid-cols-2 gap-x-[8px]">
            <BlenderCheck label="Bulu mata" checked={!!face.lashes} onChange={(on) => upFace({ lashes: on || undefined })} />
            <BlenderCheck label="Bintik" checked={!!face.freckles} onChange={(on) => upFace({ freckles: on || undefined })} />
            <BlenderCheck label="Bekas luka" checked={!!face.scar} onChange={(on) => upFace({ scar: on || undefined })} />
          </div>
        </BlenderPropRow>
        {toggleColor('Lipstik', 'lips', '#b3263a')}
      </BlenderSection>

      <BlenderSection title="Kostum">
        {colorRow('Baju', a.shirt, (shirt) => up({ shirt }))}
        {colorRow('Lis / rompi', a.trim, (trim) => up({ trim }))}
        {colorRow('Celana / rok', a.pants, (pants) => up({ pants }))}
        {PIECE_CATS.map((cat) =>
          cat.single ? (
            <BlenderPropRow key={cat.id} label={cat.label}>
              <BlenderSelect
                value={worn(cat.id)[0] ?? ''}
                items={[{ id: '', label: 'Tanpa' }, ...piecesOf(cat.id)]}
                onChange={(id) => setPieces(cat.id, id ? [id] : [])}
              />
            </BlenderPropRow>
          ) : (
            <BlenderPropRow key={cat.id} label={cat.label} alignTop>
              <div className="flex flex-col gap-px" data-cast-cat={cat.id}>
                {worn(cat.id).map((id) => (
                  <div key={id} className="flex h-[20px] items-center gap-[4px] rounded-[4px] bg-[#282828] pl-[8px] text-[11px] text-[#E6E6E6]">
                    <span className="min-w-0 flex-1 truncate" title={PIECES[id]?.label}>
                      {PIECES[id]?.label}
                    </span>
                    <button
                      type="button"
                      title="Lepas"
                      onClick={() => setPieces(cat.id, worn(cat.id).filter((x) => x !== id))}
                      className="flex h-[20px] w-[20px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-[#CFCFCF] hover:bg-[#3A3A3A] hover:text-white"
                    >
                      ×
                    </button>
                  </div>
                ))}
                <BlenderSelect
                  value=""
                  placeholder="Tambah..."
                  items={piecesOf(cat.id).filter((p) => !worn(cat.id).includes(p.id))}
                  onChange={(id) => setPieces(cat.id, [...worn(cat.id), id])}
                />
              </div>
            </BlenderPropRow>
          ),
        )}
      </BlenderSection>

      <BlenderSection title="Lengan, kaki & alas kaki" defaultOpen={false}>
        <BlenderPropRow label="Lengan">
          <Segmented items={[{ id: 'long', label: 'Panjang' }, { id: 'rolled', label: 'Digulung' }]} value={b.sleeves} onChange={(sleeves) => upBase({ sleeves })} />
        </BlenderPropRow>
        <BlenderPropRow label="Manset">
          <BlenderSelect
            value={b.cuff}
            items={[{ id: 'none', label: 'Tanpa' }, { id: 'shirt', label: 'Kain baju' }, { id: 'trim', label: 'Warna lis' }, { id: 'lace', label: 'Renda tipis' }]}
            onChange={(cuff) => upBase({ cuff })}
          />
        </BlenderPropRow>
        <BlenderPropRow label="Kaki">
          <BlenderSelect
            value={b.legs}
            items={[
              { id: 'long', label: 'Celana panjang' },
              { id: 'shorts', label: 'Celana pendek & kaus kaki' },
              { id: 'rolled', label: 'Celana digulung, tanpa alas kaki' },
              { id: 'bare', label: 'Kaki telanjang (untuk gaun)' },
            ]}
            onChange={(legs) => upBase({ legs })}
          />
        </BlenderPropRow>
        <BlenderPropRow label="Alas kaki">
          <Segmented items={[{ id: 'boots', label: 'Bot' }, { id: 'low', label: 'Sepatu' }, { id: 'modern', label: 'Modern' }]} value={b.shoes} onChange={(shoes) => upBase({ shoes })} />
        </BlenderPropRow>
        {b.shoes !== 'modern' && (
          <>
            <BlenderPropRow label="Warna sepatu">
              <BlenderColor value={b.shoeColor ?? '#5a3a26'} onChange={(shoeColor) => upBase({ shoeColor })} />
            </BlenderPropRow>
            <BlenderPropRow label="">
              <BlenderCheck label="Hak bot koboi" checked={!!b.heel} onChange={(heel) => upBase({ heel: heel || undefined })} />
            </BlenderPropRow>
          </>
        )}
        <BlenderPropRow label="Kerah">
          <Segmented items={[{ id: 'trim', label: 'Warna lis' }, { id: 'shirt', label: 'Kain baju' }]} value={b.collar} onChange={(collar) => upBase({ collar })} />
        </BlenderPropRow>
      </BlenderSection>
    </>
  );
}

/* ───────── editor kuda ───────── */

function HorseEditor({ a }: { a: HorseAsset }) {
  const up = (p: Partial<HorseAsset>) => saveCastAsset({ ...a, ...p });
  const tack = (p: Partial<HorseAsset['tack']>) => up({ tack: { ...a.tack, ...p } });
  const hair = (p: Partial<HorseAsset['hair']>) => up({ hair: { ...a.hair, ...p } });
  return (
    <>
      <BlenderSection title="Bulu & rambut">
        <BlenderPropRow label="Bulu">
          <BlenderSelect value={a.coat} items={COAT_ITEMS} onChange={(coat) => up({ coat })} />
        </BlenderPropRow>
        <BlenderPropRow label="Surai">
          <BlenderSelect value={a.hair.maneStyle} items={opts(MANE)} onChange={(maneStyle) => hair({ maneStyle })} />
        </BlenderPropRow>
        <BlenderPropRow label="Ekor">
          <BlenderSelect value={a.hair.tailStyle} items={opts(TAIL)} onChange={(tailStyle) => hair({ tailStyle })} />
        </BlenderPropRow>
        <BlenderPropRow label="Warna rambut">
          <BlenderSelect value={a.hair.hairColor} items={opts(HAIRC)} onChange={(hairColor) => hair({ hairColor })} />
        </BlenderPropRow>
      </BlenderSection>
      <BlenderSection title="Pelana & perlengkapan">
        <BlenderPropRow label="Pelana">
          <BlenderSelect value={a.tack.saddleStyle} items={opts(SADDLE)} onChange={(saddleStyle) => tack({ saddleStyle })} />
        </BlenderPropRow>
        <BlenderPropRow label="Tanduk pelana">
          <BlenderSelect value={a.tack.hornStyle} items={opts(HORN)} onChange={(hornStyle) => tack({ hornStyle })} />
        </BlenderPropRow>
        <BlenderPropRow label="Sanggurdi">
          <BlenderSelect value={a.tack.stirrupStyle} items={opts(STIRRUP)} onChange={(stirrupStyle) => tack({ stirrupStyle })} />
        </BlenderPropRow>
        <BlenderPropRow label="Selimut">
          <BlenderSelect value={a.tack.blanketStyle} items={opts(BLANKET)} onChange={(blanketStyle) => tack({ blanketStyle })} />
        </BlenderPropRow>
        <BlenderPropRow label="Tali kekang">
          <BlenderSelect value={a.tack.bridleStyle} items={opts(BRIDLE)} onChange={(bridleStyle) => tack({ bridleStyle })} />
        </BlenderPropRow>
        <BlenderPropRow label="Tas pelana">
          <BlenderSelect value={a.tack.saddlebagStyle} items={opts(BAG)} onChange={(saddlebagStyle) => tack({ saddlebagStyle })} />
        </BlenderPropRow>
        <BlenderPropRow label="Gulungan">
          <BlenderSelect value={a.tack.bedrollStyle} items={opts(BEDROLL)} onChange={(bedrollStyle) => tack({ bedrollStyle })} />
        </BlenderPropRow>
        <BlenderPropRow label="">
          <div className="grid grid-cols-2 gap-x-[8px]">
            <BlenderCheck label="Tali dada" checked={a.tack.breastcollar} onChange={(breastcollar) => tack({ breastcollar })} />
            <BlenderCheck label="Lentera" checked={a.tack.lantern} onChange={(lantern) => tack({ lantern })} />
          </div>
        </BlenderPropRow>
      </BlenderSection>
    </>
  );
}
