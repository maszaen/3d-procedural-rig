/**
 * SceneRecControls.tsx — Tombol rekam di bar transport Studio, meniru tombol Auto Keying Blender:
 * tombol bulat ● (+ label) bergabung dengan tombol chevron ⌄ yang membuka popover opsi.
 *
 * Alur: atur playhead → klik ● Rekam → menu "Rekam siapa?" (klik subjek = langsung mulai, seperti item menu
 * Blender) → hitung mundur → mainkan subjek dengan kontrol Playtest → F9 selesai → take terpasang di frame mulai.
 */
import { useEffect, useRef, useState } from 'react';
import type { RigmoSession, SceneRecOptions, SceneRecSubject } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { BlenderPopover, BlenderPropRow, BlenderScrub, MenuItem, MenuLabel, MenuSep, Segmented } from './BlenderWidgets';
import { IconHorse, IconHuman, IconTrain } from './BlenderIcons';

const KIND_ICON = { actor: IconHuman, horse: IconHorse, train: IconTrain } as const;
const KIND_GROUP: Array<{ kind: SceneRecSubject['kind']; label: string }> = [
  { kind: 'actor', label: 'Karakter' },
  { kind: 'horse', label: 'Kuda' },
  { kind: 'train', label: 'Kendaraan' },
];

