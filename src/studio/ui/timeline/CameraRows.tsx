/** Dope Sheet kamera: satu baris ringkasan per kamera, lalu satu baris per kelompok kanal. */
import { useState } from 'react';
import { allCamKeyLists, CAM_CHANNELS, camKeysOf, makeCurve, type AnyCamKey, type CamChannel, type CurveSpec, type RigmoCamera } from '../../rigmoFormat';
import { keyRefToken, type KeyRef } from '../../rigmoSession';
import { IconCamera, IconLock } from '../BlenderIcons';
import { GROUP_CH, GROUP_LABEL, TRACK_GROUPS, groupCurve, nameOf, type EaseGroup } from '../EasePicker';
import type { MenuList } from '../Popup';
import { KeyDot, KeyToggle, Row, Span, TRACK, Twist, useTools, type EaseRequest, type Tools } from './parts';

const CHANNELS: Record<CamChannel, { label: string; color: string }> = {
  transform: { label: 'Position & Aim', color: '#E48A3C' },
  lens: { label: 'Lens', color: '#57B87B' },
  shake: { label: 'Shake', color: '#E6A835' },
  optics: { label: 'Focus', color: '#5A8CE6' },
  track: { label: 'Tracking', color: '#D65DB1' },
  smooth: { label: 'Smoothing', color: '#2EC4B6' },
};

/** Pilih kurva untuk semua kanal key ini, atau satu bagiannya saja (mis. hanya posisi). */
export function easeOfCameraKey({ session, stage }: Tools, cam: RigmoCamera, channel: CamChannel, key: AnyCamKey): EaseRequest {
  const groups = TRACK_GROUPS[channel];
  return {
    title: `${CHANNELS[channel].label} curve after frame ${key.frame}`,
    smooth: channel === 'transform',
    parts: groups.length > 1 ? [{ id: '', label: 'All' }, ...groups.map((g) => ({ id: g, label: GROUP_LABEL[g] }))] : undefined,
    current: (part) => (part ? groupCurve(key, part as EaseGroup) : groups.every((g) => JSON.stringify(groupCurve(key, g)) === JSON.stringify(key.curve)) ? key.curve : null),
    pick(part, curve) {
      session.pushUndoSnapshot();
      if (part) for (const ch of GROUP_CH[part as EaseGroup]) session.setKeyChannelCurve(cam.id, channel, key.id, ch, curve);
      else {
        key.curve = structuredClone(curve);
        delete key.chCurves;
        session.commit();
      }
      stage.camManager.invalidatePaths();
    },
  };
}

