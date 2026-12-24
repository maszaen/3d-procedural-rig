/** Satu-satunya penangan pintasan. Daftar tombolnya di ../shortcuts.ts, tombol gerak yang ditahan dibaca mesin. */
import { fileAction } from './fileActions';
import { useEffect, useRef } from 'react';
import type { Engine, PlayAction } from '../../sim/engine';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { chordOf, findShortcut, isTyping, SHORTCUTS, type KeyContext, type ShortcutId } from '../shortcuts';
import { hasPopup, runEscape } from './escape';

export interface StudioRefs {
  engine: Engine;
  session: RigmoSession;
  stage: RigmoStage;
}

/** Konteks yang sedang berlaku, yang paling khusus di depan. */
export function keyContexts({ engine, session }: StudioRefs): KeyContext[] {
  if (session.studioMode === 'jointlab') return ['pose'];
  if (session.studioMode === 'horselab') return ['modelKuda'];
  if (session.studioMode === 'playtest') return [engine.playContext, 'playtest'];
  if (session.drone.flight) return ['drone', session.recordingFlight ? 'rekam' : 'studio'];
  if (session.sceneRec) return session.sceneRec.phase === 'prep' ? ['rekam'] : [engine.playContext, 'rekam'];
  return session.viewMode === 'free' || session.spectatorPositioning ? ['terbang', 'studio'] : ['studio'];
}

export interface UiActions {
  toggleHelp: () => void;
  togglePanel: () => void;
  toggleToolShelf: () => void;
  notify: (ok: boolean, text: string) => void;
}

const PLAY: ShortcutId[] = ['slowmo', 'inputLog', 'control', 'interact', 'sit', 'lean', 'crouch', 'sneak', 'whistle', 'autoRoam', 'horseFall', 'trainWhistle', 'cruise'];

function run(id: ShortcutId, refs: StudioRefs, ui: UiActions) {
  const { engine, session, stage } = refs, { timeline } = session;
  const pose = stage.jointLabStore, ground = engine.terrain;
  if (PLAY.includes(id)) return engine.playAction(id as PlayAction);
  switch (id) {
    case 'help': return ui.toggleHelp();
    case 'panel':
    case 'playPanel': return ui.togglePanel();
    case 'toolShelf': return ui.toggleToolShelf();
    case 'save':
      return void session.saveNow().then((ok) =>
        ui.notify(ok, ok ? `Saved: ${session.file.title}` : 'The disk is out of reach, saved in the browser only. Export a .rigmo file as a backup.'));
    case 'saveCopy': return void fileAction(session, 'project');
    case 'openFile': return void fileAction(session, 'open');
    case 'undo': return session.undo();
    case 'redo': return session.redo();
    case 'record': return record(refs);
    case 'recordCancel': return session.drone.flight ? stage.pilot.cancel() : stage.cancelSceneRecording();
    case 'play': return session.togglePlay();
    case 'frameBack': return session.step(-1);
    case 'frameNext': return session.step(1);
    case 'framesBack': return session.step(-10);
    case 'framesNext': return session.step(10);
    case 'shotBack': return session.jumpShot(-1);
    case 'shotNext': return session.jumpShot(1);
    case 'toStart': return session.seek(session.project.workArea[0]);
    case 'toEnd': return session.seek(session.project.workArea[1]);
    case 'keyBack': return timeline.stepKey(-1);
    case 'keyNext': return timeline.stepKey(1);
    case 'insertKey': return timeline.insertKey();
    case 'remove': return timeline.remove();
    case 'copy': return timeline.copy();
    case 'paste': return timeline.paste();
    case 'pasteMirror': return timeline.paste(true);
    case 'selectAll': return timeline.selectAll();
    case 'cut': return session.bindCutAtFrame(session.frame, session.selectedCamera.id);
    case 'bakeTake':
      if (session.animSelTake) session.bakeTake(session.animSelTake.actorId, session.animSelTake.takeId);
      return;
    case 'fitTimeline': return timeline.view.fit();
    case 'zoomTimelineIn': return timeline.view.zoomAt(session.exactFrame, 0.8);
    case 'zoomTimelineOut': return timeline.view.zoomAt(session.exactFrame, 1.25);
    case 'editorCamera': return timeline.open('camera');
    case 'editorMotion': return timeline.open('motion');
    case 'editorLook': return timeline.open('look');
    case 'graph': return timeline.open(timeline.editor, timeline.mode === 'graph' ? 'dope' : 'graph');
    case 'cameraView': return session.toggleViewfinder();
    case 'ortho': {
      const cam = session.selectedCamera.id, now = session.evalCameraAtCurrentFrame(cam).projection;
      return session.updateCameraLens(cam, { projection: now === 'perspective' ? 'orthographic' : 'perspective' });
    }
    case 'focus':
      return timeline.editor === 'motion' && session.animSel ? stage.focusAnimActor(session.animSel.actorId) : stage.focusWorkCameraOnCameraEntity(session.selectedCamera.id);
    case 'alignCamera': return stage.alignSelectedCameraToWorkView();
    case 'fly': return stage.toggleFly();
    case 'droneLock': return stage.pilot.lockAim();
    case 'droneFeel': return stage.pilot.nextFeel();
    case 'moveTool': return session.setGizmoMode('moveEye');
    case 'onion': return session.setAnimOnion({ on: !session.animOnion.on });
    case 'posePlay': return pose.togglePlay(ground);
    case 'poseBack': return pose.stepTime(-0.02, ground);
    case 'poseNext': return pose.stepTime(0.02, ground);
    case 'poseRestart': return pose.restartCase(ground);
    case 'poseFocus': return stage.jointLabStage.focusCameraOnCharacterNow();
    case 'poseRate1': return pose.setPlaybackRate(0.1);
    case 'poseRate2': return pose.setPlaybackRate(0.2);
    case 'poseRate3': return pose.setPlaybackRate(0.5);
    case 'poseRate4': return pose.setPlaybackRate(1);
  }
}