/** Select menu Blender (latar gelap #282828 + chevron), membuka daftar pilihan bergaya menu. */
function BlenderSelect<T extends string>({
  value,
  items,
  onChange,
}: {
  value: T;
  items: Array<{ id: T; label: string; title?: string }>;
  onChange: (id: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, [open]);
  const cur = items.find((x) => x.id === value);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        title={cur?.title}
        onClick={() => setOpen((v) => !v)}
        className={`flex h-[20px] w-full cursor-pointer items-center gap-2 rounded-[4px] pl-[8px] pr-[6px] text-left text-[11px] text-[#E6E6E6] ${
          open ? 'bg-[#4772B3] text-white' : 'bg-[#282828] hover:bg-[#323232]'
        }`}
      >
        <span className="min-w-0 flex-1 truncate">{cur?.label}</span>
        <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true" className="shrink-0">
          <path d="M1.2 2.6L4 5.4L6.8 2.6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-[22px] z-[70] rounded-[6px] bg-[#181818] p-[3px] shadow-[0_4px_16px_rgba(0,0,0,0.5)]">
          {items.map((it) => (
            <MenuItem
              key={it.id}
              label={it.label}
              title={it.title}
              icon={
                it.id === value ? (
                  <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                    <path d="M2.4 6.3L4.9 8.7L9.7 3.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : null
              }
              onClick={() => {
                onChange(it.id);
                setOpen(false);
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function OptionsPanel({ session }: { session: RigmoSession }) {
  const o = session.sceneRecOpts;
  const set = (p: Partial<SceneRecOptions>) => session.setSceneRecOpts(p);
  const presetCountdown = [0, 3, 5, 10].includes(o.countdownSec) ? String(o.countdownSec) : '';
  return (
    <div className="flex w-[318px] flex-col gap-[4px] p-[10px]">
      <div className="mb-[2px] text-[11px] text-[#E6E6E6]">Rekam di Scene</div>
      <BlenderPropRow label="Hitung mundur" alignTop>
        <div className="flex flex-col gap-[4px]">
          <Segmented
            items={[
              { id: '0', label: '0', title: 'Langsung (tanpa hitung mundur)' },
              { id: '3', label: '3 dtk' },
              { id: '5', label: '5 dtk' },
              { id: '10', label: '10 dtk' },
            ]}
            value={presetCountdown as '0'}
            onChange={(v) => set({ countdownSec: Number(v) })}
          />
          <BlenderScrub
            label="Detik"
            title="Hitung mundur sebelum rekam mulai (0–30 detik)"
            value={o.countdownSec}
            min={0}
            max={30}
            step={1}
            digits={0}
            unit=" dtk"
            resetTo={5}
            onChange={(v) => set({ countdownSec: v })}
          />
        </div>
      </BlenderPropRow>
      <BlenderPropRow label="Mulai dari">
        <Segmented
          items={[
            { id: 'playhead', label: 'Playhead' },
            { id: 'shotStart', label: 'Awal shot' },
          ]}
          value={o.startFrom}
          onChange={(v) => set({ startFrom: v })}
        />
      </BlenderPropRow>
      <BlenderPropRow label="Berhenti">
        <BlenderSelect
          value={o.autoStop}
          items={[
            { id: 'none', label: 'Manual (F9)', title: 'Rekam sampai kamu menekan F9' },
            { id: 'shotEnd', label: 'Akhir shot', title: 'Berhenti otomatis di akhir shot aktif' },
            { id: 'workEnd', label: 'Akhir area kerja', title: 'Berhenti otomatis di akhir area kerja timeline' },
          ]}
          onChange={(v) => set({ autoStop: v })}
        />
      </BlenderPropRow>
      <BlenderPropRow label="Kamera">
        <Segmented
          items={[
            { id: 'follow', label: 'Ikuti subjek', title: 'Kamera orang ketiga di belakang subjek (seperti Playtest)' },
            { id: 'shot', label: 'Kamera shot', title: 'Tampilan kamera shot aktif; arah WASD tetap relatif ke belakang subjek' },
          ]}
          value={o.camera}
          onChange={(v) => set({ camera: v })}
        />
      </BlenderPropRow>
      <BlenderPropRow label="Pemeran lain">
        <Segmented
          items={[
            { id: 'play', label: 'Ikut main' },
            { id: 'hide', label: 'Sembunyikan' },
          ]}
          value={o.others}
          onChange={(v) => set({ others: v })}
        />
      </BlenderPropRow>
      <BlenderPropRow label="Sesudahnya">
        <BlenderSelect
          value={o.after}
          items={[
            {
              id: 'hold',
              label: 'Tahan pose terakhir',
              title: 'Subjek tetap di posisi & pose akhir rekaman. Kereta meneruskan kecepatan akhirnya (diam bila direkam sampai berhenti).',
            },
            { id: 'return', label: 'Kembali ke gerak lama', title: 'Blend kembali ke gerak sebelumnya (procedural / take lama)' },
          ]}
          onChange={(v) => set({ after: v })}
        />
      </BlenderPropRow>
      <BlenderPropRow label="Blend">
        <BlenderScrub
          label=""
          title="Panjang blend sambungan masuk/keluar (frame)"
          value={o.blend}
          min={0}
          max={24}
          step={1}
          digits={0}
          unit=" f"
          resetTo={8}
          onChange={(v) => set({ blend: v })}
        />
      </BlenderPropRow>
    </div>
  );
}

function SubjectMenu({ session, stage, onClose }: { session: RigmoSession; stage: RigmoStage; onClose: () => void }) {
  const subjects = session.sceneRecSubjects();
  const pick = session.sceneRecPick;
  const [hover, setHover] = useState<string | null>(null);
  const o = session.sceneRecOpts;
  const start = (id: string | null) => {
    const subj = subjects.find((x) => x.id === id);
    if (subj && stage.beginSceneRecording(subj)) onClose();
  };
  // Enter = mulai subjek yang disorot, panah atas/bawah = pindah sorotan (seperti menu Blender)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === 'Enter') return start(hover ?? pick);
      const ids = subjects.map((x) => x.id);
      const i = Math.max(0, ids.indexOf(hover ?? pick ?? ids[0]));
      const nx = ids[(i + (e.key === 'ArrowDown' ? 1 : ids.length - 1)) % ids.length];
      setHover(null);
      session.setSceneRecPick(nx);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });
  const startFrame = o.startFrom === 'shotStart' ? session.getActiveShotRange().startFrame : session.frame;
  return (
    <div className="flex w-[268px] flex-col p-[4px]" onPointerLeave={() => setHover(null)}>
      <div className="px-[8px] pb-[2px] pt-[3px] text-[11px] text-[#E6E6E6]">Rekam siapa?</div>
      <div className="px-[8px] pb-[3px] text-[10.5px] text-[#9E9E9E]">
        f{startFrame} · {o.countdownSec ? `hitung mundur ${o.countdownSec} dtk` : 'langsung'} ·{' '}
        {o.autoStop === 'none' ? 'berhenti F9' : o.autoStop === 'shotEnd' ? 'berhenti di akhir shot' : 'berhenti di akhir area kerja'}
      </div>
      {subjects.length === 0 && <div className="px-[8px] py-[4px] text-[11px] text-[#9E9E9E]">Scene ini belum punya pemeran.</div>}
      {KIND_GROUP.map((g) => {
        const list = subjects.filter((x) => x.kind === g.kind);
        if (!list.length) return null;
        const Ico = KIND_ICON[g.kind];
        return (
          <div key={g.kind}>
            <MenuSep />
            <MenuLabel>{g.label}</MenuLabel>
            {list.map((x) => (
              <div key={x.id} onPointerEnter={() => setHover(x.id)}>
                <MenuItem
                  icon={<Ico width={14} height={14} />}
                  label={x.name}
                  meta={stage.sceneRecMeta(x)}
                  active={(hover ?? pick) === x.id}
                  title={`Rekam ${x.name} mulai f${startFrame}`}
                  onClick={() => {
                    session.setSceneRecPick(x.id);
                    start(x.id);
                  }}
                />
              </div>
            ))}
          </div>
        );
      })}
      <MenuSep />
      <div className="px-[8px] pb-[2px] pt-[1px] text-[10.5px] text-[#9E9E9E]">Klik = mulai · Enter / F9 = yang disorot</div>
    </div>
  );
}

const RecDot = () => <span className="h-[9px] w-[9px] rounded-full bg-current" />;

/** Tombol rekam di bar transport (gaya tombol Auto Keying Blender + chevron popover). */
export function SceneRecButton({ session, stage }: { session: RigmoSession; stage: RigmoStage }) {
  const [optsOpen, setOptsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const rec = session.sceneRec;
  const pickerOpen = session.sceneRecPicker && !rec;

  useEffect(() => {
    if (!optsOpen && !pickerOpen) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current?.contains(e.target as Node)) return;
      setOptsOpen(false);
      if (session.sceneRecPicker) session.setSceneRecPicker(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Esc saat mengetik di field = batal ketik saja (popover tetap terbuka, seperti Blender)
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      setOptsOpen(false);
      if (session.sceneRecPicker) session.setSceneRecPicker(false);
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [optsOpen, pickerOpen, session]);

  const recording = !!rec;
  const on = recording || pickerOpen;
  return (
    <div ref={rootRef} className="relative flex items-center gap-px">
      <button
        type="button"
        data-scene-rec="main"
        onClick={() => {
          if (recording) {
            stage.finishSceneRecording();
            return;
          }
          setOptsOpen(false);
          session.setSceneRecPicker(!session.sceneRecPicker);
        }}
        title={recording ? 'Selesai merekam (F9)' : 'Rekam gerak langsung di scene: pilih subjek, hitung mundur, mainkan (F9)'}
        className={`flex h-[20px] cursor-pointer items-center gap-[6px] rounded-l-[4px] pl-[7px] pr-[8px] text-[11px] ${
          on ? 'bg-[#4772B3] text-white hover:bg-[#5281C6]' : 'bg-[#545454] text-[#E6E6E6] hover:bg-[#656565]'
        }`}
      >
        <RecDot />
        {recording ? 'Selesai (F9)' : 'Rekam'}
      </button>
      <button
        type="button"
        data-scene-rec="options"
        disabled={recording}
        onClick={() => {
          if (session.sceneRecPicker) session.setSceneRecPicker(false);
          setOptsOpen((v) => !v);
        }}
        title="Opsi rekam: hitung mundur, mulai dari, berhenti, kamera, pemeran lain"
        className={`flex h-[20px] w-[18px] cursor-pointer items-center justify-center rounded-r-[4px] disabled:cursor-default ${
          optsOpen ? 'bg-[#4772B3] text-white' : on ? 'bg-[#42608D] text-white' : 'bg-[#545454] text-[#E6E6E6] hover:bg-[#656565]'
        }`}
      >
        <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
          <path d="M1.2 2.6L4 5.4L6.8 2.6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {(pickerOpen || optsOpen) && (
        <div onPointerDown={(e) => e.stopPropagation()} className="absolute bottom-[29px] left-[-8px] z-[60]">
          <BlenderPopover arrowX={pickerOpen ? 40 : 84}>
            {pickerOpen ? <SubjectMenu session={session} stage={stage} onClose={() => session.setSceneRecPicker(false)} /> : <OptionsPanel session={session} />}
          </BlenderPopover>
        </div>
      )}
    </div>
  );
}
