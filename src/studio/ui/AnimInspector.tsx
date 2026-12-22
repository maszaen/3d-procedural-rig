/**
 * AnimInspector.tsx — Panel Properties "Animasi Aktor": pilih kontrol sendi, ubah nilai presisi, kelola key.
 */
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { BASE_LAYER, chKey, controlDef, layerCh, layersOf, type AnimControlDef, type AnimInterp, type ContactControl, ANIM_INTERPS, ANIM_INTERP_LABEL } from '../anim/animRig';
import { useEffect, useRef, useState } from 'react';
import { BlenderCheck, BlenderScrub, BlenderSection, BlenderSelect, Btn, InfoLabel, Segmented, TabBar } from './BlenderWidgets';
import { IconClose, IconFocus, IconHorse, IconHuman, IconKey, IconMergeDown, IconMirror, IconReset, IconTrash } from './BlenderIcons';
import { takeEnd } from '../anim/takes';
import { HORSE_PACES, type HorsePace } from '../anim/proceduralMove';
import { TrainAnimInspector } from './TrainAnimInspector';

type MainTab = 'pose' | 'take' | 'layer' | 'library' | 'opsi';

/** Kategori tubuh per rig → kontrol yang ditampilkan bersama (semua slidernya langsung terlihat). */
const BODY_CATS: Record<'human' | 'horse', { id: string; label: string; controls: string[] }[]> = {
  human: [
    { id: 'badan', label: 'Badan', controls: ['root', 'hips', 'chest'] },
    { id: 'kepala', label: 'Kepala', controls: ['head'] },
    { id: 'tangan', label: 'Lengan', controls: ['shoulder_L', 'elbow_L', 'hand_L', 'shoulder_R', 'elbow_R', 'hand_R'] },
    { id: 'kaki', label: 'Kaki', controls: ['thigh_L', 'knee_L', 'ankle_L', 'foot_L', 'thigh_R', 'knee_R', 'ankle_R', 'foot_R'] },
  ],
  horse: [
    { id: 'badan', label: 'Badan', controls: ['root', 'body', 'spine'] },
    { id: 'kepala', label: 'Kepala', controls: ['neck', 'head', 'ears', 'ear_L', 'ear_R'] },
    { id: 'depan', label: 'Kaki depan', controls: ['shoulder_FL', 'carpus_FL', 'fetlock_FL', 'hoof_FL', 'shoulder_FR', 'carpus_FR', 'fetlock_FR', 'hoof_FR'] },
    { id: 'belakang', label: 'Kaki blkg', controls: ['hip_HL', 'hock_HL', 'fetlock_HL', 'hoof_HL', 'hip_HR', 'hock_HR', 'fetlock_HR', 'hoof_HR'] },
    { id: 'ekor', label: 'Ekor', controls: ['tail'] },
  ],
};
const catOf = (rig: 'human' | 'horse', control: string | null) =>
  BODY_CATS[rig].find((c) => control && c.controls.includes(control))?.id;

// Pilihan tab bertahan selama sesi (pindah aktor tidak mengembalikan ke tab awal)
const ui: { tab: MainTab; cat: Record<'human' | 'horse', string> } = { tab: 'pose', cat: { human: 'badan', horse: 'badan' } };

const iconBtn = 'flex h-[24px] w-[26px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-[#CFCFCF] hover:bg-[#3E3E3E] hover:text-white';

