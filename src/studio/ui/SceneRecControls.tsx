/**
 * SceneRecControls.tsx — Tombol "● Rekam" di bar transport Studio + panel pilih subjek + panel opsi rekam.
 *
 * Alur: atur playhead → klik Rekam → pilih siapa yang direkam (aktor / kuda / kereta) → Mulai (F9) →
 * hitung mundur → mainkan subjek dengan kontrol Playtest di dalam scene → F9 selesai → take terpasang di frame mulai.
 */
import { useEffect, useRef, useState } from 'react';
import type { RigmoSession, SceneRecOptions, SceneRecSubject } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { BlenderScrub, Btn, Segmented } from './BlenderWidgets';
import { IconChevronDown, IconHorse, IconHuman, IconRecord, IconStop, IconTrain } from './BlenderIcons';

const KIND_ICON = { actor: IconHuman, horse: IconHorse, train: IconTrain } as const;
const KIND_GROUP: Array<{ kind: SceneRecSubject['kind']; label: string }> = [
  { kind: 'actor', label: 'Karakter' },
  { kind: 'horse', label: 'Kuda' },
  { kind: 'train', label: 'Kendaraan' },
];

function OptRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10.5px] text-[#9A9A9A]">{label}</span>
      {children}
    </div>
  );
}

function OptionsPanel({ session }: { session: RigmoSession }) {
  const o = session.sceneRecOpts;
  const set = (p: Partial<SceneRecOptions>) => session.setSceneRecOpts(p);
  return (
    <div className="flex w-[300px] flex-col gap-2.5 p-3">
      <div className="text-[12px] font-medium text-[#EDEDED]">Opsi rekam</div>
      <OptRow label="Hitung mundur">
        <Segmented
          items={[
            { id: '0', label: 'Langsung' },
            { id: '3', label: '3 dtk' },
            { id: '5', label: '5 dtk' },
            { id: '10', label: '10 dtk' },
          ]}
          value={String(o.countdownSec) as '0'}
          onChange={(v) => set({ countdownSec: Number(v) })}
        />
        <BlenderScrub label="Atur sendiri" value={o.countdownSec} min={0} max={30} step={1} digits={0} unit={"\u00a0dtk"} resetTo={5} onChange={(v) => set({ countdownSec: v })} />
      </OptRow>
      <OptRow label="Mulai dari">
        <Segmented
          items={[
            { id: 'playhead', label: 'Playhead' },
            { id: 'shotStart', label: 'Awal shot' },
          ]}
          value={o.startFrom}
          onChange={(v) => set({ startFrom: v })}
        />
      </OptRow>
      <OptRow label="Berhenti">
        <Segmented
          items={[
            { id: 'none', label: 'Manual (F9)', title: 'Rekam sampai kamu menekan F9' },
            { id: 'shotEnd', label: 'Akhir shot' },
            { id: 'workEnd', label: 'Akhir area kerja' },
          ]}
          value={o.autoStop}
          onChange={(v) => set({ autoStop: v })}
        />
      </OptRow>
      <OptRow label="Kamera saat rekam">
        <Segmented
          items={[
            { id: 'follow', label: 'Ikuti subjek', title: 'Kamera orang ketiga di belakang subjek (seperti Playtest)' },
            { id: 'shot', label: 'Kamera shot', title: 'Tampilan kamera shot aktif; arah WASD tetap relatif ke belakang subjek' },
          ]}
          value={o.camera}
          onChange={(v) => set({ camera: v })}
        />
      </OptRow>
      <OptRow label="Pemeran lain">
        <Segmented
          items={[
            { id: 'play', label: 'Ikut main' },
            { id: 'hide', label: 'Sembunyikan' },
          ]}
          value={o.others}
          onChange={(v) => set({ others: v })}
        />
      </OptRow>
      <OptRow label="Sesudah rekaman berakhir">
        <Segmented
          items={[
            { id: 'hold', label: 'Tahan pose terakhir', title: 'Subjek tetap di posisi & pose akhir rekaman. Kereta meneruskan kecepatan akhirnya (diam bila direkam sampai berhenti).' },
            { id: 'return', label: 'Kembali ke gerak lama', title: 'Blend kembali ke gerak sebelumnya (procedural / take lama)' },
          ]}
          value={o.after}
          onChange={(v) => set({ after: v })}
        />
      </OptRow>
      <BlenderScrub label="Blend sambungan" value={o.blend} min={0} max={24} step={1} digits={0} unit={"\u00a0f"} resetTo={8} onChange={(v) => set({ blend: v })} />
    </div>
  );
}

