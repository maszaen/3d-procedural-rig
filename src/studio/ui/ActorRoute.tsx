import { useState } from 'react';
import { planPath, type ActorPath, type PointXZ } from '../actorPath';
import { FPS, type Actor, type Move, type Placement } from '../scene';
import type { RigmoSession } from '../rigmoSession';
import { rigmoId } from '../rigmoFormat';
import { BlenderSelect } from './BlenderWidgets';

type Props = { session: RigmoSession; actor: Actor };
const input = 'min-w-0 rounded bg-[#1c1c1c] p-1 text-white';

export function ActorRoute({ session, actor }: Props) {
  const moves = session.project.aiStage.keys
    .filter((k): k is Move => k.kind === 'move' && k.actor === actor.id)
    .sort((a, b) => a.frame - b.frame);
  const [choice, setChoice] = useState(moves.find((m) => m.frame > session.frame)?.id ?? '');
  const index = moves.findIndex((m) => m.id === choice);
  const current = moves[index];
  const prev = moves[(current ? index : moves.length) - 1];
  const start = prev?.frame ?? 0;
  const stop = current?.frame ?? Math.min(session.project.duration, Math.max(start + FPS * 4, session.frame));
  return (
    <section className="space-y-2 border-b border-black bg-[#303030] p-2 text-[11px]">
      <b className="text-[#f4b873]">Actor path · {actor.name}</b>
      <BlenderSelect
        ariaLabel="Segmen"
        value={current?.id ?? ''}
        onChange={setChoice}
        items={[
          ...moves.map((m, i) => ({
            id: m.id,
            label: `${moves[i - 1]?.frame ?? 0} → ${m.frame}f · ${m.path?.mode === 'bodyAim' ? 'Body Aiming' : m.path ? 'Manuver' : 'Move'}`,
          })),
          { id: '', label: '+ Jalur setelah key terakhir' },
        ]}
      />
      <RouteEditor
        key={JSON.stringify([current, prev])}
        actor={actor}
        session={session}
        from={prev ?? actor}
        start={start}
        move={current}
        stop={stop}
        select={setChoice}
      />
    </section>
  );
}

function RouteEditor({
  actor,
  session,
  from,
  start,
  move,
  stop,
  select,
}: Props & {
  from: Placement;
  start: number;
  move?: Move;
  stop: number;
  select: (id: string) => void;
}) {
  const [mode, setMode] = useState<ActorPath['mode']>(move?.path?.mode ?? (move?.strafe ? 'bodyAim' : 'maneuver'));
  const [speed, setSpeed] = useState(move?.path?.speed ?? 1.5);
  const [heading, setHeading] = useState(move?.heading ?? from.heading);
  const [end, setEnd] = useState(stop);
  const [points, setPoints] = useState<PointXZ[]>(move ? [...(move.path?.via ?? []), [move.x, move.z]] : []);
  const [radius, setRadius] = useState(() =>
    Math.max(4, ...points.map(([x, z]) => Math.ceil(1.2 * Math.hypot(x - from.x, z - from.z)))),
  );
  const dest = points.at(-1);
  const path = { mode, speed, via: points.slice(0, -1) };
  const plan = dest && planPath([from.x, from.z], dest, path);
  const earliest = start + Math.ceil(((plan?.minimum ?? 0) + 0.35) * FPS);
  const xy = (x: number, z: number) => [100 + ((x - from.x) * 100) / radius, 100 + ((z - from.z) * 100) / radius];
  const limit = mode === 'bodyAim' ? 2 : 7;
  function apply() {
    if (!dest) return;
    const id = move?.id ?? rigmoId('route');
    session.saveActorRoute({
      kind: 'move',
      actor: actor.id,
      id,
      frame: end,
      x: dest[0],
      z: dest[1],
      y: move?.y ?? from.y,
      heading,
      path,
      editedPath: true,
    });
    select(id);
    session.seek(start);
  }
  return (
    <div className="space-y-1">
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <BlenderSelect
            ariaLabel="Mode"
            value={mode}
            onChange={(v) => {
              const m = v as ActorPath['mode'];
              setMode(m);
              if (m === 'bodyAim') setSpeed(Math.min(2, speed));
            }}
            items={[
              { id: 'maneuver', label: 'Manuver' },
              { id: 'bodyAim', label: 'Body Aiming' },
            ]}
          />
        </div>
        <label>
          ±{radius} m <button onClick={() => setRadius(Math.max(1, radius / 2))}>＋</button>{' '}
          <button onClick={() => setRadius(radius * 2)}>−</button>
        </label>
      </div>
      <svg
        viewBox="0 0 200 200"
        className="mx-auto max-h-48 w-full cursor-crosshair bg-[#202225]"
        onClick={(e) => {
          const m = e.currentTarget.getScreenCTM();
          if (!m) return;
          const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
          if (x < 0 || x > 200 || y < 0 || y > 200) return;
          setPoints([
            ...points,
            [+(from.x + ((x - 100) * radius) / 100).toFixed(3), +(from.z + ((y - 100) * radius) / 100).toFixed(3)],
          ]);
        }}
      >
        <path d="M0 100H200M100 0V200" stroke="#535861" />
        <text x={105} y={13} fill="#999" fontSize={10}>
          −Z
        </text>
        <polyline
          points={plan?.points.map((p) => xy(p.x, p.z).join(',')).join(' ')}
          fill="none"
          stroke="#70c9ee"
          strokeWidth={2}
        />
        <circle cx={100} cy={100} r={4} fill="#78d898" />
        {points.map(([x, z], i) => (
          <circle key={i} cx={xy(x, z)[0]} cy={xy(x, z)[1]} r={3} fill="#ffb75c" />
        ))}
      </svg>
      <div>
        Klik untuk tambah titik ·{' '}
        <button className="underline" onClick={() => setPoints(points.slice(0, -1))}>
          Hapus titik akhir
        </button>
      </div>
      <div className="grid grid-cols-3 gap-1">
        <label>
          m/s
          <input
            type="number"
            className={input + ' w-full'}
            min={0.2}
            max={limit}
            step={0.1}
            value={speed}
            onChange={(e) => setSpeed(+e.target.value)}
          />
        </label>
        <label>
          Hadap °
          <input
            type="number"
            className={input + ' w-full'}
            value={heading}
            onChange={(e) => setHeading(+e.target.value)}
          />
        </label>
        <label>
          Tiba (f)
          <input
            type="number"
            className={input + ' w-full'}
            disabled={!!move}
            value={end}
            onChange={(e) => setEnd(Math.round(+e.target.value))}
          />
        </label>
      </div>
      {dest && (
        <div>
          X {dest[0].toFixed(2)} · Z {dest[1].toFixed(2)} ·{' '}
          <span className={end < earliest ? 'text-orange-300' : ''}>Estimasi tercepat {earliest}f</span>
        </div>
      )}
      <button
        className="w-full rounded bg-[#406392] p-1 disabled:opacity-40"
        disabled={
          !plan?.minimum || speed < 0.2 || speed > limit || end < earliest || end > session.project.duration
        }
        onClick={apply}
      >
        Terapkan &amp; simulasi dari {start}f
      </button>
    </div>
  );
}