export function AnimInspector({ session, stage }: { session: RigmoSession; stage: RigmoStage }) {
  const sel = session.animSel;
  const [tab, setTabState] = useState<MainTab>(ui.tab);
  const [, force] = useState(0);
  const setTab = (t: MainTab) => {
    ui.tab = t;
    setTabState(t);
  };
  // Klik sendi di viewport → buka tab Pose + kategori sendi itu
  const animControl = session.animControl;
  const rigKind = sel?.rig;
  useEffect(() => {
    if (!animControl || (rigKind !== 'human' && rigKind !== 'horse')) return;
    const c = catOf(rigKind, animControl);
    if (c && ui.cat[rigKind] !== c) {
      ui.cat[rigKind] = c;
      force((n) => n + 1);
    }
    if (ui.tab !== 'pose') setTab('pose');
  }, [animControl, rigKind]);

  if (!sel) {
    return (
      <div className="space-y-3 p-3 text-[11px] leading-relaxed text-[#A8A8A8]">
        <div className="text-[12.5px] font-medium text-[#E6E6E6]">Animasi Aktor</div>
        <p>Pilih aktor, kuda, atau kereta di Outliner (grup Karakter / Kuda / Kendaraan) atau klik langsung di viewport.</p>
        <p>Pilih <b className="text-[#E6E6E6]">Move</b> untuk menyeret karakter, atau buka <b className="text-[#E6E6E6]">Pose</b> untuk mengatur sendi.</p>
      </div>
    );
  }
  const { actorId, rig } = sel;
  if (rig === 'train') return <TrainAnimInspector session={session} stage={stage} />;
  const st = session.project.aiStage;
  const pair = session.animMove && session.animProcedural ? stage.movePair(actorId) : null;
  const name = (rig === 'human' ? st.actors.find((a) => a.id === actorId)?.name : st.horses?.find((h) => h.id === actorId)?.name) ?? actorId;
  const tr = session.animTrack(actorId);
  const f = session.frame;
  const lch = tr ? layerCh(tr, session.activeLayer(tr)) : {};
  const ctlKeyedAt = (id: string) => Object.keys(lch).some((k) => k.startsWith(id + '.') && lch[k].some((x) => x.f === f && !x.pin));
  const cats = BODY_CATS[rig];
  const cat = cats.find((c) => c.id === ui.cat[rig]) ?? cats[0];
  const ctl = session.animControl ? controlDef(rig, session.animControl) : undefined;
  const nLayers = tr ? layersOf(tr).length : 1;
  const nTakes = tr?.takes?.length ?? 0;
  const hasAnim = !!tr && (Object.keys(tr.ch).length > 0 || !!tr.layers?.length || !!tr.poseKeys?.length || !!tr.contacts?.length || !!tr.takes?.length);

  return (
    <div className="flex min-h-full flex-col">
      {/* Kepala: nama + aksi utama (satu baris, tanpa tombol terlipat) */}
      <div className="flex h-[32px] shrink-0 items-center gap-1.5 border-b border-[#1C1C1C] bg-[#2A2A2A] px-2">
        <span className={rig === 'horse' ? 'text-[#7FC48F]' : 'text-[#E8A15A]'}>
          {rig === 'horse' ? <IconHorse width={15} height={15} /> : <IconHuman width={15} height={15} />}
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-[12px] font-medium text-white">{name}</div>
          <div className="text-[9.5px] text-[#8E8E8E]">
            {rig === 'horse' ? 'Kuda' : 'Karakter'} · frame {f}
          </div>
        </div>
        <button type="button" title="Fokus kamera kerja ke aktor (F)" onClick={() => stage.focusAnimActor(actorId)} className={iconBtn}>
          <IconFocus width={14} height={14} />
        </button>
        <button type="button" title="Lepas pilihan (Esc)" onClick={() => session.selectAnimActor(null)} className={iconBtn}>
          <IconClose width={13} height={13} />
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-[4px] px-[8px] py-[6px]">
        <Btn active={session.animMove} disabled={session.playing || !!session.sceneRec}
          onClick={() => session.setAnimMove(!session.animMove)}
          title="Seret badan karakter atau kuda terpilih. Esc untuk kembali ke sendi.">
          Move
        </Btn>
        <Btn
          active={session.animAutoKey}
          onClick={() => session.setAnimAutoKey(!session.animAutoKey)}
          title="Auto-key: nyala = setiap perubahan langsung jadi key di playhead. Mati = pratinjau, tekan I untuk menyimpan."
        >
          <span className="h-[8px] w-[8px] rounded-full bg-current" />
          Auto-key
        </Btn>
        <Btn onClick={() => session.keyAnimControl(actorId, session.animControl)} title="Simpan key di playhead untuk sendi terpilih, atau semua sendi yang sudah dianimasikan (I)">
          <IconKey width={10} height={10} />
          Key
        </Btn>
        <div className="flex-1" />
      </div>

      {session.animMove && (
        <div className="mx-2 mb-2 space-y-1.5 rounded border border-[#4772B3] bg-[#2E3644] p-2">
          <BlenderCheck label="Gerak prosedural" checked={session.animProcedural}
            onChange={(on) => session.setAnimMove(true, on)} />
          {pair?.riderId && (
            <p className="text-[11px] font-medium text-[#BBD8FF]">
              {st.horses?.find((h) => h.id === pair.horseId)?.name || pair.horseId} + {st.actors.find((a) => a.id === pair.riderId)?.name || pair.riderId}
            </p>
          )}
          {pair ? (
            <Segmented<HorsePace> value={session.animHorsePace} onChange={(pace) => session.setAnimMove(true, true, undefined, pace)}
              items={(Object.keys(HORSE_PACES) as HorsePace[]).map((id) => ({ id, label: HORSE_PACES[id].label }))} />
          ) : session.animProcedural && (
            <Segmented value={session.animMovePace} onChange={(pace) => session.setAnimMove(true, true, pace)}
              items={[{ id: 'walk', label: 'Jalan' }, { id: 'run', label: 'Lari' }]} />
          )}
          <p className="text-[11px] leading-snug text-[#CFD8E6]">
            {pair?.riderId
              ? 'Seret kuda atau penunggang. Lepas untuk menyimpan dua take tertaut dari frame ini dan mengganti gerak yang bertumpuk. Ctrl+Z membatalkan keduanya.'
              : session.animProcedural
              ? 'Seret badan di viewport. Lepas untuk menyimpan take dari frame ini dan mengganti gerak yang bertumpuk. Ctrl+Z untuk membatalkan.'
              : 'Seret badan untuk bergerak bebas, atau tarik panah Y untuk naik dan turun. Ikuti pengaturan Auto-key.'}
          </p>
        </div>
      )}

      <TabBar<MainTab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'pose', label: 'Pose' },
          { id: 'take', label: 'Take', badge: nTakes },
          { id: 'layer', label: 'Layer', badge: nLayers > 1 ? nLayers : undefined },
          { id: 'library', label: 'Pustaka' },
          { id: 'opsi', label: 'Opsi' },
        ]}
      />

      {session.animPreview?.actorId === actorId && (
        <div className="px-[10px] pt-[6px]">
          <InfoLabel tone="warn">Pratinjau belum di-key. Tekan I untuk menyimpan, atau pindah frame untuk membatalkan.</InfoLabel>
        </div>
      )}
      {session.animNotice && (
        <div className="px-[10px] pt-[6px]">
          <InfoLabel tone="warn">{session.animNotice}</InfoLabel>
        </div>
      )}

      {tab === 'pose' && (
        <div className="space-y-2 p-2">
          <AnomalySection session={session} stage={stage} actorId={actorId} />
          <Segmented
            value={cat.id}
            onChange={(id) => {
              ui.cat[rig] = id;
              const first = cats.find((c) => c.id === id)?.controls[0] ?? null;
              session.selectAnimControl(first);
              force((n) => n + 1);
            }}
            items={cats.map((c) => ({ id: c.id, label: c.label, dot: c.controls.some(ctlKeyedAt) }))}
          />
          {cat.controls.map((cid) => {
            const d = controlDef(rig, cid);
            return d ? <ControlGroup key={cid} session={session} stage={stage} actorId={actorId} rig={rig} def={d} keyedHere={ctlKeyedAt(cid)} /> : null;
          })}
          <InterpRow
            session={session}
            cur={currentInterp(session, actorId, ctl ? [ctl.id] : cat.controls)}
            label={session.animSelKeys.length > 1 ? `Interpolasi ${session.animSelKeys.length} key terpilih` : `Interpolasi key di frame ${f}`}
          />
        </div>
      )}

      {tab === 'take' && (
        <div className="pb-2">
          <TakeSection session={session} stage={stage} actorId={actorId} rig={rig} />
          {rig === 'human' && <ImportFilmSection session={session} stage={stage} actorId={actorId} />}
        </div>
      )}

      {tab === 'layer' && <LayerSection session={session} actorId={actorId} />}

      {tab === 'library' && <PoseLibSection session={session} stage={stage} actorId={actorId} rig={rig} />}

      {tab === 'opsi' && (
        <div className="pb-2">
          <ViewSection session={session} />
          <BlenderSection title="Edit lokal">
            <BlenderScrub label="Jangkauan edit" value={session.animEditFalloff} min={0} max={120} step={1} digits={0} unit=" f" onChange={(v) => session.setAnimEditFalloff(v)} />
            <div className="text-[10.5px] leading-snug text-[#9A9A9A]">
              Key baru memudar kembali ke animasi lama sejauh ini (key penahan ○ di kiri/kanan). 0 = berlaku ke seluruh timeline.
            </div>
          </BlenderSection>
          <BlenderSection title="Pintasan keyboard" defaultOpen={false}>
            <div className="space-y-0.5 text-[10.5px] text-[#BDBDBD]">
              <div><b>I</b> key sendi terpilih di playhead</div>
              <div><b>Delete</b> hapus key terpilih / key sendi di playhead</div>
              <div><b>Shift+J / Shift+K</b> key sebelumnya / berikutnya</div>
              <div><b>F</b> fokus kamera ke aktor</div>
              <div><b>O</b> onion skin</div>
              <div><b>Ctrl+C / Ctrl+V / Ctrl+Shift+V</b> salin / tempel / tempel cermin pose</div>
              <div><b>F9</b> (Playtest) rekam take</div>
              <div><b>B</b> bake take terpilih</div>
              <div><b>Esc</b> lepas sendi, lalu lepas aktor</div>
            </div>
          </BlenderSection>
          {hasAnim && (
            <div className="px-2 pt-1">
              <Btn
                variant="danger"
                className="w-full"
                onClick={() => {
                  if (window.confirm(`Hapus SEMUA keyframe animasi ${name}? Aktor kembali ke gerak bawaan. (Bisa di-undo dengan Ctrl+Z)`)) session.clearAnimTrack(actorId);
                }}
              >
                <IconTrash width={12} height={12} />
                Hapus semua animasi {name}
              </Btn>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Satu sendi: judul (klik = pilih & tampilkan gizmo), key/reset, lalu slider untuk SETIAP kanalnya. */
function ControlGroup({
  session,
  stage,
  actorId,
  rig,
  def,
  keyedHere,
}: {
  session: RigmoSession;
  stage: RigmoStage;
  actorId: string;
  rig: 'human' | 'horse';
  def: AnimControlDef;
  keyedHere: boolean;
}) {
  const vals = session.animValues(actorId);
  const on = session.animControl === def.id;
  const angles = stage.animEditor.jointAngles(actorId);
  const limits = stage.animEditor.jointRanges(actorId);
  const title = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (on && !session.animMove) title.current?.scrollIntoView({ block: 'nearest' });
  }, [on, session.animMove]);
  return (
    <div className={`rounded-[5px] border ${on ? 'border-[#4C8DF6]/70 bg-[#2E3644]' : 'border-[#2A2A2A] bg-[#363636]'}`}>
      <div ref={title} className="flex h-[28px] scroll-mb-[72px] items-center gap-1 pl-2 pr-1">
        <button
          type="button"
          onClick={() => session.selectAnimControl(on ? null : def.id)}
          title={on ? 'Sendi terpilih (gizmo tampil di viewport). Klik untuk melepas.' : 'Pilih sendi ini (tampilkan gizmo di viewport)'}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left"
        >
          <span className={`h-[7px] w-[7px] shrink-0 rotate-45 ${keyedHere ? 'bg-[#FFAF29]' : 'border border-[#7A7A7A]'}`} />
          <span className={`truncate text-[11.5px] font-medium ${on ? 'text-white' : 'text-[#E0E0E0]'}`}>{def.label}</span>
        </button>
        <button type="button" title={`Key ${def.label} di playhead`} onClick={() => session.keyAnimControl(actorId, def.id)} className={iconBtn}>
          <IconKey width={10} height={10} />
        </button>
        <button type="button" title={`Reset ${def.label} ke gerak bawaan (offset 0) di playhead`} onClick={() => session.resetAnimControl(actorId, def.id)} className={iconBtn}>
          <IconReset width={13} height={13} />
        </button>
      </div>
      <div className="space-y-0.5 px-2 pb-2">
        {def.channels.map((c) => {
          const id = chKey(def.id, c.id);
          const v = vals[id] ?? 0;
          const deg = c.unit === 'deg';
          const ang = angles?.[id];
          const bounds = limits?.[id] ?? c.lim;
          return (
            <div key={id}>
            <BlenderScrub
              label={shortLabel(c.label)}
              stacked
              value={+(deg ? v : v * 100).toFixed(1)}
              min={bounds?.[0] ?? -1e6}
              max={bounds?.[1] ?? 1e6}
              unbounded={!bounds}
              range={bounds ? undefined : channelRange(def.id, c.id, deg)}
              perPx={deg ? 0.5 : 0.25}
              step={0.1}
              digits={1}
              unit={deg ? '°' : ' cm'}
              axis={c.axis}
              keyed={session.animHasKey(actorId, id)}
              onToggleKey={() => session.toggleAnimChannelKey(actorId, id)}
              onDragStart={() => {
                session.pushUndoSnapshot();
                if (session.animControl !== def.id) session.selectAnimControl(def.id);
              }}
              onChange={(nv) => session.setAnimValues(actorId, { [id]: deg ? nv : nv / 100 })}
            />
            {c.lim && (
              <div className="flex justify-between px-[2px] pt-[1px] text-[10px] leading-[13px] text-[#9E9E9E]" data-joint-limit={id}>
                <span>{ang !== undefined ? `Sudut sendi ${ang.toFixed(0)}°` : 'Putaran tambahan'}</span>
                <span>
                  batas {c.lim[0]}° s/d {c.lim[1]}°
                </span>
              </div>
            )}
            </div>
          );
        })}
        {rig === 'human' && /^(hand|foot)_[LR]$/.test(def.id) && (
          <ContactRow session={session} stage={stage} actorId={actorId} control={def.id as ContactControl} />
        )}
      </div>
    </div>
  );
}

/** "Geser X (kiri/kanan)" → "Kiri / kanan" dsb. agar muat di kolom label. */
function shortLabel(l: string) {
  const m = /^(Geser|Putar) [XYZ] \((.+)\)$/.exec(l);
  if (m) return m[2].charAt(0).toUpperCase() + m[2].slice(1).replace('/', ' / ');
  return l;
}

function currentInterp(session: RigmoSession, actorId: string, controls: string[]): AnimInterp | null {
  const tr = session.animTrack(actorId);
  if (!tr) return null;
  const sk = session.animSelKeys.find((x) => x.actorId === actorId);
  if (sk && sk.control !== '__pose') {
    for (const l of layersOf(tr)) {
      for (const id in l.ch) {
        if (sk.control && !id.startsWith(sk.control + '.')) continue;
        const k = l.ch[id].find((x) => x.f === sk.frame);
        if (k) return k.i ?? 'auto';
      }
    }
  }
  const lch = layerCh(tr, session.activeLayer(tr));
  for (const id in lch) {
    if (!controls.some((c) => id.startsWith(c + '.'))) continue;
    const k = lch[id].find((x) => x.f === session.frame && !x.pin);
    if (k) return k.i ?? 'auto';
  }
  return null;
}

/** Take rekaman Playtest: pasang di playhead, daftar take terpasang, bake. */
function TakeSection({
  session,
  stage,
  actorId,
  rig,
}: {
  session: RigmoSession;
  stage: RigmoStage;
  actorId: string;
  rig: 'human' | 'horse';
}) {
  const [align, setAlign] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const horses = session.project.aiStage.horses ?? [];
  const [linkHorse, setLinkHorse] = useState<string>(horses[0]?.id ?? '');
  useEffect(() => {
    void session.loadTakeLibrary();
  }, [session]);
  const lib = session.takeLibrary.filter((t) => (rig === 'human' ? t.hasHuman : t.hasHorse));
  const tr = session.animTrack(actorId);
  const placed = tr?.takes ?? [];
  const poseCount = tr?.poseKeys?.length ?? 0;
  const sel = session.animSelTake;

  return (
    <BlenderSection title={`Take Rekaman (${placed.length} terpasang · ${poseCount} pose key)`}>
      {placed.map((t) => {
        const on = sel?.takeId === t.id;
        return (
          <div
            key={t.id}
            onClick={() => session.selectTake({ actorId, takeId: t.id })}
            className={`flex h-[24px] cursor-pointer items-center gap-1.5 rounded-[3px] px-1.5 text-[10.5px] ${
              on ? 'bg-[#6A4A1E] text-white' : 'bg-[#4A4033] text-[#F0E0C0] hover:bg-[#574B3B]'
            }`}
          >
            <span className="min-w-0 flex-1 truncate">
              {t.link ? '(+kuda) ' : ''}
              {t.name}
            </span>
            <span className="font-mono text-[9.5px] opacity-80">
              f{t.f0}–{takeEnd(t)}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                session.bakeTake(actorId, t.id);
              }}
              title="Bake jadi pose key (B)"
              className="cursor-pointer rounded-[2px] bg-[#C27A2C] px-1.5 text-[10px] text-white hover:bg-[#D88B37]"
            >
              Bake
            </button>
          </div>
        );
      })}
      {placed.length > 0 && (
        <BlenderScrub
          label="Toleransi bake"
          value={session.animBakeTolCm}
          min={0.2}
          max={10}
          step={0.1}
          digits={1}
          unit=" cm"
          onChange={(v) => session.setAnimBakeTol(v)}
        />
      )}

      <div className="pt-1 text-[10.5px] text-[#A8A8A8]">
        Pasang di <b className="text-[#E6E6E6]">f{session.frame}</b> (playhead). Rekam take baru di Playtest dengan F9.
      </div>
      <BlenderCheck label="Sejajarkan ke posisi & arah aktor sekarang" checked={align} onChange={setAlign} />
      {rig === 'human' && horses.length > 0 && (
        <div className="flex items-center gap-1.5 text-[10.5px] text-[#BDBDBD]">
          <span className="shrink-0">Take berkuda → kuda ikut:</span>
          <div className="min-w-0 flex-1">
            <BlenderSelect
              value={linkHorse}
              onChange={setLinkHorse}
              items={[{ id: '', label: '(tidak)' }, ...horses.map((h) => ({ id: h.id, label: h.name }))]}
            />
          </div>
        </div>
      )}
      <div className="max-h-[180px] space-y-0.5 overflow-y-auto">
        {lib.length === 0 && <div className="text-[10.5px] text-[#7E7E7E]">Library take kosong.</div>}
        {lib.map((t) => (
          <div key={t.id} className="flex h-[22px] items-center gap-1.5 rounded-[3px] bg-[#545454] px-1.5 text-[10.5px]">
            <span className="flex w-[30px] shrink-0 items-center gap-0.5 text-[#CFCFCF]">
              {t.hasHuman && <IconHuman width={12} height={12} />}
              {t.hasHorse && <IconHorse width={12} height={12} />}
            </span>
            <span className="min-w-0 flex-1 truncate">{t.name}</span>
            {t.trainDriven && (
              <span className="rounded-[2px] bg-[#4A3E22] px-1 text-[9px] text-[#F1CB88]" title="Direkam sambil mengemudikan kereta: dipasang di posisi aslinya dan gerak kereta ikut jadi key">
                kereta
              </span>
            )}
            <span className="font-mono text-[9.5px] text-[#CFCFCF]">{(t.n / 24).toFixed(1)}s</span>
            <button
              type="button"
              disabled={busy === t.id}
              onClick={async () => {
                setBusy(t.id);
                await stage.placeTakeOnActor(actorId, t.id, {
                  align,
                  linkHorseId: rig === 'human' && t.mounted && t.hasHorse ? linkHorse || null : null,
                });
                setBusy(null);
              }}
              className="cursor-pointer rounded-[2px] bg-[#4772B3] px-1.5 text-[10px] text-white hover:bg-[#5583C6] disabled:opacity-50"
            >
              Pasang
            </button>
          </div>
        ))}
      </div>
    </BlenderSection>
  );
}

