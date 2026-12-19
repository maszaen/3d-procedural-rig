/**
 * ProjectBar.tsx — Tiga pemilih di kanan atas, alurnya seperti aplikasi pada umumnya:
 *
 *   Project ▾  = dokumen kerja (project bawaan dari kode + project milik user). Baru / duplikat / ganti nama /
 *                hapus / buka .rigmo / simpan salinan .rigmo / simpan sekarang (Ctrl+S).
 *   Map ▾      = map yang dipakai project ini. Aset map permanen (dipakai ulang lintas project): daftarkan map ini,
 *                impor dari file, pakai map lain, ganti nama / hapus aset.
 *   Scene ▾    = scene di dalam project. Baru / duplikat / ganti nama / hapus / urutan, + pulihkan scene yang hanya
 *                tersisa di disk (cine/ + actor-anim/).
 *
 * Semua perubahan tersimpan otomatis (browser + IndexedDB + disk `rigmo-data/`); status simpan tampil di kiri.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { RigmoSession } from '../rigmoSession';
import { BUILTIN_PACKS } from '../rigmoFormat';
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

/* ───────── dialog popup gaya Blender ───────── */

type DialogSpec =
  | { kind: 'name'; title: string; label: string; value: string; ok: string; onOk: (v: string) => void }
  | { kind: 'confirm'; title: string; body: ReactNode; ok: string; danger?: boolean; onOk: () => void }
  | { kind: 'newProject' };

