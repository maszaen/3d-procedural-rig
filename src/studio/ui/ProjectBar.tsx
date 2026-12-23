/**
 * ProjectBar.tsx — Dua pemilih di kanan atas:
 *
 *   Project ▾  = satu film. Baru, duplikat, ganti nama, hapus, buka / ekspor .rigmo, simpan.
 *   Scene ▾    = scene di dalam project. Tiap scene memakai satu map project.
 *
 * Map dipilih saat membuat project dan scene. Base map selalu disalin, jadi tidak pernah berubah. Map project bisa
 * dipakai bersama beberapa scene atau diduplikat (yang disalin hanya daftar perubahannya).
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { MapPick, RigmoSession } from '../rigmoSession';
import { FPS } from '../scene';
import { Btn, MenuItem, MenuLabel, MenuSep } from './BlenderWidgets';

const Check = () => (
  <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path d="M2.4 6.3L4.9 8.7L9.7 3.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const Plus = () => (
  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
    <path d="M5 1.5V8.5M1.5 5H8.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);
const Chevron = () => (
  <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true" className="shrink-0">
    <path d="M1.2 2.6L4 5.4L6.8 2.6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* ───────── pemilih map ───────── */

function MapCard({ name, about, thumb, on, onClick }: { name: string; about?: string; thumb?: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      data-map-card={name}
      title={about}
      onClick={onClick}
      className={`flex cursor-pointer flex-col overflow-hidden rounded-[4px] text-left ${on ? 'bg-[#4772B3] text-white' : 'bg-[#282828] text-[#E6E6E6] hover:bg-[#323232]'}`}
    >
      <span className="block aspect-[16/9] w-full bg-[#1D1D1D] bg-cover bg-center" style={thumb ? { backgroundImage: `url(${thumb})` } : undefined} />
      <span className="truncate px-[7px] pt-[4px] text-[11px]">{name}</span>
      <span className={`mb-[5px] line-clamp-2 h-[26px] px-[7px] text-[10px] leading-[13px] ${on ? 'text-[#DCE6F6]' : 'text-[#9E9E9E]'}`}>{about}</span>
    </button>
  );
}

/** Base map (disalin) atau map yang sudah ada di project (dipakai bersama / diduplikat). */
function MapPicker({ session, value, onChange, withProject }: { session: RigmoSession; value: MapPick; onChange: (v: MapPick) => void; withProject: boolean }) {
  const thumbOf = (from?: string) => session.baseMaps().find((b) => b.id === from?.split('@')[0])?.thumb;
  const shared = withProject ? session.file.maps : [];
  return (
    <div className="flex max-h-[52vh] flex-col gap-[6px] overflow-y-auto rounded-[4px] bg-[#1D1D1D] p-[6px]">
      {shared.length > 0 && (
        <>
          <MenuLabel>Map di project ini</MenuLabel>
          <div className="grid grid-cols-3 gap-[6px]">
            {shared.map((m) => (
              <MapCard
                key={m.id}
                name={m.name}
                about={`Dipakai ${session.scenesOnMap(m.id).map((s) => s.title).join(', ') || '0 scene'}`}
                thumb={thumbOf(m.from)}
                on={value.from === 'project' && value.id === m.id}
                onClick={() => onChange({ from: 'project', id: m.id, duplicate: value.from === 'project' && value.duplicate })}
              />
            ))}
          </div>
          {value.from === 'project' && (
            <div className="flex flex-col gap-[2px] px-[2px] pb-[2px]">
              {([
                [false, 'Pakai yang sama', 'Perubahan map berlaku di semua scene yang memakainya.'],
                [true, 'Duplikat', 'Scene ini punya map sendiri. Yang disalin hanya catatan perubahannya, beberapa KB.'],
              ] as const).map(([dup, label, hint]) => (
                <label key={label} className="flex cursor-pointer items-baseline gap-[6px]">
                  <input type="radio" name="map-share" checked={value.duplicate === dup} onChange={() => onChange({ ...value, duplicate: dup })} className="translate-y-[1px]" />
                  <span>{label}</span>
                  <span className="text-[10px] text-[#9E9E9E]">{hint}</span>
                </label>
              ))}
            </div>
          )}
        </>
      )}
      <MenuLabel>Base map</MenuLabel>
      <div className="grid grid-cols-3 gap-[6px]">
        {session.baseMaps().map((b) => (
          <MapCard key={b.id} name={b.name} about={b.about} thumb={b.thumb ?? thumbOf(b.spec.from)} on={value.from === 'base' && value.id === b.id} onClick={() => onChange({ from: 'base', id: b.id })} />
        ))}
      </div>
    </div>
  );
}