const btn = 'h-[20px] cursor-pointer rounded-[3px] px-1.5 text-[10px]';

/** Layer additive: aktif (tujuan edit), mute, solo, bobot, gabung ke bawah, hapus. */
function LayerSection({ session, actorId }: { session: RigmoSession; actorId: string }) {
  const tr = session.animTrack(actorId);
  const ls = tr ? layersOf(tr) : [{ id: BASE_LAYER, name: 'Edit', ch: {}, muted: false, solo: false, weight: 1 }];
  const active = tr ? session.activeLayer(tr) : BASE_LAYER;
  return (
    <BlenderSection
      title={`Layer (${ls.length})`}
      rightSlot={
        <button
          type="button"
          onClick={() => session.addAnimLayer(actorId)}
          title="Layer baru di atas. Edit di sini tidak merusak layer di bawahnya"
          className={`${btn} bg-[#545454] hover:bg-[#656565]`}
        >
          + Layer
        </button>
      }
    >
      {[...ls].reverse().map((l) => {
        const on = l.id === active;
        const nKeys = Object.values(l.ch).reduce((a, k) => a + k.filter((x) => !x.pin).length, 0);
        return (
          <div key={l.id} className={`space-y-1 rounded-[3px] p-1 ${on ? 'bg-[#2F4366]' : 'bg-[#353535]'}`}>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => session.setAnimLayer(l.id)}
                title="Jadikan tujuan edit"
                className={`h-[14px] w-[14px] shrink-0 cursor-pointer rounded-full border ${on ? 'border-[#9DC0FF] bg-[#4772B3]' : 'border-[#8A8A8A]'}`}
              />
              <input
                value={l.name}
                onChange={(e) => session.setAnimLayerProps(actorId, l.id, { name: e.target.value }, false)}
                className="h-[20px] min-w-0 flex-1 rounded-[2px] bg-[#1E1E1E] px-1 text-[10.5px] outline-none focus:ring-1 focus:ring-[#4772B3]"
              />
              <span className="font-mono text-[9px] text-[#9A9A9A]">{nKeys}k</span>
              <button
                type="button"
                onClick={() => session.setAnimLayerProps(actorId, l.id, { muted: !l.muted })}
                title="Mute"
                className={`${btn} ${l.muted ? 'bg-[#8A3A3A] text-white' : 'bg-[#545454]'}`}
              >
                M
              </button>
              <button
                type="button"
                onClick={() => session.setAnimLayerProps(actorId, l.id, { solo: !l.solo })}
                title="Solo"
                className={`${btn} ${l.solo ? 'bg-[#B5952C] text-black' : 'bg-[#545454]'}`}
              >
                S
              </button>
              {l.id !== BASE_LAYER && (
                <>
                  <button
                    type="button"
                    onClick={() => session.mergeAnimLayerDown(actorId, l.id)}
                    title="Gabungkan ke layer Edit (hasil tetap sama)"
                    className={`${btn} bg-[#545454] hover:bg-[#656565]`}
                  >
                    <IconMergeDown width={11} height={11} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Hapus layer "${l.name}"? (Bisa di-undo)`)) session.deleteAnimLayer(actorId, l.id);
                    }}
                    title="Hapus layer"
                    className={`${btn} bg-[#4A2A2A] text-[#F0C2C2] hover:bg-[#5A3030]`}
                  >
                    <IconTrash width={11} height={11} />
                  </button>
                </>
              )}
            </div>
            <BlenderScrub
              label="Bobot"
              value={Math.round(l.weight * 100)}
              min={0}
              max={100}
              step={1}
              digits={0}
              unit="%"
              onDragStart={() => session.pushUndoSnapshot()}
              onChange={(v) => session.setAnimLayerProps(actorId, l.id, { weight: v / 100 }, false)}
            />
          </div>
        );
      })}
    </BlenderSection>
  );
}

