/** Jendela pertanyaan di tengah layar: nama, konfirmasi, dan pemilih map. Bisa dibuka dari mana saja lewat `openDialog`. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { MapPick, RigmoSession } from '../rigmoSession';
import { Btn } from './BlenderWidgets';
import { MenuLabel } from './Popup';
import { useEscape } from './escape';
import { Signal, Watch } from './live';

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
          <MenuLabel>Maps in this project</MenuLabel>
          <div className="grid grid-cols-3 gap-[6px]">
            {shared.map((m) => (
              <MapCard
                key={m.id}
                name={m.name}
                about={`Used by ${session.scenesOnMap(m.id).map((s) => s.title).join(', ') || '0 scenes'}`}
                thumb={thumbOf(m.from)}
                on={value.from === 'project' && value.id === m.id}
                onClick={() => onChange({ from: 'project', id: m.id, duplicate: value.from === 'project' && value.duplicate })}
              />
            ))}
          </div>
          {value.from === 'project' && (
            <div className="flex flex-col gap-[2px] px-[2px] pb-[2px]">
              {([
                [false, 'Use the Same Map', 'Map changes apply to every scene that uses it.'],
                [true, 'Duplicate', 'This scene gets its own map. Only the list of changes is copied, a few KB.'],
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

export type DialogSpec =
  | { kind: 'name'; title: string; value: string; ok: string; onOk: (v: string) => void }
  | { kind: 'confirm'; title: string; body: ReactNode; ok: string; cancel?: string; danger?: boolean; onOk: () => void; onCancel?: () => void }
  /** Isi dan tombolnya sendiri. */
  | { kind: 'custom'; title: string; body: (close: () => void) => ReactNode }
  /** Nama + map. `name` kosong = hanya memilih map. */
  | { kind: 'map'; title: string; name?: string; ok: string; withProject: boolean; onOk: (name: string, pick: MapPick) => void };

function Dialog({ spec, session, onClose }: { spec: DialogSpec; session: RigmoSession; onClose: () => void }) {
  const [name, setName] = useState(spec.kind === 'name' ? spec.value : spec.kind === 'map' ? spec.name ?? '' : '');
  const [pick, setPick] = useState<MapPick>(() =>
    spec.kind === 'map' && spec.withProject ? { from: 'project', id: session.project.mapId, duplicate: false } : { from: 'base', id: session.baseMaps()[0].id });
  const hasName = spec.kind === 'name' || (spec.kind === 'map' && spec.name !== undefined);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.select(), []);
  const back = () => {
    if (spec.kind === 'confirm') spec.onCancel?.();
    onClose();
  };
  useEscape(true, back);
  const ok = () => {
    if (spec.kind === 'custom' || (hasName && !name.trim())) return;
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
        if (e.target === e.currentTarget) back();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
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
            <span className="shrink-0">Name</span>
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
        {spec.kind === 'custom' ? spec.body(onClose) : <div className="mt-[2px] flex justify-end gap-[4px]">
          <Btn onClick={back}>{(spec.kind === 'confirm' && spec.cancel) || 'Cancel'}</Btn>
          <Btn variant={danger ? 'danger' : 'default'} active={!danger} onClick={ok}>
            {spec.ok}
          </Btn>
        </div>}
      </div>
    </div>
  );
}

const current = new Signal<DialogSpec | null>(null);
export const openDialog = (spec: DialogSpec) => current.set(spec);
/** Pertanyaan ya atau tidak. */
export const confirmDialog = (title: string, body: ReactNode, ok: string, cancel?: string) =>
  new Promise<boolean>((done) => openDialog({ kind: 'confirm', title, body, ok, cancel, onOk: () => done(true), onCancel: () => done(false) }));
export const tell = (title: string, body: ReactNode) => openDialog({ kind: 'confirm', title, body, ok: 'OK', onOk: () => undefined });

/** Dipasang sekali di App. */
export const DialogHost = ({ session }: { session: RigmoSession }) => (
  <Watch of={current}>{(spec) => spec && <Dialog key={spec.title} spec={spec} session={session} onClose={() => current.value === spec && current.set(null)} />}</Watch>
);
