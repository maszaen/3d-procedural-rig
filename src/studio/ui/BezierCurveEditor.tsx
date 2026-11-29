/**
 * BezierCurveEditor.tsx — Editor Kurva Monokrom Bergaya Blender Graph Editor (`#1D1D1D` grid + `#4772B3` / `#FFAF29`).
 */
import { useRef, useState } from 'react';
import {
  CURVE_PRESETS,
  evalCurve,
  type BezierTuple,
  type CurveSpec,
  type CustomCurvePreset,
} from '../rigmoFormat';
import { BlenderScrub } from './BlenderWidgets';

const W = 236;
const H = 144;
const PAD_X = 22;
const PAD_Y = 22;
const PLOT_W = W - PAD_X * 2;
const PLOT_H = H - PAD_Y * 2;

const toSvgX = (x: number) => PAD_X + x * PLOT_W;
const toSvgY = (y: number) => PAD_Y + (1 - y) * PLOT_H;
const fromSvgX = (px: number) => Math.max(0, Math.min(1, +(((px - PAD_X) / PLOT_W)).toFixed(2)));
const fromSvgY = (py: number) => Math.max(-0.35, Math.min(1.35, +((1 - (py - PAD_Y) / PLOT_H)).toFixed(2)));

export function BezierCurveEditor({
  curve,
  customPresets,
  onChangeStart,
  onChange,
  onSaveCustom,
  onDeleteCustom,
}: {
  curve: CurveSpec;
  customPresets: CustomCurvePreset[];
  onChangeStart?: () => void;
  onChange: (next: CurveSpec) => void;
  onSaveCustom: (name: string, bezier: BezierTuple) => void;
  onDeleteCustom: (id: string) => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingHandle = useRef<1 | 2 | null>(null);
  const [presetName, setPresetName] = useState('');

  const [x1, y1, x2, y2] = curve.bezier;

  const samples: string[] = [];
  const N = 48;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const v = evalCurve(t, curve);
    const sx = toSvgX(t).toFixed(1);
    const sy = toSvgY(v).toFixed(1);
    samples.push(`${i === 0 ? 'M' : 'L'} ${sx} ${sy}`);
  }

  const updateHandle = (which: 1 | 2, clientX: number, clientY: number) => {
    const el = svgRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * W;
    const py = ((clientY - rect.top) / rect.height) * H;
    const nx = fromSvgX(px);
    const ny = fromSvgY(py);
    const nextBezier: BezierTuple =
      which === 1 ? [nx, ny, x2, y2] : [x1, y1, nx, ny];
    onChange({ preset: 'custom', bezier: nextBezier });
  };

  return (
    <div className="space-y-2">
      {/* Graph Box ala Blender Graph Editor */}
      <div className="rounded-[3px] border border-[#242424] bg-[#1D1D1D] p-1">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="h-[144px] w-full select-none touch-none"
          onPointerMove={(e) => {
            if (!draggingHandle.current) return;
            updateHandle(draggingHandle.current, e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            draggingHandle.current = null;
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          }}
        >
          <rect
            x={PAD_X}
            y={PAD_Y}
            width={PLOT_W}
            height={PLOT_H}
            fill="#222222"
            stroke="#343434"
            strokeWidth="1"
          />
          {[0.25, 0.5, 0.75].map((g) => (
            <g key={g} stroke="#2B2B2B" strokeWidth="1">
              <line x1={toSvgX(g)} y1={PAD_Y} x2={toSvgX(g)} y2={PAD_Y + PLOT_H} />
              <line x1={PAD_X} y1={toSvgY(g)} x2={PAD_X + PLOT_W} y2={toSvgY(g)} />
            </g>
          ))}

          <line
            x1={toSvgX(0)}
            y1={toSvgY(0)}
            x2={toSvgX(1)}
            y2={toSvgY(1)}
            stroke="#3C3C3C"
            strokeWidth="1"
            strokeDasharray="3 3"
          />

          <path
            d={samples.join(' ')}
            fill="none"
            stroke="#E6E6E6"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {curve.preset !== 'hold' && (
            <>
              <line
                x1={toSvgX(0)}
                y1={toSvgY(0)}
                x2={toSvgX(x1)}
                y2={toSvgY(y1)}
                stroke="#8A8A8A"
                strokeWidth="1.1"
              />
              <line
                x1={toSvgX(1)}
                y1={toSvgY(1)}
                x2={toSvgX(x2)}
                y2={toSvgY(y2)}
                stroke="#8A8A8A"
                strokeWidth="1.1"
              />

              <rect x={toSvgX(0) - 2.5} y={toSvgY(0) - 2.5} width="5" height="5" fill="#D9D9D9" />
              <rect x={toSvgX(1) - 2.5} y={toSvgY(1) - 2.5} width="5" height="5" fill="#D9D9D9" />

              <circle
                cx={toSvgX(x1)}
                cy={toSvgY(y1)}
                r="5.5"
                fill="#FFAF29"
                stroke="#161616"
                strokeWidth="1.5"
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onChangeStart?.();
                  draggingHandle.current = 1;
                  svgRef.current?.setPointerCapture(e.pointerId);
                }}
              />

              <circle
                cx={toSvgX(x2)}
                cy={toSvgY(y2)}
                r="5.5"
                fill="#FFAF29"
                stroke="#161616"
                strokeWidth="1.5"
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onChangeStart?.();
                  draggingHandle.current = 2;
                  svgRef.current?.setPointerCapture(e.pointerId);
                }}
              />
            </>
          )}

          <text x={PAD_X} y={14} fill="#9E9E9E" fontSize="9.5" fontFamily="monospace">
            {curve.preset === 'hold'
              ? 'Constant (Hold Cut)'
              : `Bezier (${x1.toFixed(2)}, ${y1.toFixed(2)}, ${x2.toFixed(2)}, ${y2.toFixed(2)})`}
          </text>
        </svg>
      </div>

      {curve.preset !== 'hold' && (
        <div className="grid grid-cols-2 gap-1">
          <BlenderScrub
            label="P1 X"
            value={x1}
            min={0}
            max={1}
            step={0.01}
            onDragStart={onChangeStart}
            onChange={(v) => onChange({ preset: 'custom', bezier: [v, y1, x2, y2] })}
          />
          <BlenderScrub
            label="P1 Y"
            value={y1}
            min={-0.35}
            max={1.35}
            step={0.01}
            onDragStart={onChangeStart}
            onChange={(v) => onChange({ preset: 'custom', bezier: [x1, v, x2, y2] })}
          />
          <BlenderScrub
            label="P2 X"
            value={x2}
            min={0}
            max={1}
            step={0.01}
            onDragStart={onChangeStart}
            onChange={(v) => onChange({ preset: 'custom', bezier: [x1, y1, v, y2] })}
          />
          <BlenderScrub
            label="P2 Y"
            value={y2}
            min={-0.35}
            max={1.35}
            step={0.01}
            onDragStart={onChangeStart}
            onChange={(v) => onChange({ preset: 'custom', bezier: [x1, y1, x2, v] })}
          />
        </div>
      )}

      {/* Daftar Preset Interpolasi */}
      <div className="space-y-1 pt-0.5">
        <div className="text-[11px] text-[#B8B8B8]">Interpolation Mode</div>
        <div className="grid grid-cols-2 gap-1">
          {CURVE_PRESETS.map((p) => {
            const active = curve.preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onChangeStart?.();
                  onChange({ preset: p.id, bezier: [...p.bezier] as BezierTuple });
                }}
                className={`flex h-[22px] cursor-pointer items-center rounded-[3px] px-2 text-left text-[11px] transition-colors ${
                  active
                    ? 'bg-[#4772B3] font-medium text-white'
                    : 'bg-[#545454] text-[#E6E6E6] hover:bg-[#656565]'
                }`}
              >
                <span className="truncate">{p.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Saved Curves */}
      <div className="space-y-1 pt-1">
        <div className="text-[11px] text-[#B8B8B8]">Custom Presets</div>
        {customPresets.length > 0 && (
          <div className="space-y-1">
            {customPresets.map((cp) => {
              const isChosen = curve.preset === 'custom' && curve.customId === cp.id;
              return (
                <div
                  key={cp.id}
                  className={`flex h-[22px] items-center justify-between rounded-[3px] px-2 text-[11px] ${
                    isChosen ? 'bg-[#4772B3] text-white' : 'bg-[#545454] text-[#E6E6E6] hover:bg-[#656565]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onChangeStart?.();
                      onChange({ preset: 'custom', bezier: [...cp.bezier] as BezierTuple, customId: cp.id });
                    }}
                    className="flex-1 cursor-pointer truncate text-left"
                  >
                    {cp.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCustom(cp.id)}
                    title="Delete preset"
                    className="ml-1 cursor-pointer px-1 text-[#CCCCCC] hover:text-white"
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex gap-1">
          <input
            type="text"
            placeholder="Preset name..."
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            className="h-[22px] flex-1 rounded-[3px] bg-[#282828] px-2 text-[11px] text-white placeholder-[#808080] outline-none focus:ring-1 focus:ring-[#4772B3]"
          />
          <button
            type="button"
            onClick={() => {
              onSaveCustom(presetName || 'Custom Ease', curve.bezier);
              setPresetName('');
            }}
            className="h-[22px] shrink-0 cursor-pointer rounded-[3px] bg-[#545454] px-2.5 text-[11px] text-white hover:bg-[#656565]"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
