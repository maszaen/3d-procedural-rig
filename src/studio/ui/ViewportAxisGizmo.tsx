/**
 * ViewportAxisGizmo.tsx — Bola Orientasi Sumbu 3D XYZ Interaktif Pojok Kanan Atas Persis Blender 4.2!
 *
 * Menampilkan orientasi kamera real-time dengan warna sumbu khas Blender:
 *   • X = #FF3352 (Merah)
 *   • Y = #8BDC00 (Hijau)
 *   • Z = #2890FF (Biru)
 * Drag pada lingkaran untuk memutar arah pandang Spectator, atau klik bulatan X/Y/Z untuk snap arah pandang!
 */
import { useEffect, useRef, useState } from 'react';
import type * as THREE from 'three';

type Cardinal = 'x' | '-x' | 'y' | '-y' | 'z' | '-z';

interface AxisHandle {
  id: Cardinal;
  label: string;
  vec: [number, number, number];
  color: string;
  positive: boolean;
}

const AXES: AxisHandle[] = [
  { id: 'x', label: 'X', vec: [1, 0, 0], color: '#FF3352', positive: true },
  { id: '-x', label: '', vec: [-1, 0, 0], color: '#FF3352', positive: false },
  { id: 'y', label: 'Y', vec: [0, 1, 0], color: '#8BDC00', positive: true },
  { id: '-y', label: '', vec: [0, -1, 0], color: '#8BDC00', positive: false },
  { id: 'z', label: 'Z', vec: [0, 0, 1], color: '#2890FF', positive: true },
  { id: '-z', label: '', vec: [0, 0, -1], color: '#2890FF', positive: false },
];

export function ViewportAxisGizmo({
  getCamera,
  onOrbitDelta,
  onSnapAxis,
}: {
  getCamera: () => THREE.Camera | null;
  onOrbitDelta: (dx: number, dy: number) => void;
  onSnapAxis: (axis: Cardinal) => void;
}) {
  const [, setTick] = useState(0);
  const [hovered, setHovered] = useState(false);
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  useEffect(() => {
    let raf = 0;
    // re-render HANYA saat arah kamera berubah (bukan tiap frame) — hemat kerja React selama playback
    let last = '';
    const step = () => {
      const q = getCamera()?.quaternion;
      const key = q ? `${q.x.toFixed(3)},${q.y.toFixed(3)},${q.z.toFixed(3)},${q.w.toFixed(3)}` : '';
      if (key !== last) {
        last = key;
        setTick((t) => (t + 1) % 1000000);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  const cam = getCamera();
  const invQ = cam ? cam.quaternion.clone().invert() : null;

  const projected = AXES.map((a) => {
    let vx = a.vec[0];
    let vy = a.vec[1];
    let vz = a.vec[2];
    if (invQ) {
      // Transformasi sumbu dunia ke ruang pandang kamera
      const qx = invQ.x, qy = invQ.y, qz = invQ.z, qw = invQ.w;
      const ix = qw * vx + qy * vz - qz * vy;
      const iy = qw * vy + qz * vx - qx * vz;
      const iz = qw * vz + qx * vy - qy * vx;
      const iw = -qx * vx - qy * vy - qz * vz;
      vx = ix * qw + iw * -qx + iy * -qz - iz * -qy;
      vy = iy * qw + iw * -qy + iz * -qx - ix * -qz;
      vz = iz * qw + iw * -qz + ix * -qy - iy * -qx;
    }
    return {
      ...a,
      sx: 40 + vx * 27,
      sy: 40 - vy * 27,
      depth: vz,
    };
  }).sort((a, b) => a.depth - b.depth);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = { x: e.clientX, y: e.clientY, moved: false };
      }}
      onPointerMove={(e) => {
        const d = dragRef.current;
        if (!d) return;
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        if (Math.abs(dx) + Math.abs(dy) > 2) d.moved = true;
        if (d.moved) {
          d.x = e.clientX;
          d.y = e.clientY;
          onOrbitDelta(dx * 1.4, dy * 1.4);
        }
      }}
      onPointerUp={(e) => {
        dragRef.current = null;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      }}
      className="pointer-events-auto relative h-[80px] w-[80px] select-none cursor-grab active:cursor-grabbing"
    >
      <svg width="80" height="80" viewBox="0 0 80 80">
        {/* Lingkaran latar belakang transparan khas Blender saat di-hover */}
        <circle
          cx="40"
          cy="40"
          r="35"
          fill={hovered ? 'rgba(60, 60, 60, 0.52)' : 'rgba(32, 32, 32, 0.16)'}
          stroke={hovered ? 'rgba(255,255,255,0.14)' : 'none'}
          strokeWidth="1"
        />

        {projected.map((p) => (
          <g key={p.id}>
            {p.positive && (
              <line
                x1="40"
                y1="40"
                x2={p.sx}
                y2={p.sy}
                stroke={p.color}
                strokeWidth="2"
                strokeOpacity={p.depth < -0.2 ? 0.45 : 0.92}
              />
            )}

            <g
              className="cursor-pointer"
              onClick={(e) => {
                if (dragRef.current?.moved) return;
                e.stopPropagation();
                onSnapAxis(p.id);
              }}
            >
              <circle
                cx={p.sx}
                cy={p.sy}
                r={p.positive ? 7.2 : 5.2}
                fill={p.positive ? p.color : '#222222'}
                stroke={p.color}
                strokeWidth={p.positive ? 0 : 1.6}
                opacity={p.depth < -0.25 ? 0.55 : 1}
              />
              {p.positive && (
                <text
                  x={p.sx}
                  y={p.sy + 3.3}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#111111"
                  fontFamily="Inter, sans-serif"
                >
                  {p.label}
                </text>
              )}
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}
