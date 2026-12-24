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
import { useLive } from './live';
import type { RigmoSession } from '../rigmoSession';
import { FPS } from '../scene';
import { MenuItem, MenuLabel, MenuSep } from './BlenderWidgets';
import { openDialog as setDialog } from './Dialogs';
import { fileAction } from './fileActions';
import { newProjectDialog } from './FileMenu';
import { keyLabel } from '../shortcuts';
import { useEscape } from './escape';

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

/** Menyegarkan dirinya sendiri: tersimpan tidak perlu menggambar ulang seluruh halaman. */
function StatusText({ session }: { session: RigmoSession }) {
  useLive(session, { calm: () => `${session.saveState}|${session.lastSavedAt}` });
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
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(null);
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, [open]);

  useEscape(!!open, () => setOpen(null));

  const act = (fn: () => void) => () => {
    setOpen(null);
    fn();
  };
  const { file, project: scene, map } = session;
  const nextScene = `Scene ${String(file.projects.length + 1).padStart(2, '0')}`;
  const mapOf = (id: string) => file.maps.find((m) => m.id === id)?.name ?? '';

  return (
    <div ref={rootRef} className="flex shrink-0 items-center gap-[6px]">
      {session.scriptError && <span title={session.scriptError} className="whitespace-nowrap text-[11px] text-[#E6A23C]">Skrip bermasalah</span>}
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
          onClick={act(() => newProjectDialog(session))}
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
        <MenuItem label="Buka atau impor…" meta={keyLabel('openFile')} title="Project, look, map, kamera, grafis, pemeran, atau rekaman gerak" onClick={act(() => fileAction(session, 'open'))} />
        <MenuItem label="Simpan salinan…" meta={keyLabel('saveCopy')} title="Satu file .rigmo berisi project ini lengkap dengan suara dan skripnya" onClick={act(() => fileAction(session, 'project'))} />
        <MenuItem label="Simpan sekarang" meta={keyLabel('save')} onClick={act(() => void session.saveNow())} />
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
        <MenuItem label="Ekspor map…" title="Map scene ini sebagai file, untuk dipakai di komputer atau project lain" onClick={act(() => fileAction(session, 'map'))} />
        {session.mapLib.items.map((a) => (
          <MenuItem
            key={a.id}
            label={`Hapus base map ${a.name}…`}
            onClick={act(() => setDialog({ kind: 'confirm', title: 'Hapus base map', body: <>Hapus base map "{a.name}"? Project yang sudah memakainya tidak berubah.</>, ok: 'Hapus', danger: true, onOk: () => void session.deleteBaseMap(a.id) }))}
          />
        ))}
      </HeaderMenu>

    </div>
  );
}