/** F9: selesai merekam, atau mulai merekam yang terpilih. */
function record({ session, stage }: StudioRefs) {
  if (session.drone.flight) return void stage.pilot.record();
  if (session.sceneRec) return stage.finishSceneRecording();
  if (session.studioMode === 'playtest' || stage.takeRecorder.active) return stage.toggleTakeRecording();
  // Editor Kamera terbuka dan kameranya drone: langsung terbang, tanpa menu.
  if (session.studioMode === 'animate' && !session.sceneRecPicker && session.timeline.editor === 'camera' && session.selectedCamera.drone) return void stage.pilot.record();
  const want = session.sceneRecPicker ? session.sceneRecPick : session.animSel?.actorId;
  const subject = session.sceneRecSubjects().find((x) => x.id === want);
  if (subject) stage.beginSceneRecording(subject);
  else session.setSceneRecPicker(true);
}

export function useShortcuts(refs: StudioRefs | null, ui: UiActions) {
  const latest = useRef(ui);
  latest.current = ui;
  useEffect(() => {
    if (!refs) return;
    const down = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const typing = isTyping(e.target);
      // Alt sendirian memindahkan fokus ke menu browser.
      if (e.key === 'Alt') return e.preventDefault();
      if (e.key === 'Escape') {
        if (typing && !hasPopup()) return (e.target as HTMLElement).blur();
        if (!runEscape()) refs.engine.exitMouseLook();
        return;
      }
      const contexts = keyContexts(refs), id = findShortcut(chordOf(e), contexts);
      if (!id) {
        // Di Playtest, Ctrl+D dan kawan-kawan jangan sampai membuka penanda atau dialog cetak di tengah main.
        if ((e.ctrlKey || e.metaKey) && !typing && contexts.includes('playtest') && /^Key[^CVXAR]$/.test(e.code)) e.preventDefault();
        return;
      }
      const s = SHORTCUTS[id];
      if (typing && !s.typing) return;
      e.preventDefault();
      if (e.repeat && !s.repeat) return;
      // Tombol layar yang baru diklik masih fokus: Spasi jangan ikut menekannya.
      const focus = document.activeElement;
      if (focus instanceof HTMLButtonElement || focus instanceof HTMLInputElement) focus.blur();
      run(id, refs, latest.current);
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'Alt') e.preventDefault();
    };
    // Ctrl+W yang tidak sengaja saat sedang bergerak: browser bertanya dulu.
    const leave = (e: BeforeUnloadEvent) => {
      if (refs.engine.held.size > 0 || refs.session.saveState === 'saving') e.preventDefault();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('beforeunload', leave);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('beforeunload', leave);
    };
  }, [refs]);
}
