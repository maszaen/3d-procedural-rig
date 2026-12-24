import { DRONE_PRESETS, presetOf } from '../../sim/drone';
import type { RigmoSession } from '../rigmoSession';
import { FPS } from '../scene';
import { useLive } from './live';

/* Status mode di bar atas, gaya status bar Blender: teks netral + chip tombol bergaris tipis.
   Menggantikan banner berwarna yang dulu menutupi bagian atas viewport. */

type Hint = { k: string; d: string };

function Key({ k }: { k: string }) {
  return (
    <span className="inline-flex h-[15px] min-w-[15px] items-center justify-center rounded-[3px] border border-[#5A5A5A] px-[3px] text-[10px] leading-none text-[#D0D0D0]">
      {k}
    </span>
  );
}

/** Chip yang tidak muat turun ke baris tersembunyi: hilang utuh, tidak pernah terpotong di tengah kata. */
function Hints({ items }: { items: Hint[] }) {
  if (!items.length) return null;
  return (
    <span className="flex h-[17px] min-w-0 flex-wrap items-center overflow-hidden" style={{ flex: '0 1000 auto' }}>
      {/* spacer 0px: baris pertama tidak pernah dipaksa memuat chip yang tidak cukup tempat */}
      <span className="h-[17px] w-0 shrink-0" />
      {items.map((h, i) => (
        <span key={h.k + h.d} className={`inline-flex h-[17px] shrink-0 items-center gap-[4px] ${i ? 'ml-[10px]' : ''}`}>
          {h.k.split(' ').map((k) => (
            <Key key={k} k={k} />
          ))}
          <span>{h.d}</span>
        </span>
      ))}
    </span>
  );
}

export function HeaderStatus({ session }: { session: RigmoSession }) {
  const camId = session.activeCameraAtPlayhead.id;
  const onKey = () => (['position', 'aim', 'lens', 'shake', 'optics'] as const).some((c) => session.hasKeyAtFrame(camId, c));
  const { flight, readout: at } = session.drone, flown = flight && session.cameras.find((c) => c.id === flight.cameraId);
  useLive(session, { calm: () => (flight ? `${flight.phase}|${session.frame}|${at.speed.toFixed(1)}|${at.height.toFixed(1)}|${at.away?.toFixed(0)}` : session.autoKey ? `${session.frame}|${onKey()}` : `${session.previewActive}`) });
  let title: string | null = null;
  let rec = false;
  let detail: string | null = null;
  let hints: Hint[] = [];

  if (session.pickMode) {
    title = 'Eyedropper';
    detail = `Click an object or mesh in the viewport for the ${
     session.pickMode.purpose === 'track'
       ? 'Track To target (rotation)'
       : session.pickMode.purpose === 'drone'
         ? 'drone to look at'
       : session.pickMode.purpose === 'follow'
         ? 'Follow Position target'
         : session.pickMode.purpose === 'graphic'
           ? 'graphic to point at'
           : 'focus object'
   }`;
    hints = [{ k: 'Esc', d: 'cancel' }];
  } else if (flight && flown) {
    const setup = session.drone.setup(flown), preset = presetOf(setup.tune), live = flight.phase === 'recording', sec = Math.max(0, session.frame - flight.f0) / FPS;
    title = live ? `Recording ${flown.name}` : flight.phase === 'countdown' ? `Get ready, ${flown.name}` : `Flying ${flown.name}`;
    rec = live;
    detail = [
      live && `${Math.floor(sec / 60)}:${(sec % 60).toFixed(1).padStart(4, '0')} of ${((flight.last - flight.f0) / FPS).toFixed(1)} s`,
      preset ? DRONE_PRESETS[preset].label : 'Custom',
      `${at.speed.toFixed(1)} m/s`,
      `${at.height.toFixed(1)} m high`,
      at.away !== null && `${at.away.toFixed(0)} m to subject`,
    ].filter(Boolean).join('  ·  ');
    hints = live
      ? [{ k: 'F9', d: 'finish' }, { k: 'Backspace', d: 'try again' }]
      : [...(flight.phase === 'countdown' ? [{ k: 'Esc', d: 'cancel' }] : [{ k: 'F9', d: 'record' }, { k: 'Esc', d: 'land' }]), { k: 'C', d: 'aim lock' }, { k: 'Scroll', d: 'speed' }];
  } else if (session.studioMode === 'animate' && !session.playing && !session.sceneRec) {
    if (session.autoKey) {
      title = 'Auto-key';
      rec = true;
      detail = `Frame ${session.frame}, ${onKey() ? 'updates the existing key' : 'adds a new key'}`;
    } else if (session.previewActive) {
      title = 'Preview';
      detail = 'Not recorded. Play or move the playhead to discard it, click Auto Key to record';
    }
    if (session.spectatorPositioning) {
      if (!title) title = 'Fly';
      hints = [
        { k: 'W A S D', d: 'move' },
        { k: 'E', d: 'up' },
        { k: 'Q', d: 'down' },
        { k: 'Shift', d: 'faster' },
        { k: 'Drag', d: 'aim' },
      ];
    }
  }

  if (!title) return null;
  return (
    <div
      data-header-status
      className="pointer-events-none flex min-w-0 items-center gap-[10px] overflow-hidden whitespace-nowrap text-[11px] text-[#9E9E9E]"
    >
      <span className="inline-flex shrink-0 items-center gap-[5px] text-[#E6E6E6]">
        {rec && <span className="h-[6px] w-[6px] rounded-full bg-[#D05A5A]" />}
        {title}
      </span>
      {detail && (
        <span className="min-w-0 truncate" style={{ flex: '0 1 auto' }}>
          {detail}
        </span>
      )}
      <Hints items={hints} />
    </div>
  );
}