/** Kontak tangan/kaki: kunci ke dunia / kuda mulai playhead, lepas, atur transisi. */
function ContactRow({ session, stage, actorId, control }: { session: RigmoSession; stage: RigmoStage; actorId: string; control: ContactControl }) {
  const c = session.contactAt(actorId, control);
  const all = (session.animTrack(actorId)?.contacts ?? []).filter((x) => x.control === control);
  const isFoot = control.startsWith('foot');
  return (
    <div className="space-y-1 rounded-[3px] bg-[#2E3A4A] p-1.5">
      <div className="text-[10.5px] text-[#BFD3F0]">
        Kontak {isFoot ? 'kaki' : 'tangan'} {c ? `: terkunci ke ${c.space === 'world' ? 'dunia' : 'kuda'} (f${c.f0}–${c.f1})` : ': bebas'}
      </div>
      {!c ? (
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => stage.addAnimContactAtPlayhead(actorId, control, 'world')}
            title={isFoot ? 'Kaki menapak di titik ini (tidak meluncur) mulai playhead' : 'Tangan menempel di titik dunia ini mulai playhead'}
            className={`${btn} flex-1 bg-[#3B5D8F] text-white hover:bg-[#4A70AA]`}
          >
            Kunci ke dunia
          </button>
          <button
            type="button"
            onClick={() => stage.addAnimContactAtPlayhead(actorId, control, 'horse')}
            title="Menempel ke badan kuda (tali kekang / pelana / sanggurdi), ikut saat kuda bergerak atau diedit"
            className={`${btn} flex-1 bg-[#3B6B4F] text-white hover:bg-[#4A8060]`}
          >
            Kunci ke kuda
          </button>
        </div>
      ) : (
        <>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => session.releaseAnimContact(actorId, c.id)}
              title="Kontak berakhir di playhead"
              className={`${btn} flex-1 bg-[#545454] hover:bg-[#656565]`}
            >
              Lepas di f{session.frame}
            </button>
            <button
              type="button"
              onClick={() => session.deleteAnimContact(actorId, c.id)}
              className={`${btn} bg-[#4A2A2A] text-[#F0C2C2] hover:bg-[#5A3030]`}
            >
              Hapus kontak
            </button>
          </div>
          <BlenderScrub
            label="Transisi masuk/keluar"
            value={c.blend ?? 4}
            min={0}
            max={24}
            step={1}
            digits={0}
            unit=" f"
            onDragStart={() => session.pushUndoSnapshot()}
            onChange={(v) => session.setAnimContactProps(actorId, c.id, { blend: Math.round(v) }, false)}
          />
        </>
      )}
      {all.length > (c ? 1 : 0) && <div className="text-[9.5px] text-[#8FA3C0]">{all.length} kontak di kontrol ini (lihat bar biru di timeline)</div>}
    </div>
  );
}