/* ───────── dialog ───────── */

type DialogSpec =
  | { kind: 'name'; title: string; value: string; ok: string; onOk: (v: string) => void }
  | { kind: 'confirm'; title: string; body: ReactNode; ok: string; danger?: boolean; onOk: () => void }
  /** Nama + map. `name` kosong = hanya memilih map. */
  | { kind: 'map'; title: string; name?: string; ok: string; withProject: boolean; onOk: (name: string, pick: MapPick) => void };

function Dialog({ spec, session, onClose }: { spec: DialogSpec; session: RigmoSession; onClose: () => void }) {
  const [name, setName] = useState(spec.kind === 'name' ? spec.value : spec.kind === 'map' ? spec.name ?? '' : '');
  const [pick, setPick] = useState<MapPick>(() =>
    spec.kind === 'map' && spec.withProject ? { from: 'project', id: session.project.mapId, duplicate: false } : { from: 'base', id: session.baseMaps()[0].id });
  const hasName = spec.kind === 'name' || (spec.kind === 'map' && spec.name !== undefined);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.select(), []);
  const ok = () => {
    if (hasName && !name.trim()) return;
    if (spec.kind === 'name') spec.onOk(name.trim());
    else if (spec.kind === 'map') spec.onOk(name.trim(), pick);
    else spec.onOk();
    onClose();
  };
  const danger = spec.kind === 'confirm' && spec.danger;
  return (
    <div
      className="fixed inset-0 z-[200] flex items-start justify-center bg-black/30 pt-[12vh]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') onClose();
        else if (e.key === 'Enter') {
          e.preventDefault();
          ok();
        }
      }}
    >
      <div
        data-bl-dialog=""
        role="dialog"
        aria-label={spec.title}
        className={`flex flex-col gap-[8px] rounded-[6px] bg-[#181818] p-[12px] text-[11px] text-[#E6E6E6] shadow-[0_8px_28px_rgba(0,0,0,0.6)] ${spec.kind === 'map' ? 'w-[560px]' : 'w-[360px]'}`}
      >
        <div>{spec.title}</div>
        {spec.kind === 'confirm' && <div className="leading-[16px] text-[#CFCFCF]">{spec.body}</div>}
        {hasName && (
          <label className="flex items-center gap-[8px]">
            <span className="shrink-0">Nama</span>
            <input
              ref={inputRef}
              autoFocus
              value={name}
              spellCheck={false}
              onChange={(e) => setName(e.target.value)}
              className="h-[20px] min-w-0 flex-1 rounded-[4px] bg-[#282828] px-[8px] text-[11px] text-white outline-none selection:bg-[#4772B3] focus:bg-[#1D1D1D]"
            />
          </label>
        )}
        {spec.kind === 'map' && <MapPicker session={session} value={pick} onChange={setPick} withProject={spec.withProject} />}
        <div className="mt-[2px] flex justify-end gap-[4px]">
          <Btn onClick={onClose}>Batal</Btn>
          <Btn variant={danger ? 'danger' : 'default'} active={!danger} onClick={ok}>
            {spec.ok}
          </Btn>
        </div>
      </div>
    </div>
  );
}

/* ───────── tombol dan menu ───────── */