export function CameraRows() {
  const tools = useTools(), { session, stage } = tools, { timeline } = session;
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const live = session.activeCameraAtPlayhead.id, picked = new Set(session.selectedKeys.map(keyRefToken));
  // Biasanya cukup kamera shot di playhead. Semua kamera lewat menu Tampilan.
  const cams = timeline.allCameras ? session.cameras : session.cameras.filter((c) => c.id === live || c.id === session.selectedCameraId);

  const dragKeys = (e: React.PointerEvent, refs: KeyRef[], frame: number, click: () => void) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    if (e.shiftKey) {
      const all = refs.every((r) => picked.has(keyRefToken(r)));
      const drop = new Set(refs.map(keyRefToken));
      session.setSelectedKeys(all ? session.selectedKeys.filter((r) => !drop.has(keyRefToken(r))) : refs, !all);
      return;
    }
    const group = refs.some((r) => picked.has(keyRefToken(r))) && session.selectedKeys.length > refs.length ? session.selectedKeys : refs;
    if (group === refs) session.setSelectedKeys(refs);
    const items = group.flatMap((r) => {
      const k = session.findCamKey(r.cameraId, r.channel, r.keyId);
      return k && !session.cameras.find((c) => c.id === r.cameraId)?.locked ? [{ ...r, origFrame: k.frame }] : [];
    });
    tools.drag(e, {
      anchor: frame, skip: items.map((i) => i.origFrame), click,
      move: (df) => session.moveKeysFromSnapshot(items, df) && stage.camManager.invalidatePaths(),
    });
  };

  const setCurve = (cam: RigmoCamera, ch: CamChannel, key: AnyCamKey, curve: CurveSpec) => easeOfCameraKey(tools, cam, ch, key).pick('', curve);
  const keyMenu = (cam: RigmoCamera, ch: CamChannel, key: AnyCamKey): MenuList => [
    ...(['hold', 'linear', 'cubicInOut', 'cubicOut', 'expoOut', 'backOut'] as const).map((id) => ({
      label: nameOf(makeCurve(id)), on: key.curve.preset === id, run: () => setCurve(cam, ch, key, makeCurve(id)),
    })),
    '-',
    { label: 'Edit in Graph Editor', run: () => timeline.open('camera', 'graph') },
    { label: 'Copy', meta: 'Ctrl+C', run: () => timeline.copy() },
    { label: session.selectedKeys.length > 1 ? `Delete ${session.selectedKeys.length} Keys` : 'Delete Key', meta: 'Del', danger: true, run: () => session.deleteSelectedKeys() },
  ];

  return (
    <>
      {cams.map((cam) => {
        const frames = [...new Set(allCamKeyLists(cam).flatMap((l) => l.map((k) => k.frame)))].sort((a, b) => a - b);
        const isOpen = open[cam.id] ?? cam.id === session.selectedCameraId, chosen = cam.id === session.selectedCameraId;
        return (
          <div key={cam.id}>
            <Row
              h={26}
              tint={TRACK.key}
              on={chosen}
              tone="bg-[#222222]"
              onLabel={() => session.selectCamera(cam.id)}
              onLabelDouble={() => stage.focusWorkCameraOnCameraEntity(cam.id)}
              empty={() => session.selectCamera(cam.id)}
              label={
                <>
                  <Twist open={isOpen} onClick={() => setOpen((o) => ({ ...o, [cam.id]: !isOpen }))} />
                  <IconCamera width={12} height={12} className={`shrink-0 ${cam.id === live ? 'text-[#FFAF29]' : 'text-[#9A9A9A]'}`} />
                  <span className="truncate">{cam.name}</span>
                </>
              }
              right={
                <button type="button" title={cam.locked ? 'Unlock this camera so its keys can change' : 'Lock this camera so nothing can change it'} onClick={() => session.updateCameraMeta(cam.id, { locked: !cam.locked })} className={`flex h-[18px] w-[18px] cursor-pointer items-center justify-center rounded-[3px] hover:bg-white/10 ${cam.locked ? 'text-[#FFAF29]' : 'text-[#7A7A7A] hover:text-white'}`}>
                  <IconLock width={11} height={11} locked={cam.locked} />
                </button>
              }
            >
              {frames.map((f) => {
                const refs = session.getCameraKeyRefsAtFrame(cam.id, f), n = refs.filter((r) => picked.has(keyRefToken(r))).length;
                return (
                  <KeyDot
                    key={f}
                    f={f}
                    on={n === refs.length}
                    partial={n > 0}
                    token={JSON.stringify({ cameraId: cam.id, frame: f })}
                    title={`All camera keys at frame ${f}. Drag to move, Shift+click to add to the selection`}
                    onPointerDown={(e) => dragKeys(e, refs, f, () => session.seek(f))}
                    onContextMenu={(e) => { session.setSelectedKeys(refs); tools.menu(e, `Frame ${f}`, [{ label: 'Copy', meta: 'Ctrl+C', run: () => timeline.copy() }, { label: 'Delete All Keys Here', meta: 'Del', danger: true, run: () => session.deleteSelectedKeys() }]); }}
                  />
                );
              })}
            </Row>
            {isOpen && CAM_CHANNELS.map((ch) => {
              const keys = camKeysOf(cam, ch), here = keys.some((k) => k.frame === session.frame);
              return (
                <Row
                  key={ch}
                  depth={1}
                  label={<><span className="h-[9px] w-[2.5px] shrink-0 rounded-full" style={{ background: CHANNELS[ch].color }} /><span className="truncate">{CHANNELS[ch].label}</span></>}
                  right={<KeyToggle on={here} onClick={() => session.toggleChannelKeyAtPlayhead(cam.id, ch)} />}
                  empty={() => session.selectCamera(cam.id)}
                  onDoubleClick={(e) => { session.seek(tools.frameAt(e.clientX, true)); session.toggleChannelKeyAtPlayhead(cam.id, ch); }}
                  onContextMenu={(e) => {
                    const f = tools.frameAt(e.clientX);
                    tools.menu(e, `Frame ${f}`, [
                      { label: 'Insert Key Here', run: () => { session.selectCamera(cam.id); session.seek(f); session.toggleChannelKeyAtPlayhead(cam.id, ch); } },
                      { label: 'Paste Here', meta: 'Ctrl+V', run: () => { session.selectCamera(cam.id); session.seek(f); timeline.paste(); } },
                      { label: 'Impact Shake Here', run: () => { session.seek(f); session.insertShakePresetAtPlayhead(cam.id, 'impact'); } },
                      { label: 'New Shot Here', run: () => session.bindCutAtFrame(f, cam.id) },
                    ]);
                  }}
                >
                  {keys.slice(0, -1).map((k, n) => (
                    <Span
                      key={k.id}
                      f0={k.frame}
                      f1={keys[n + 1].frame}
                      label={[...new Set(TRACK_GROUPS[ch].map((g) => nameOf(groupCurve(k, g) ?? k.curve)))].join(', ')}
                      held={k.curve.preset === 'hold'}
                      on={session.selectedItem?.kind === 'camKey' && session.selectedItem.keyId === k.id}
                      onClick={(e) => { session.selectTimelineItem({ kind: 'camKey', cameraId: cam.id, channel: ch, keyId: k.id }); tools.ease(e, easeOfCameraKey(tools, cam, ch, k)); }}
                      onContextMenu={(e) => { session.selectTimelineItem({ kind: 'camKey', cameraId: cam.id, channel: ch, keyId: k.id }); tools.menu(e, `Curve After Frame ${k.frame}`, keyMenu(cam, ch, k)); }}
                    />
                  ))}
                  {keys.map((k) => {
                    const ref: KeyRef = { cameraId: cam.id, channel: ch, keyId: k.id }, on = picked.has(keyRefToken(ref));
                    return (
                      <KeyDot
                        key={k.id}
                        f={k.frame}
                        on={on}
                        token={JSON.stringify(ref)}
                        title={`${CHANNELS[ch].label}, frame ${k.frame}. Drag to move, right-click for the menu`}
                        onPointerDown={(e) => dragKeys(e, [ref], k.frame, () => session.seek(k.frame))}
                        onContextMenu={(e) => { if (!on) session.setSelectedKeys([ref]); tools.menu(e, `Key at Frame ${k.frame}`, keyMenu(cam, ch, k)); }}
                      />
                    );
                  })}
                  {ch === 'transform' && keys.length < 2 && chosen && (
                    <button type="button" title="The camera moves once it has a start key and an end key" onClick={() => session.ensureShotStartEndKeys(cam.id)} className="absolute inset-y-[3px] right-2 z-10 cursor-pointer whitespace-nowrap rounded-[4px] bg-[#333] px-2 text-[10px] text-[#C8C8C8] hover:bg-[#444] hover:text-white">
                      Add start and end keys
                    </button>
                  )}
                </Row>
              );
            })}
          </div>
        );
      })}
    </>
  );
}