/** Anomali pose (tembus tanah/kuda, ROM, snap, nyilang) di playhead + lompat ke berikutnya. */
function AnomalySection({ session, stage, actorId }: { session: RigmoSession; stage: RigmoStage; actorId: string }) {
  if (session.animRigOf(actorId) !== 'human') return null;
  const map = stage.animEditor.issuesOf(actorId);
  const here = map.get(session.frame) ?? [];
  const frames = [...map.keys()].sort((a, b) => a - b);
  const crit = frames.filter((f) => map.get(f)!.some((x) => x.sev === 'CRITICAL')).length;
  if (!frames.length) {
    return <InfoLabel>Pose aman: tidak ada anomali di frame yang sudah diperiksa.</InfoLabel>;
  }
  const next = frames.find((f) => f > session.frame) ?? frames[0];
  return (
    <div className="flex flex-col gap-[2px]">
      <div className="flex items-center justify-between gap-2">
        <InfoLabel tone="warn">
          Anomali di {frames.length} frame ({crit} kritis)
        </InfoLabel>
        <Btn
          onClick={() => {
            session.seek(next);
            const first = map.get(next)?.[0];
            if (first) session.selectAnimControl(first.control);
          }}
          title="Lompat ke frame beranomali berikutnya dan pilih kontrol yang memperbaikinya"
        >
          Ke frame {next}
        </Btn>
      </div>
      {here.map((x, i) => (
        <div
          key={i}
          onClick={() => session.selectAnimControl(x.control)}
          className="flex h-[20px] cursor-pointer items-center gap-[6px] rounded-[3px] px-[6px] text-[11px] text-[#E6E6E6] hover:bg-[#4772B3]"
          title="Klik: pilih kontrol yang memperbaikinya"
        >
          <span className={`h-[6px] w-[6px] shrink-0 rounded-full ${x.sev === 'CRITICAL' ? 'bg-[#E5484D]' : 'bg-[#E6A23C]'}`} />
          <span className="truncate">{x.msg}</span>
        </div>
      ))}
    </div>
  );
}