function HeaderMenu({ id, label, value, title, open, setOpen, width = 280, children }: {
  id: string;
  label: string;
  value: string;
  title?: string;
  open: string | null;
  setOpen: (v: string | null) => void;
  width?: number;
  children: ReactNode;
}) {
  const on = open === id;
  return (
    <div className="relative">
      <button
        type="button"
        data-pbar={id}
        title={title}
        onClick={() => setOpen(on ? null : id)}
        className={`flex h-[20px] max-w-[260px] cursor-pointer items-center gap-[6px] rounded-[4px] pl-[8px] pr-[6px] text-[11px] ${
          on ? 'bg-[#4772B3] text-white' : 'bg-[#282828] text-[#E6E6E6] hover:bg-[#323232]'
        }`}
      >
        <span className={on ? 'text-[#DCE6F6]' : 'text-[#9E9E9E]'}>{label}</span>
        <span className="min-w-0 truncate">{value}</span>
        <Chevron />
      </button>
      {on && (
        <div
          data-pbar-menu={id}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute right-0 top-[24px] z-[120] max-h-[74vh] overflow-y-auto rounded-[6px] bg-[#181818] p-[4px] shadow-[0_6px_20px_rgba(0,0,0,0.55)]"
          style={{ width }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

const SAVE_TEXT = { saving: 'Menyimpan…', saved: 'Tersimpan', local: 'Tersimpan di browser', error: 'Gagal menyimpan', conflict: 'Berubah di disk' } as const;

function StatusText({ session }: { session: RigmoSession }) {
  const st = session.saveState;
  const at = session.lastSavedAt ? new Date(session.lastSavedAt).toLocaleTimeString() : '';
  const tip = {
    saving: 'Menyimpan ke browser dan disk…',
    saved: `Tersimpan otomatis ${at} di projects/${session.docId}/`,
    local: 'Server dev tidak terjangkau. Editan aman di browser dan ditulis ke disk begitu server hidup.',
    error: 'Penyimpanan browser penuh dan server tidak terjangkau. Ekspor .rigmo untuk mengamankan kerjaan.',
    conflict: 'File project di disk berubah dari luar sejak dibuka. Pilih versi yang dipakai di menu Project.',
  }[st];
  return (
    <span data-save-state={st} title={tip} className={`whitespace-nowrap text-[11px] ${st === 'error' || st === 'conflict' ? 'text-[#E6A23C]' : 'text-[#9E9E9E]'}`}>
      {SAVE_TEXT[st]}
    </span>
  );
}

export function ProjectBar({ session }: { session: RigmoSession }) {
  const [open, setOpen] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogSpec | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(null);
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const act = (fn: () => void) => () => {
    setOpen(null);
    fn();
  };
  const { file, project: scene, map } = session;
  const nextScene = `Scene ${String(file.projects.length + 1).padStart(2, '0')}`;
  const mapOf = (id: string) => file.maps.find((m) => m.id === id)?.name ?? '';

  return (
    <div ref={rootRef} className="flex shrink-0 items-center gap-[6px]">
      <StatusText session={session} />

      <HeaderMenu id="project" label="Project" value={file.title} open={open} setOpen={setOpen}>
        {session.saveState === 'conflict' && (
          <>
            <MenuLabel>Project ini berubah di disk</MenuLabel>
            <MenuItem label="Muat versi disk" meta="editan di sini dilepas" onClick={act(() => void session.resolveConflict('disk'))} />
            <MenuItem label="Timpa dengan versi ini" onClick={act(() => void session.resolveConflict('mine'))} />
            <MenuSep />
          </>
        )}
        {session.projectList().map((d) => (
          <MenuItem
            key={d.docId}
            icon={d.docId === session.docId ? <Check /> : null}
            label={d.title}
            meta={`${d.sceneIds.length} scene`}
            title={d.mapName}
            active={d.docId === session.docId}
            onClick={act(() => void session.openDoc(d.docId))}
          />
        ))}
        <MenuSep />
        <MenuItem
          icon={<Plus />}
          label="Project baru…"
          onClick={act(() => setDialog({ kind: 'map', title: 'Project baru', name: 'Project baru', ok: 'Buat project', withProject: false, onOk: (n, pick) => void session.newProject(n, pick.id) }))}
        />
        <MenuItem label="Duplikat project…" onClick={act(() => setDialog({ kind: 'name', title: 'Duplikat project', value: `${file.title} (salinan)`, ok: 'Duplikat', onOk: (v) => void session.duplicateDoc(v) }))} />
        <MenuItem label="Ganti nama project…" onClick={act(() => setDialog({ kind: 'name', title: 'Ganti nama project', value: file.title, ok: 'Ganti nama', onOk: (v) => session.renameDoc(v) }))} />
        <MenuItem
          label="Hapus project…"
          onClick={act(() =>
            setDialog({
              kind: 'confirm',
              title: 'Hapus project',
              body: <>Hapus "{file.title}" beserta {file.projects.length} scene-nya? Foldernya dipindah ke rigmo-data/trash.</>,
              ok: 'Hapus',
              danger: true,
              onOk: () => void session.deleteDoc(session.docId),
            }))}
        />
        <MenuSep />
        <MenuItem label="Buka file .rigmo…" meta="jadi project baru" onClick={act(() => fileRef.current?.click())} />
        <MenuItem label="Simpan salinan .rigmo…" onClick={act(() => session.exportRigmoDownload())} />
        <MenuItem label="Simpan sekarang" meta="Ctrl S" onClick={act(() => void session.saveNow())} />
      </HeaderMenu>

      <HeaderMenu id="scene" label="Scene" value={scene.title} title={`Map: ${map.name}`} open={open} setOpen={setOpen}>
        {file.projects.map((p) => (
          <MenuItem
            key={p.id}
            icon={p.id === scene.id ? <Check /> : null}
            label={p.title}
            meta={`${mapOf(p.mapId)} · ${(p.duration / FPS).toFixed(1)} dtk`}
            active={p.id === scene.id}
            onClick={act(() => session.selectProject(p.id))}
          />
        ))}
        <MenuSep />
        <MenuItem
          icon={<Plus />}
          label="Scene baru…"
          onClick={act(() => setDialog({ kind: 'map', title: 'Scene baru', name: nextScene, ok: 'Buat scene', withProject: true, onOk: (n, pick) => session.createProject(n, pick) }))}
        />
        <MenuItem label="Duplikat scene" onClick={act(() => session.duplicateProject(scene.id))} />
        <MenuItem label="Ganti nama scene…" onClick={act(() => setDialog({ kind: 'name', title: 'Ganti nama scene', value: scene.title, ok: 'Ganti nama', onOk: (v) => session.updateProjectMeta(scene.id, { title: v }) }))} />
        <MenuItem label="Pindah ke atas" disabled={file.projects[0]?.id === scene.id} onClick={act(() => session.reorderProject(scene.id, -1))} />
        <MenuItem label="Pindah ke bawah" disabled={file.projects[file.projects.length - 1]?.id === scene.id} onClick={act(() => session.reorderProject(scene.id, 1))} />
        <MenuItem
          label="Hapus scene…"
          disabled={file.projects.length <= 1}
          onClick={act(() => setDialog({ kind: 'confirm', title: 'Hapus scene', body: <>Hapus scene "{scene.title}"? Bisa dibatalkan dengan Ctrl+Z.</>, ok: 'Hapus', danger: true, onOk: () => session.deleteProject(scene.id) }))}
        />
        <MenuSep />
        <MenuLabel>Map scene ini: {map.name}</MenuLabel>
        <MenuItem label="Ganti map…" onClick={act(() => setDialog({ kind: 'map', title: `Map untuk ${scene.title}`, ok: 'Pakai map', withProject: true, onOk: (_n, pick) => session.setSceneMap(pick) }))} />
        <MenuItem label="Ganti nama map…" onClick={act(() => setDialog({ kind: 'name', title: 'Ganti nama map', value: map.name, ok: 'Ganti nama', onOk: (v) => session.renameMap(v) }))} />
        <MenuItem
          label="Simpan sebagai base map…"
          title="Map ini bisa dipilih di project mana pun. Perubahan berikutnya di project ini tidak ikut."
          onClick={act(() => setDialog({ kind: 'name', title: 'Simpan sebagai base map', value: map.name, ok: 'Simpan', onOk: (v) => void session.saveAsBaseMap(v) }))}
        />
        {session.mapLib.items.map((a) => (
          <MenuItem
            key={a.id}
            label={`Hapus base map ${a.name}…`}
            onClick={act(() => setDialog({ kind: 'confirm', title: 'Hapus base map', body: <>Hapus base map "{a.name}"? Project yang sudah memakainya tidak berubah.</>, ok: 'Hapus', danger: true, onOk: () => void session.deleteBaseMap(a.id) }))}
          />
        ))}
      </HeaderMenu>

      <input
        ref={fileRef}
        type="file"
        accept=".rigmo,.json"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            session.importRigmoText(await f.text());
          } catch (err) {
            setDialog({ kind: 'confirm', title: 'Gagal membuka file', body: err instanceof Error ? err.message : 'File .rigmo tidak valid.', ok: 'OK', onOk: () => undefined });
          }
        }}
      />
      {dialog && <Dialog spec={dialog} session={session} onClose={() => setDialog(null)} />}
    </div>
  );
}