function SubjectPicker({ session, stage, onClose }: { session: RigmoSession; stage: RigmoStage; onClose: () => void }) {
  const subjects = session.sceneRecSubjects();
  const sel = session.sceneRecPick;
  const setSel = (id: string) => session.setSceneRecPick(id);
  const o = session.sceneRecOpts;
  const start = (id: string | null) => {
    const subj = subjects.find((x) => x.id === id);
    if (subj && stage.beginSceneRecording(subj)) onClose();
  };
  const startFrame = o.startFrom === 'shotStart' ? session.getActiveShotRange().startFrame : session.frame;
  return (
    <div className="flex w-[300px] flex-col">
      <div className="border-b border-[#2A2A2A] px-3 pb-2 pt-2.5">
        <div className="text-[12px] font-medium text-[#EDEDED]">Rekam siapa?</div>
        <div className="mt-0.5 text-[10.5px] text-[#9A9A9A]">
          Mulai f{startFrame} · {o.countdownSec ? `hitung mundur ${o.countdownSec} dtk` : 'tanpa hitung mundur'} ·{' '}
          {o.autoStop === 'none' ? 'berhenti dengan F9' : o.autoStop === 'shotEnd' ? 'berhenti di akhir shot' : 'berhenti di akhir area kerja'}
        </div>
      </div>
      <div className="max-h-[300px] overflow-y-auto py-1">
        {subjects.length === 0 && <div className="px-3 py-2 text-[11px] text-[#9A9A9A]">Scene ini belum punya pemeran.</div>}
        {KIND_GROUP.map((g) => {
          const list = subjects.filter((x) => x.kind === g.kind);
          if (!list.length) return null;
          const Ico = KIND_ICON[g.kind];
          return (
            <div key={g.kind}>
              <div className="px-3 pb-0.5 pt-1.5 text-[10px] uppercase tracking-wide text-[#7A7A7A]">{g.label}</div>
              {list.map((x) => {
                const on = x.id === sel;
                const meta = stage.sceneRecMeta(x);
                return (
                  <button
                    key={x.id}
                    type="button"
                    onClick={() => setSel(x.id)}
                    onDoubleClick={() => start(x.id)}
                    className={`flex h-[28px] w-full cursor-pointer items-center gap-2 px-3 text-left text-[11.5px] ${
                      on ? 'bg-[#3B6FD0] text-white' : 'text-[#DADADA] hover:bg-[#2E2E2E]'
                    }`}
                  >
                    <Ico width={14} height={14} />
                    <span className="min-w-0 flex-1 truncate">{x.name}</span>
                    {meta && <span className={`shrink-0 text-[10px] ${on ? 'text-[#DCE6FA]' : 'text-[#8A8A8A]'}`}>{meta}</span>}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-end gap-1.5 border-t border-[#2A2A2A] px-3 py-2">
        <Btn variant="ghost" onClick={onClose}>
          Tutup
        </Btn>
        <Btn variant="danger" disabled={!sel} onClick={() => start(sel)} title="Mulai rekam subjek terpilih (F9)">
          <IconRecord width={10} height={10} />
          Mulai rekam (F9)
        </Btn>
      </div>
    </div>
  );
}

/** Grup tombol rekam di bar transport. */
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
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, [optsOpen, pickerOpen, session]);

  const recording = !!rec;
  return (
    <div ref={rootRef} className="relative flex items-center">
      <div className="flex items-center overflow-hidden rounded-[4px]">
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
          className={`flex h-[22px] cursor-pointer items-center gap-1.5 px-2.5 text-[10.5px] font-medium ${
            recording ? 'bg-[#D93A30] text-white' : pickerOpen ? 'bg-[#B03A2E] text-white' : 'bg-[#4A2A28] text-[#FFD9D4] hover:bg-[#6A302B]'
          }`}
        >
          {recording ? <IconStop width={11} height={11} /> : <IconRecord width={11} height={11} />}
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
          className={`flex h-[22px] w-[20px] cursor-pointer items-center justify-center border-l border-[#2A1715] ${
            optsOpen ? 'bg-[#B03A2E] text-white' : 'bg-[#4A2A28] text-[#FFD9D4] hover:bg-[#6A302B]'
          } disabled:cursor-default disabled:opacity-50`}
        >
          <IconChevronDown width={11} height={11} />
        </button>
      </div>
      {(pickerOpen || optsOpen) && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-[28px] left-0 z-[60] overflow-hidden rounded-[6px] border border-[#3A3A3A] bg-[#202020] shadow-2xl"
        >
          {pickerOpen ? <SubjectPicker session={session} stage={stage} onClose={() => session.setSceneRecPicker(false)} /> : <OptionsPanel session={session} />}
        </div>
      )}
    </div>
  );
}