function Dialog({ spec, session, onClose }: { spec: DialogSpec; session: RigmoSession; onClose: () => void }) {
  const [name, setName] = useState(spec.kind === 'name' ? spec.value : spec.kind === 'newProject' ? 'Project Baru' : '');
  const maps = [
    ...session.mapAssets.map((a) => ({ id: a.id, name: a.name, group: 'Aset map saya' })),
    ...session.builtinMaps().map((b) => ({ id: b.id, name: b.name, group: 'Map bawaan' })),
  ];
  const curMapId =
    session.mapAssets.find((a) => a.spec.id === session.file.map.id && a.name === session.file.map.name)?.id ??
    session.builtinMaps().find((b) => b.mapId === session.file.map.id)?.id ??
    maps[0]?.id ??
    '';
  const [mapId, setMapId] = useState(curMapId);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);
  const ok = () => {
    if (spec.kind === 'name') {
      if (!name.trim()) return;
      spec.onOk(name.trim());
    } else if (spec.kind === 'confirm') spec.onOk();
    else void session.newProject(name.trim() || 'Project Baru', mapId);
    onClose();
  };
  const title = spec.kind === 'newProject' ? 'Project baru' : spec.title;
  return (
    <div
      className="fixed inset-0 z-[200] flex items-start justify-center bg-black/30 pt-[18vh]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') onClose();
        else if (e.key === 'Enter' && spec.kind !== 'newProject') ok();
      }}
    >
      <div data-bl-dialog="" className="flex w-[360px] flex-col gap-[8px] rounded-[6px] bg-[#181818] p-[12px] text-[11px] text-[#E6E6E6] shadow-[0_8px_28px_rgba(0,0,0,0.6)]">
        <div className="text-[11px]">{title}</div>
        {spec.kind === 'confirm' && <div className="leading-[16px] text-[#CFCFCF]">{spec.body}</div>}
        {(spec.kind === 'name' || spec.kind === 'newProject') && (
          <label className="flex items-center gap-[8px]">
            <span className="w-[64px] shrink-0 text-right">{spec.kind === 'name' ? spec.label : 'Nama'}</span>
            <input
              ref={inputRef}
              value={name}
              spellCheck={false}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  ok();
                }
              }}
              className="h-[20px] min-w-0 flex-1 rounded-[4px] bg-[#282828] px-[8px] text-[11px] text-white outline-none selection:bg-[#4772B3] focus:bg-[#1D1D1D]"
            />
          </label>
        )}
        {spec.kind === 'newProject' && (
          <div className="flex gap-[8px]">
            <span className="w-[64px] shrink-0 pt-[3px] text-right">Map</span>
            <div className="max-h-[220px] min-w-0 flex-1 overflow-y-auto rounded-[4px] bg-[#232323] p-[3px]">
              {['Aset map saya', 'Map bawaan'].map((g) => {
                const list = maps.filter((m) => m.group === g);
                if (!list.length) return null;
                return (
                  <div key={g}>
                    <MenuLabel>{g}</MenuLabel>
                    {list.map((m) => (
                      <MenuItem key={m.id} label={m.name} active={m.id === mapId} icon={m.id === mapId ? <Check /> : null} onClick={() => setMapId(m.id)} />
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <div className="mt-[2px] flex justify-end gap-[4px]">
          <Btn onClick={onClose}>Batal</Btn>
          <Btn variant={spec.kind === 'confirm' && spec.danger ? 'danger' : 'default'} active={!(spec.kind === 'confirm' && spec.danger)} onClick={ok}>
            {spec.kind === 'newProject' ? 'Buat project' : spec.ok}
          </Btn>
        </div>
      </div>
    </div>
  );
}

/* ───────── tombol select header + menu ───────── */

function HeaderMenu({
  id,
  label,
  value,
  title,
  open,
  setOpen,
  width = 300,
  children,
}: {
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
        className={`flex h-[20px] max-w-[230px] cursor-pointer items-center gap-[6px] rounded-[4px] pl-[8px] pr-[6px] text-[11px] ${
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
          className="absolute right-0 top-[24px] z-[120] max-h-[70vh] overflow-y-auto rounded-[6px] bg-[#181818] p-[4px] shadow-[0_6px_20px_rgba(0,0,0,0.55)]"
          style={{ width }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

function StatusText({ session }: { session: RigmoSession }) {
  const st = session.saveState;
  const t = session.lastSavedAt ? new Date(session.lastSavedAt).toLocaleTimeString() : '';
  const txt = st === 'saving' ? 'Menyimpan…' : st === 'saved' ? 'Tersimpan' : st === 'local' ? 'Tersimpan di browser' : 'Gagal menyimpan';
  const tip =
    st === 'saved'
      ? `Tersimpan otomatis ${t} → browser + rigmo-data/projects/${session.docId.replace(/:/g, '__')}.rigmo (Ctrl+S = simpan sekarang)`
      : st === 'local'
        ? 'Disk (dev server) tidak terjangkau: tersimpan di browser (localStorage + IndexedDB) saja'
        : st === 'error'
          ? 'Penyimpanan browser penuh & disk tidak terjangkau — ekspor .rigmo untuk mengamankan kerjaan'
          : 'Menyimpan ke browser & disk…';
  return (
    <span data-save-state={st} title={tip} className={`whitespace-nowrap text-[11px] ${st === 'error' ? 'text-[#E6A23C]' : 'text-[#9E9E9E]'}`}>
      {txt}
    </span>
  );
}

export function ProjectBar({ session }: { session: RigmoSession }) {
  const [open, setOpen] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogSpec | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const projFileRef = useRef<HTMLInputElement>(null);
  const mapFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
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
  const file = session.file;
  const proj = session.project;
  const list = session.projectList();
  const isBuiltin = !!file.packId;
  const builtinEdited = isBuiltin && list.builtin.find((b) => b.docId === session.docId)?.edited;

  return (
    <div ref={rootRef} className="flex shrink-0 items-center gap-[6px]">
      <StatusText session={session} />

      {/* ───────── PROJECT ───────── */}
      <HeaderMenu id="project" label="Project" value={file.title} title="Project (dokumen kerja): pilih, buat, duplikat, simpan" open={open} setOpen={setOpen}>
        <MenuLabel>Project saya</MenuLabel>
        {list.user.length === 0 && <div className="px-[8px] pb-[3px] text-[11px] text-[#9E9E9E]">Belum ada. Buat lewat "Project baru…".</div>}
        {list.user.map((d) => (
          <MenuItem
            key={d.docId}
            icon={d.docId === session.docId ? <Check /> : null}
            label={d.title}
            meta={d.mapName}
            active={d.docId === session.docId}
            onClick={act(() => void session.openDoc(d.docId))}
          />
        ))}
        <MenuSep />
        <MenuLabel>Bawaan (dari kode)</MenuLabel>
        {list.builtin.map((b) => (
          <MenuItem
            key={b.docId}
            icon={b.docId === session.docId ? <Check /> : null}
            label={b.label}
            meta={b.edited ? 'diedit' : ''}
            active={b.docId === session.docId}
            title={b.edited ? 'Project bawaan dengan perubahan milik kamu (scene tambahan, kamera, animasi) — tersimpan' : 'Project bawaan'}
            onClick={act(() => void session.openDoc(b.docId))}
          />
        ))}
        <MenuSep />
        <MenuItem icon={<Plus />} label="Project baru…" onClick={act(() => setDialog({ kind: 'newProject' }))} />
        <MenuItem
          label="Duplikat project…"
          onClick={act(() =>
            setDialog({ kind: 'name', title: 'Duplikat project', label: 'Nama', value: `${file.title} (salinan)`, ok: 'Duplikat', onOk: (v) => void session.duplicateDoc(v) })
          )}
        />
        <MenuItem
          label="Ganti nama project…"
          onClick={act(() => setDialog({ kind: 'name', title: 'Ganti nama project', label: 'Nama', value: file.title, ok: 'Ganti nama', onOk: (v) => session.renameDoc(v) }))}
        />
        {!isBuiltin && (
          <MenuItem
            label="Hapus project…"
            onClick={act(() =>
              setDialog({
                kind: 'confirm',
                title: 'Hapus project',
                body: (
                  <>
                    Hapus "{file.title}" beserta {file.projects.length} scene-nya dari browser & disk? Ekspor .rigmo dulu bila ingin menyimpan salinan.
                  </>
                ),
                ok: 'Hapus',
                danger: true,
                onOk: () => void session.deleteDoc(session.docId),
              })
            )}
          />
        )}
        {builtinEdited && (
          <MenuItem
            label="Kembalikan ke versi kode…"
            onClick={act(() =>
              setDialog({
                kind: 'confirm',
                title: 'Kembalikan ke versi kode',
                body: (
                  <>
                    Buang semua perubahan milik kamu di project bawaan ini (scene tambahan, judul, map)? Kamera & animasi aktor di
                    cine/ dan actor-anim/ tidak dihapus.
                  </>
                ),
                ok: 'Kembalikan',
                danger: true,
                onOk: () => void session.deleteDoc(session.docId),
              })
            )}
          />
        )}
        <MenuSep />
        <MenuItem label="Buka file .rigmo…" meta="jadi project baru" onClick={act(() => projFileRef.current?.click())} />
        <MenuItem label="Simpan salinan .rigmo…" meta="ekspor" onClick={act(() => session.exportRigmoDownload())} />
        <MenuItem label="Simpan sekarang" meta="Ctrl S" onClick={act(() => void session.saveNow())} />
      </HeaderMenu>

      {/* ───────── MAP ───────── */}
      <HeaderMenu id="map" label="Map" value={file.map.name} title="Map project ini & aset map yang bisa dipakai ulang" open={open} setOpen={setOpen}>
        <MenuLabel>Map project ini</MenuLabel>
        <MenuItem icon={<Check />} label={file.map.name} meta={file.mapOverride ? 'dari aset' : isBuiltin ? 'bawaan' : ''} />
        <MenuSep />
        <MenuLabel>Aset map saya (permanen)</MenuLabel>
        {session.mapAssets.length === 0 && <div className="px-[8px] pb-[3px] text-[11px] text-[#9E9E9E]">Belum ada. Daftarkan map di bawah.</div>}
        {session.mapAssets.map((a) => (
          <div key={a.id} className="group/asset relative">
            <MenuItem
              label={a.name}
              meta="pakai"
              title={`Aset map: ${a.name} (dari ${a.source ?? '-'}) — klik untuk memakai di project ini`}
              onClick={act(() =>
                setDialog({
                  kind: 'confirm',
                  title: 'Pakai map',
                  body: <>Pakai map "{a.name}" untuk project "{file.title}"? Semua scene di project ini memakai map yang sama.</>,
                  ok: 'Pakai map',
                  onOk: () => session.setProjectMap(a.id),
                })
              )}
            />
            <div className="absolute right-[44px] top-[1px] hidden gap-[2px] group-hover/asset:flex">
              <button
                type="button"
                title="Ganti nama aset"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(null);
                  setDialog({ kind: 'name', title: 'Ganti nama aset map', label: 'Nama', value: a.name, ok: 'Ganti nama', onOk: (v) => void session.renameMapAsset(a.id, v) });
                }}
                className="h-[20px] cursor-pointer rounded-[3px] px-[5px] text-[10.5px] text-[#DCE6F6] hover:bg-white/15"
              >
                Nama
              </button>
              <button
                type="button"
                title="Hapus aset map (project yang sudah memakainya tidak berubah)"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(null);
                  setDialog({
                    kind: 'confirm',
                    title: 'Hapus aset map',
                    body: <>Hapus aset "{a.name}"? Project yang sudah memakai map ini tidak berubah.</>,
                    ok: 'Hapus',
                    danger: true,
                    onOk: () => void session.deleteMapAsset(a.id),
                  });
                }}
                className="h-[20px] cursor-pointer rounded-[3px] px-[5px] text-[10.5px] text-[#DCE6F6] hover:bg-white/15"
              >
                Hapus
              </button>
            </div>
          </div>
        ))}
        <MenuSep />
        <MenuLabel>Map bawaan</MenuLabel>
        {session.builtinMaps().map((b) => (
          <MenuItem
            key={b.id}
            label={b.name}
            meta={b.mapId === file.map.id && !file.mapOverride ? 'dipakai' : 'pakai'}
            title={`Map dari paket "${BUILTIN_PACKS.find((p) => p.id === b.packId)?.label ?? b.packId}"`}
            onClick={act(() =>
              setDialog({
                kind: 'confirm',
                title: 'Pakai map',
                body: <>Pakai map "{b.name}" untuk project "{file.title}"? Semua scene di project ini memakai map yang sama.</>,
                ok: 'Pakai map',
                onOk: () => session.setProjectMap(b.id),
              })
            )}
          />
        ))}
        <MenuSep />
        <MenuItem
          icon={<Plus />}
          label="Daftarkan map ini sebagai aset…"
          title="Simpan map project ini sebagai aset permanen (rigmo-data/maps/) yang bisa dipakai di project mana pun"
          onClick={act(() =>
            setDialog({ kind: 'name', title: 'Daftarkan map sebagai aset', label: 'Nama aset', value: file.map.name, ok: 'Daftarkan', onOk: (v) => void session.registerMapAsset(v) })
          )}
        />
        <MenuItem label="Impor map dari file…" meta=".rigmo / .json" onClick={act(() => mapFileRef.current?.click())} />
      </HeaderMenu>

      {/* ───────── SCENE ───────── */}
      <HeaderMenu id="scene" label="Scene" value={proj.title} title="Scene di project ini" open={open} setOpen={setOpen}>
        <MenuLabel>Scene di "{file.title}"</MenuLabel>
        {file.projects.map((p) => (
          <MenuItem
            key={p.id}
            icon={p.id === proj.id ? <Check /> : null}
            label={p.title}
            meta={`${(p.duration / FPS).toFixed(1)} dtk`}
            active={p.id === proj.id}
            onClick={act(() => session.selectProject(p.id))}
          />
        ))}
        <MenuSep />
        <MenuItem
          icon={<Plus />}
          label="Scene baru…"
          onClick={act(() =>
            setDialog({ kind: 'name', title: 'Scene baru', label: 'Nama', value: `Scene ${String(file.projects.length + 1).padStart(2, '0')}`, ok: 'Buat scene', onOk: (v) => session.createProject(v) })
          )}
        />
        <MenuItem label="Duplikat scene" onClick={act(() => session.duplicateProject(proj.id))} />
        <MenuItem
          label="Ganti nama scene…"
          onClick={act(() => setDialog({ kind: 'name', title: 'Ganti nama scene', label: 'Nama', value: proj.title, ok: 'Ganti nama', onOk: (v) => session.updateProjectMeta(proj.id, { title: v }) }))}
        />
        <MenuItem label="Pindah ke atas" disabled={file.projects[0]?.id === proj.id} onClick={act(() => session.reorderProject(proj.id, -1))} />
        <MenuItem label="Pindah ke bawah" disabled={file.projects[file.projects.length - 1]?.id === proj.id} onClick={act(() => session.reorderProject(proj.id, 1))} />
        <MenuItem
          label="Hapus scene…"
          disabled={file.projects.length <= 1}
          onClick={act(() =>
            setDialog({ kind: 'confirm', title: 'Hapus scene', body: <>Hapus scene "{proj.title}"? Bisa dibatalkan dengan Ctrl+Z.</>, ok: 'Hapus', danger: true, onOk: () => session.deleteProject(proj.id) })
          )}
        />
        {session.orphanScenes.length > 0 && (
          <>
            <MenuSep />
            <MenuLabel>Ditemukan di disk, belum ada di project mana pun</MenuLabel>
            {session.orphanScenes.map((o) => (
              <MenuItem
                key={o.id}
                label={`Pulihkan: ${o.title}`}
                meta={[o.cams ? `${o.cams} kamera` : '', o.cuts ? `${o.cuts} shot` : '', o.animTracks ? `${o.animTracks} animasi` : ''].filter(Boolean).join(' · ')}
                title="Pulihkan scene ini ke project aktif dari cine/ (kamera, shot, slow-mo) & actor-anim/ (animasi aktor, take)"
                onClick={act(() => session.recoverOrphanScene(o.id))}
              />
            ))}
          </>
        )}
      </HeaderMenu>

      <input
        ref={projFileRef}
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
      <input
        ref={mapFileRef}
        type="file"
        accept=".rigmo,.json"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            await session.importMapAssetText(await f.text(), f.name.replace(/\.(rigmo|json)$/i, ''));
          } catch (err) {
            setDialog({ kind: 'confirm', title: 'Gagal impor map', body: err instanceof Error ? err.message : 'File tidak valid.', ok: 'OK', onOk: () => undefined });
          }
        }}
      />
      {dialog && <Dialog spec={dialog} session={session} onClose={() => setDialog(null)} />}
    </div>
  );
}