/** Onion skin. */
function ViewSection({ session }: { session: RigmoSession }) {
  const o = session.animOnion;
  return (
    <BlenderSection title="Onion Skin" defaultOpen={o.on}>
      <BlenderCheck label="Tampilkan ghost pose (O)" checked={o.on} onChange={(v) => session.setAnimOnion({ on: v })} />
      <BlenderScrub label="Jumlah tiap sisi" value={o.count} min={1} max={5} step={1} digits={0} onChange={(v) => session.setAnimOnion({ count: Math.round(v) })} />
      <BlenderScrub label="Jarak (frame)" value={o.step} min={1} max={12} step={1} digits={0} onChange={(v) => session.setAnimOnion({ step: Math.round(v) })} />
      <div className="text-[10.5px] leading-snug text-[#9A9A9A]">
        Merah = sebelum, hijau = sesudah. Di rentang take/pose key ghost langsung tersedia. Di bagian procedural, ghost
        muncul setelah frame itu pernah tampil (scrub/play sekali).
      </div>
    </BlenderSection>
  );
}

/** Library pose: simpan pose sekarang, terapkan sebagai nilai kontrol atau pose key penuh, cermin kiri↔kanan. */
function PoseLibSection({ session, stage, actorId, rig }: { session: RigmoSession; stage: RigmoStage; actorId: string; rig: 'human' | 'horse' }) {
  const [name, setName] = useState('');
  useEffect(() => {
    void session.loadPoseLib();
  }, [session]);
  const list = session.poseLib.filter((p) => p.rig === rig);
  return (
    <BlenderSection title={`Pose Library (${list.length})`} defaultOpen={false}>
      <div className="flex gap-1">
        <input
          value={name}
          placeholder="Nama pose (mis. Tangan di topi)"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          className="h-[22px] min-w-0 flex-1 rounded-[3px] bg-[#1E1E1E] px-1.5 text-[10.5px] outline-none focus:ring-1 focus:ring-[#4772B3]"
        />
        <button
          type="button"
          onClick={() => {
            stage.savePoseToLib(actorId, name.trim() || `Pose f${session.frame}`);
            setName('');
          }}
          className={`${btn} h-[22px] bg-[#4772B3] text-white hover:bg-[#5583C6]`}
        >
          Simpan pose f{session.frame}
        </button>
      </div>
      <div className="flex gap-1">
        <button type="button" onClick={() => session.copyAnimPose(actorId)} className={`${btn} flex-1 bg-[#545454] hover:bg-[#656565]`}>
          Salin {session.animControl ? 'kontrol' : 'pose'} (Ctrl+C)
        </button>
        <button type="button" disabled={!session.animClipboard} onClick={() => session.pasteAnimPose(actorId)} className={`${btn} flex-1 bg-[#545454] hover:bg-[#656565] disabled:opacity-40`}>
          Tempel
        </button>
        <button type="button" disabled={!session.animClipboard} onClick={() => session.pasteAnimPose(actorId, true)} className={`${btn} flex-1 bg-[#545454] hover:bg-[#656565] disabled:opacity-40`}>
          Tempel cermin
        </button>
      </div>
      <div className="max-h-[200px] space-y-0.5 overflow-y-auto">
        {list.length === 0 && <div className="text-[10.5px] text-[#7E7E7E]">Belum ada pose tersimpan.</div>}
        {list.map((p) => (
          <div key={p.id} className="flex h-[22px] items-center gap-1 rounded-[3px] bg-[#545454] px-1.5 text-[10.5px]">
            <span className="min-w-0 flex-1 truncate" title={p.name}>
              {p.name}
            </span>
            <button type="button" title="Terapkan sebagai nilai kontrol (offset) di playhead" onClick={() => session.applyPoseValues(actorId, p.values)} className={`${btn} bg-[#3D3D3D] hover:bg-[#4A4A4A]`}>
              Kontrol
            </button>
            <button type="button" title="Kontrol, dicerminkan kiri↔kanan" onClick={() => session.applyPoseValues(actorId, p.values, true)} className={`${btn} bg-[#3D3D3D] hover:bg-[#4A4A4A]`}>
              <IconMirror width={11} height={11} />
            </button>
            {p.full && rig === 'human' && (
              <>
                <button type="button" title="Pose penuh sebagai pose key di playhead (disejajarkan ke aktor)" onClick={() => stage.applyLibPoseFull(actorId, p.id, false)} className={`${btn} bg-[#6A4A1E] text-white hover:bg-[#7E5A26]`}>
                  Penuh
                </button>
                <button type="button" title="Pose penuh, dicerminkan" onClick={() => stage.applyLibPoseFull(actorId, p.id, true)} className={`${btn} bg-[#6A4A1E] text-white hover:bg-[#7E5A26]`}>
                  <IconMirror width={11} height={11} />
                </button>
              </>
            )}
            <button type="button" title="Hapus dari library" onClick={() => session.removePose(p.id)} className={`${btn} text-[#C9A0A0] hover:bg-[#4A2A2A]`}>
              <IconTrash width={11} height={11} />
            </button>
          </div>
        ))}
      </div>
    </BlenderSection>
  );
}

