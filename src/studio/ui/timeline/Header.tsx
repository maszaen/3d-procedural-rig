/** Bar atas timeline: pilih editor dan tampilannya, menu, navigasi shot, rekam, putar, dan pengaturan waktu. */
import type { ReactNode } from 'react';
import { cutEndFrame } from '../../rigmoFormat';
import { FPS } from '../../scene';
import { hint, keyLabel } from '../../shortcuts';
import { EDITORS } from '../../timeline/edit';
import {
  IconChevronLeft, IconChevronRight, IconCurve, IconDopeSheet, IconFly, IconJumpEnd, IconJumpStart, IconKey, IconKeyNext, IconKeyPrev, IconMagnet, IconPause, IconPlay, IconSound, IconZoomFit,
} from '../BlenderIcons';
import { BlenderScrub, BlenderSelect, Btn } from '../BlenderWidgets';
import { SceneRecButton } from '../SceneRecControls';
import { useTools, type MenuList } from './parts';
import { timecode } from './TopRows';

/** Tombol yang berdempetan dalam satu grup. */
function Group({ children, ...rest }: { children: ReactNode } & Record<`data-${string}`, string>) {
  return <div {...rest} className="flex shrink-0 items-center gap-px overflow-hidden rounded-[4px]">{children}</div>;
}
function Cell({ children, title, onClick, disabled, on, w = 24, ...rest }: { children: ReactNode; title: string; onClick: () => void; disabled?: boolean; on?: boolean; w?: number } & Record<`data-${string}`, string>) {
  return (
    <button type="button" {...rest} title={title} aria-label={title} disabled={disabled} onClick={onClick} style={{ width: w }} className={`flex h-[20px] cursor-pointer items-center justify-center text-[#E6E6E6] disabled:cursor-default disabled:opacity-40 ${on ? 'bg-[#4772B3] text-white hover:bg-[#5281C6]' : 'bg-[#545454] hover:bg-[#656565]'}`}>
      {children}
    </button>
  );
}
const MenuBtn = ({ children, onOpen }: { children: string; onOpen: (e: React.PointerEvent) => void }) => (
  <button type="button" onPointerDown={(e) => { e.stopPropagation(); onOpen(e); }} className="h-[20px] shrink-0 cursor-pointer rounded-[3px] px-2 text-[11px] text-[#D4D4D4] hover:bg-[#3E3E3E] hover:text-white">
    {children}
  </button>
);