/** Import pose film (sim / film set yang di-bake di kode, mis. Last Bloom) jadi take → pose key yang bisa diedit. */
function ImportFilmSection({ session, stage, actorId }: { session: RigmoSession; stage: RigmoStage; actorId: string }) {
  const p = session.project;
  const horses = p.aiStage.horses ?? [];
  const [range, setRange] = useState<[number, number]>([p.workArea[0], p.workArea[1]]);
  const [horse, setHorse] = useState<string>(horses[0]?.id ?? '');
  const [bake, setBake] = useState(true);
  const [busy, setBusy] = useState(false);
  const prog = stage.captureProgress;
  return (
    <BlenderSection title="Import Pose Film ke Timeline" defaultOpen={false}>
      <div className="text-[10.5px] leading-snug text-[#A8A8A8]">
        Ambil gerak yang sekarang dibuat kode / simulasi (mis. Last Bloom) jadi pose key milikmu. Setelah itu gerak ini
        sepenuhnya bisa kamu edit, dan kode tidak lagi menentukannya.
      </div>
      <div className="grid grid-cols-2 gap-1">
        <BlenderScrub label="Dari f" value={range[0]} min={0} max={p.duration} step={1} digits={0} onChange={(v) => setRange([Math.round(v), Math.max(Math.round(v), range[1])])} />
        <BlenderScrub label="Sampai f" value={range[1]} min={0} max={p.duration} step={1} digits={0} onChange={(v) => setRange([Math.min(range[0], Math.round(v)), Math.round(v)])} />
      </div>
      {horses.length > 0 && (
        <div className="flex items-center gap-1.5 text-[10.5px] text-[#BDBDBD]">
          <span className="shrink-0">Kuda ikut:</span>
          <div className="min-w-0 flex-1">
            <BlenderSelect
              value={horse}
              onChange={setHorse}
              items={[{ id: '', label: '(tidak)' }, ...horses.map((h) => ({ id: h.id, label: h.name }))]}
            />
          </div>
        </div>
      )}
      <BlenderCheck label="Langsung bake jadi pose key" checked={bake} onChange={setBake} />
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await stage.importFilmPoses(actorId, horse || null, range[0], range[1], bake);
          setBusy(false);
        }}
        className={`${btn} h-[24px] w-full bg-[#C27A2C] text-white hover:bg-[#D88B37] disabled:opacity-60`}
      >
        {busy && prog ? `Mengambil pose… ${prog.done}/${prog.total}` : `Import f${range[0]}–f${range[1]}`}
      </button>
    </BlenderSection>
  );
}

/** Pilihan interpolasi untuk key di playhead / key terpilih. */
export function InterpRow({ session, cur, label = 'Interpolasi key ini:' }: { session: RigmoSession; cur: AnimInterp | null; label?: string }) {
  return (
    <div className="pt-1">
      <div className="pb-1 text-[10.5px] text-[#A8A8A8]">{label}</div>
      <div className="flex flex-wrap items-center gap-1">
        {ANIM_INTERPS.map((m) => (
          <button
            key={m}
            type="button"
            disabled={!cur}
            onClick={() => session.setAnimInterp(m)}
            title={ANIM_INTERP_LABEL[m].hint}
            className={`flex h-[22px] cursor-pointer items-center gap-1 rounded-[3px] px-1.5 text-[10px] disabled:cursor-default disabled:opacity-40 ${
              cur === m ? 'bg-[#4772B3] text-white' : 'bg-[#545454] text-[#E6E6E6] hover:bg-[#656565]'
            }`}
          >
            <InterpGlyph mode={m} />
            {ANIM_INTERP_LABEL[m].label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Ikon kecil bentuk kurva. */
function InterpGlyph({ mode }: { mode: AnimInterp }) {
  const N = 12;
  const f = (t: number) =>
    mode === 'linear' ? t
    : mode === 'step' ? (t < 1 ? 0 : 1)
    : mode === 'easeOut' ? 1 - (1 - t) ** 3
    : mode === 'easeInOut' ? (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
    : t * t * (3 - 2 * t);
  const pts = mode === 'step' ? '1,11 13,11 13,1' : Array.from({ length: N + 1 }, (_, i) => `${1 + i},${11 - f(i / N) * 10}`).join(' ');
  return (
    <svg width="14" height="12" viewBox="0 0 14 12" className="shrink-0">
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

/** Rentang slider per kanal (derajat atau cm). Field angka di atasnya tetap bisa melewati rentang ini. */
export function channelRange(control: string, ch: string, deg: boolean): number {
  if (deg) {
    if (control === 'root' && ch === 'ry') return 180;
    if (ch === 'sw') return 90;
    if (ch === 'pitch') return 60;
    if (control === 'tail' || control === 'ears') return 60;
    return 90;
  }
  if (control === 'root') return 300;
  if (control === 'hips' || control === 'body') return 40;
  return 80;
}