export function Header() {
  const tools = useTools(), { session, stage } = tools, { timeline, project, cuts } = session, { view } = timeline, { duration, workArea } = project;
  const span = session.activeShotSpan();
  let shot = -1;
  cuts.forEach((c, i) => { if (c.frame <= session.frame) shot = i; });
  const goShot = (i: number) => {
    const c = cuts[i];
    if (!c) return;
    session.seek(c.frame);
    session.selectCamera(c.cameraId);
    session.selectTimelineItem({ kind: 'cut', cutId: c.id });
    if (!view.isWhole) view.show(c.frame, cutEndFrame(cuts, i, duration));
  };
  const n = timeline.mode === 'graph' ? timeline.points.length : timeline.editor === 'camera' ? session.selectedKeys.length : timeline.editor === 'motion' ? session.animSelKeys.length : timeline.lookKeys.length;
  const auto = timeline.editor === 'motion' ? session.animAutoKey : session.autoKey, what = timeline.editor === 'motion' ? 'pose' : 'kamera';
  const check = (on: boolean) => (on ? '✓' : undefined);

  const viewMenu: MenuList = [
    { label: 'Seluruh scene', meta: keyLabel('fitTimeline'), run: () => view.fit() },
    { label: 'Shot ini', run: () => span && view.show(span.start, span.last) },
    { label: 'Area kerja', run: () => view.show(...workArea) },
    '-',
    { label: 'Semua kamera', meta: check(timeline.allCameras), run: () => timeline.set({ allCameras: !timeline.allCameras }) },
    { label: 'Baris Kecepatan', meta: check(timeline.shows('speed')), run: () => timeline.toggleRow('speed') },
    { label: 'Baris Kejadian', meta: check(timeline.shows('story')), run: () => timeline.toggleRow('story') },
    { label: 'Baris Suara', meta: check(timeline.shows('sound')), run: () => timeline.toggleRow('sound') },
    { label: 'Baris Dialog', meta: check(timeline.shows('dialog')), run: () => timeline.toggleRow('dialog') },
    { label: 'Baris Grafis 2D', meta: check(timeline.shows('graphics')), run: () => timeline.toggleRow('graphics') },
    session.file.projects.length > 1 && '-',
    session.file.projects.length > 1 && { label: 'Lanjut otomatis ke scene berikutnya', meta: check(session.autoAdvanceScenes), run: () => session.setAutoAdvanceScenes(!session.autoAdvanceScenes) },
  ];
  const keyMenu: MenuList = [
    { label: 'Pasang key', meta: keyLabel('insertKey'), run: () => timeline.insertKey() },
    { label: 'Salin', meta: keyLabel('copy'), run: () => timeline.copy() },
    { label: 'Tempel di playhead', meta: keyLabel('paste'), run: () => timeline.paste() },
    timeline.editor === 'motion' && { label: 'Tempel terbalik kiri kanan', meta: keyLabel('pasteMirror'), run: () => timeline.paste(true) },
    { label: 'Pilih semua', meta: keyLabel('selectAll'), run: () => timeline.selectAll() },
    { label: n > 1 ? `Hapus ${n} yang dipilih` : 'Hapus yang dipilih', meta: keyLabel('remove'), danger: true, run: () => timeline.remove() },
    ...(timeline.editor === 'camera'
      ? (['-',
          { label: 'Buat key awal dan akhir shot', run: () => session.ensureShotStartEndKeys(session.selectedCamera.id) },
          { label: 'Belah shot dan buat kamera baru', run: () => session.splitShotAtPlayhead(true) },
          { label: 'Kosongkan key kamera di shot ini', danger: true, run: () => { if (window.confirm('Kosongkan semua key kamera di shot ini? Tersisa satu key di awal shot. Bisa dibatalkan dengan Ctrl+Z.')) session.resetShotKeys(); } }] satisfies MenuList)
      : []),
  ];

  return (
    <div className="flex h-[28px] shrink-0 items-center justify-between gap-2 overflow-hidden border-b border-[#161616] bg-[#2D2D2D] px-2">
      <div className="flex min-w-0 items-center gap-1">
        <div className="w-[88px] shrink-0">
          <BlenderSelect ariaLabel="Editor timeline" title={`Yang sedang diatur (${keyLabel('editorCamera')}, ${keyLabel('editorMotion')}, ${keyLabel('editorLook')})`} value={timeline.editor} onChange={(e) => timeline.open(e)} items={EDITORS.map((e) => ({ id: e.id, label: e.label, title: e.about }))} />
        </div>
        <Group data-timeline-mode="1">
          <Cell w={26} on={timeline.mode === 'dope'} title={hint('graph', 'Dope Sheet: atur waktu setiap key')} onClick={() => timeline.open(timeline.editor, 'dope')}><IconDopeSheet width={12} height={12} /></Cell>
          <Cell w={26} on={timeline.mode === 'graph'} title={hint('graph', 'Graph Editor: atur nilai dan bentuk geraknya')} onClick={() => timeline.open(timeline.editor, 'graph')}><IconCurve width={12} height={12} /></Cell>
        </Group>
        <MenuBtn onOpen={(e) => tools.menu(e, 'Tampilan', viewMenu)}>Tampilan</MenuBtn>
        <MenuBtn onOpen={(e) => tools.menu(e, 'Key', keyMenu)}>Key</MenuBtn>
        {cuts.length > 0 && (
          <>
            <Group>
              <Cell w={20} title="Shot sebelumnya" disabled={shot <= 0} onClick={() => goShot(shot - 1)}><IconChevronLeft width={12} height={12} /></Cell>
              <span title={cuts[shot]?.label} className="flex h-[20px] min-w-[54px] items-center justify-center bg-[#545454] px-[8px] text-[11px] tabular-nums text-[#E6E6E6]">Shot {shot + 1}/{cuts.length}</span>
              <Cell w={20} title="Shot berikutnya" disabled={shot >= cuts.length - 1} onClick={() => goShot(shot + 1)}><IconChevronRight width={12} height={12} /></Cell>
            </Group>
            <Group data-shot-nav="1">
              <Cell data-shot-edge="start" title={`Ke frame awal shot ini${span ? ` (${span.start})` : ''}`} onClick={() => session.jumpShotEdge(-1)}><IconJumpStart width={12} height={12} /></Cell>
              <Cell data-shot-key="prev" title="Key sebelumnya di shot ini" onClick={() => session.jumpKeyInActiveShot(-1)}><IconKeyPrev width={13} height={13} /></Cell>
              <Cell data-shot-key="next" title="Key berikutnya di shot ini" onClick={() => session.jumpKeyInActiveShot(1)}><IconKeyNext width={13} height={13} /></Cell>
              <Cell data-shot-edge="end" title={`Ke frame terakhir shot ini${span ? ` (${span.last})` : ''}`} onClick={() => session.jumpShotEdge(1)}><IconJumpEnd width={12} height={12} /></Cell>
            </Group>
            <Group>
              <Cell w={22} title="Perbesar ke shot ini" onClick={() => shot >= 0 && view.show(cuts[shot].frame, cutEndFrame(cuts, shot, duration))}><IconZoomFit width={12} height={12} /></Cell>
              {!view.isWhole && <Cell w={52} title={hint('fitTimeline')} onClick={() => view.fit()}><span className="text-[11px]">Semua</span></Cell>}
            </Group>
          </>
        )}
        {n > 1 && (
          <Group>
            <span className="flex h-[20px] items-center bg-[#545454] px-[8px] text-[11px] tabular-nums text-[#E6E6E6]">{n} dipilih</span>
            <Cell w={48} title={hint('remove')} onClick={() => timeline.remove()}><span className="text-[11px]">Hapus</span></Cell>
            <Cell w={20} title="Lepas pilihan (Esc)" onClick={() => timeline.clear()}>×</Cell>
          </Group>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-[8px]">
        <div className="flex items-center gap-[4px]">
          <Btn active={session.spectatorPositioning} onClick={() => session.setSpectatorPositioning(!session.spectatorPositioning)} title={`${hint('fly')}: ${keyLabel('flyMove')} bergerak, ${keyLabel('flyUp')} naik, ${keyLabel('flyDown')} turun, Shift cepat. Seret viewport untuk membidik`}>
            <IconFly width={12} height={12} />Terbang
          </Btn>
          <Btn
            active={auto}
            onClick={() => (timeline.editor === 'motion' ? session.setAnimAutoKey(!auto) : session.setAutoKey(!auto))}
            title={auto ? `Setiap perubahan ${what} langsung tercatat sebagai key di playhead` : `Perubahan ${what} hanya pratinjau sampai dipasang key. Klik untuk mencatat otomatis`}
          >
            <IconKey width={10} height={10} />Auto-key
          </Btn>
        </div>
        <SceneRecButton session={session} stage={stage} />
        <Group data-transport="1">
          <Cell title={hint('toStart')} onClick={() => session.seek(workArea[0])}><IconJumpStart width={12} height={12} /></Cell>
          <Cell title={hint('keyBack')} onClick={() => timeline.stepKey(-1)}><IconKeyPrev width={13} height={13} /></Cell>
          <Cell title={hint('play')} on={session.playing} onClick={() => session.togglePlay()}>{session.playing ? <IconPause width={12} height={12} /> : <IconPlay width={12} height={12} />}</Cell>
          <Cell title={hint('keyNext')} onClick={() => timeline.stepKey(1)}><IconKeyNext width={13} height={13} /></Cell>
          <Cell title={hint('toEnd')} onClick={() => session.seek(workArea[1])}><IconJumpEnd width={12} height={12} /></Cell>
        </Group>
      </div>

      <div className="flex shrink-0 items-center gap-[6px]">
        <span className="tl-live text-[11px] tabular-nums text-[#9E9E9E]" data-tc="1">{timecode(session.frame)}</span>
        {session.playing ? (
          <div data-fr="1" className="tl-live flex h-[20px] w-[64px] items-center justify-center rounded-[4px] bg-[#545454] text-[11px] tabular-nums text-[#E6E6E6]">{session.frame}</div>
        ) : (
          <div className="w-[64px]"><BlenderScrub label="" playhead title="Frame sekarang. Seret atau klik untuk mengetik" value={session.frame} min={0} max={duration} step={1} digits={0} perPx={0.5} onChange={(v) => session.seek(Math.round(v))} /></div>
        )}
        <div className="w-[92px]" data-scene-end="1">
          <BlenderScrub label="Akhir" title={`Panjang scene ${duration} frame = ${(duration / FPS).toFixed(1)} detik. Seret, atau ketik misalnya 30*24 untuk 30 detik`} value={duration} min={FPS} max={FPS * 300} step={1} digits={0} perPx={1} disabled={session.playing} onDragStart={() => session.pushUndoSnapshot()} onChange={(v) => session.updateProjectMeta(project.id, { duration: Math.round(v) }, { history: false })} />
        </div>
        <span className="text-[11px] tabular-nums text-[#9E9E9E]">{(duration / FPS).toFixed(1)} dtk</span>
        <Btn active={session.muted} onClick={() => session.toggleMute()} title={session.muted ? 'Nyalakan suara' : 'Bisukan suara'} className="!px-[4px]"><IconSound width={12} height={12} muted={session.muted} /></Btn>
        <Btn active={timeline.magnet} onClick={() => timeline.set({ magnet: !timeline.magnet })} title={timeline.magnet ? 'Magnet nyala: yang diseret menempel ke playhead, shot, dan key. Tahan Shift untuk melepas' : 'Magnet mati. Tahan Shift untuk memakainya sebentar'} className="!px-[4px]"><IconMagnet width={12} height={12} /></Btn>
        <div className="w-[64px]"><BlenderScrub label="" title="Perbesaran timeline, sampai 3 frame. Lebih cepat: Shift+scroll di timeline" value={view.zoom} min={1} max={Math.max(2, view.maxZoom)} step={0.5} digits={1} unit="×" slider={false} perPx={0.1} resetTo={1} onChange={(v) => view.setZoom(v, session.exactFrame)} /></div>
      </div>
    </div>
  );
}
