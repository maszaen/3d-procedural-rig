import React, { useState } from 'react';
import type { Settings, Telemetry } from '../sim/engine';

interface MathStudyModalProps {
  isOpen: boolean;
  onClose: () => void;
  tel: Telemetry | null;
  settings: Settings | null;
}

type TopicId = 'froude' | 'gait' | 'terrain' | 'ik' | 'coupled' | 'gpu';

const TOPICS: Array<{ id: TopicId; code: string; label: string }> = [
  { id: 'froude', code: '01', label: 'Pendulum Terbalik & Froude' },
  { id: 'gait', code: '02', label: 'Zero-Slip Stance & Micro-Hop' },
  { id: 'terrain', code: '03', label: 'Heightfield Analitik & Arc' },
  { id: 'ik', code: '04', label: 'Two-Bone IK & Geometri L' },
  { id: 'coupled', code: '05', label: 'Kontralateral & Override' },
  { id: 'gpu', code: '06', label: 'Fixed 120Hz & Optik GPU' },
];

export const MathStudyModal: React.FC<MathStudyModalProps> = ({ isOpen, onClose, tel, settings }) => {
  const [topic, setTopic] = useState<TopicId>('froude');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090B0E]/85 p-4">
      <div className="flex max-h-[84vh] w-full max-w-4xl flex-col overflow-hidden border border-[#282D38] bg-[#111318] text-[#E6E8EE]">
        <div className="flex h-10 items-center justify-between border-b border-[#242832] bg-[#151820] px-4">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-white">
              Mathematical Rig Specification
            </span>
            <span className="font-mono text-[10px] text-[#7A8294]">FIXED_DT = 1/120s</span>
          </div>
          <button
            onClick={onClose}
            className="cursor-pointer border border-[#2C3240] bg-[#1A1E28] px-2.5 py-1 font-mono text-[10px] text-[#C8CDD8] hover:border-[#4A5368] hover:text-white"
          >
            CLOSE
          </button>
        </div>

        <div className="flex flex-1 flex-col overflow-hidden md:flex-row">
          <div className="w-full border-b border-[#242832] bg-[#0E1014] p-2.5 md:w-64 md:border-b-0 md:border-r">
            <div className="space-y-1">
              {TOPICS.map((item) => {
                const active = topic === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setTopic(item.id)}
                    className={`flex w-full cursor-pointer items-center gap-2.5 px-2.5 py-2 text-left text-[11px] ${
                      active
                        ? 'border border-[#384052] bg-[#1A1E28] font-semibold text-white'
                        : 'border border-transparent text-[#8A92A6] hover:bg-[#151820] hover:text-[#D5D9E2]'
                    }`}
                  >
                    <span className="font-mono text-[10px] text-[#FF5500]">{item.code}</span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 border-t border-[#242832] pt-3 font-mono text-[10px] text-[#8A92A6]">
              <div className="mb-1.5 px-1 uppercase tracking-wider text-[#646C7E]">Live Telemetry</div>
              <div className="space-y-1 border border-[#20242E] bg-[#13161D] p-2.5">
                <div className="flex justify-between">
                  <span>SPEED</span>
                  <span className="text-white">{tel ? tel.speed.toFixed(2) : '0.00'} m/s</span>
                </div>
                <div className="flex justify-between">
                  <span>LEAN</span>
                  <span className="text-white">{tel ? tel.leanDeg.toFixed(1) : '0.0'} deg</span>
                </div>
                <div className="flex justify-between">
                  <span>DUTY</span>
                  <span className="text-white">{tel ? tel.duty.toFixed(2) : '0.64'}</span>
                </div>
                <div className="flex justify-between">
                  <span>KNEE L/R</span>
                  <span className="text-white">
                    {tel ? `${tel.kneeLDeg.toFixed(1)} / ${tel.kneeRDeg.toFixed(1)}` : '1.1 / 1.1'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-5 text-[12px] leading-relaxed text-[#C8CDD8]">
            {topic === 'froude' && (
              <>
                <h3 className="text-sm font-bold uppercase tracking-wide text-white">
                  01 / Kausalitas Tongkat & Bilangan Froude
                </h3>
                <p>
                  Perintah kecepatan tidak langsung menggeser koordinat badan. Vektor condong dimiringkan lebih dulu
                  melalui pegas teredam kritis 2D tertutup, lalu percepatan translasi lahir langsung dari selisih sudut
                  condong terhadap sudut tunak Froude:
                </p>
                <pre className="overflow-x-auto border border-[#242832] bg-[#0B0D11] p-3.5 font-mono text-[11px] text-[#E6E8EE]">{`theta_ss(v) = arcsin( clamp(0.30 * v / sqrt(g * L_com), 0, 0.95) )
lean_target = dir(v_d) * theta_ss(|v_d|) + 0.09 * (v_d - v)
lean        = CriticallyDampedSpring2D(lean, lean_target, omega = 11, dt)
accel       = 0.85 * g * (lean - dir(v) * theta_ss(|v|)) - brake * v`}</pre>
              </>
            )}

            {topic === 'gait' && (
              <>
                <h3 className="text-sm font-bold uppercase tracking-wide text-white">
                  02 / Zero-Slip Stance & Lari Micro-Hop
                </h3>
                <p>
                  Frekuensi ayun kaki dibatasi pada <code>f_max = 1.75 Hz</code> (batas jalan{' '}
                  <code>{tel ? tel.walkMax.toFixed(2) : '2.66'} m/s</code>). Saat <code>v &gt; V_WALK_MAX</code>,
                  faktor tumpu <code>beta &lt; 0.5</code> sehingga setiap langkah diakhiri lompatan parabola di mana
                  kedua kaki lepas dari tanah:
                </p>
                <pre className="overflow-x-auto border border-[#242832] bg-[#0B0D11] p-3.5 font-mono text-[11px] text-[#E6E8EE]">{`// Touchdown mengunci telapak di ruang dunia (0.000 cm selip):
leg.planted = leg.land

// Saat v > V_WALK_MAX:
T_flight = (1 - 2 * beta) / (2 * f_max)
H_hop    = hopGain * g * T_flight^2 / 8
y_hop(w) = 4 * H_hop * w * (1 - w)   // live: +${tel ? tel.hopCm.toFixed(1) : '0.0'} cm`}</pre>
              </>
            )}

            {topic === 'terrain' && (
              <>
                <h3 className="text-sm font-bold uppercase tracking-wide text-white">
                  03 / Heightfield Analitik Eksak & Busur Anti-Tabrak
                </h3>
                <p>
                  Tinggi rintangan dievaluasi dari fungsi primitif analitik <code>h(x,z) = max_i h_i(x,z)</code> yang
                  sama persis dengan pembentuk geometri 3D. Sebelum mengayun, <code>planArc</code> menyampel 5 titik di
                  sepanjang lintasan agar telapak otomatis terangkat melewati bibir anak tangga:
                </p>
                <pre className="overflow-x-auto border border-[#242832] bg-[#0B0D11] p-3.5 font-mono text-[11px] text-[#E6E8EE]">{`h_ramp(t) = H * (3*t^2 - 2*t^3)
H_arc     = max_i ( (h_terrain(s_i) + ankleH + margin - base(s_i)) / sin(pi * s_i) )
G_body    = Spring( (w_L * y_L + w_R * y_R) / (w_L + w_R), omega = 9 )`}</pre>
              </>
            )}

            {topic === 'ik' && (
              <>
                <h3 className="text-sm font-bold uppercase tracking-wide text-white">
                  04 / Two-Bone IK Hukum Kosinus & Kaki L Rapat Tanah
                </h3>
                <p>
                  Sendi lutut dan siku diselesaikan lewat Hukum Kosinus dan proyeksi ortogonal Gram-Schmidt dengan akar
                  positif <code>+sqrt(1 - cos^2(alpha))</code> sehingga hanya menekuk patah satu arah:
                </p>
                <pre className="overflow-x-auto border border-[#242832] bg-[#0B0D11] p-3.5 font-mono text-[11px] text-[#E6E8EE]">{`cos(alpha) = clamp((L1^2 + d^2 - L2^2) / (2 * L1 * d), -1, 1)
mid        = root + L1 * ( u * cos(alpha) + normalize(P_ortho) * sqrt(1 - cos^2(alpha)) )
soleAnkle  = ankle + downFoot * (ankleH - footRadius)`}</pre>
              </>
            )}

            {topic === 'coupled' && (
              <>
                <h3 className="text-sm font-bold uppercase tracking-wide text-white">
                  05 / Tangan Kontralateral & Reaksi Override FK/IK
                </h3>
                <p>
                  Tangan mengayun kontralateral dari sudut paha lawan tanpa mempengaruhi badan. Saat override FK/IK
                  diaktifkan, panggul dan torso mengkompensasi secara otomatis:
                </p>
                <pre className="overflow-x-auto border border-[#242832] bg-[#0B0D11] p-3.5 font-mono text-[11px] text-[#E6E8EE]">{`sway_ext    = clamp(0.20 * (lift_R - lift_L), -0.07, +0.07)
torso_roll -= 1.5 * sway_ext
torso_pitch -= 0.35 * kick_forward - 0.20 * arm_reach
head_pitch  = -0.62 * torso_pitch`}</pre>
              </>
            )}

            {topic === 'gpu' && (
              <>
                <h3 className="text-sm font-bold uppercase tracking-wide text-white">
                  06 / Akumulator 120Hz & Pipeline Lensa GPU
                </h3>
                <p>
                  Simulasi dipisahkan dari <em>render loop</em> dengan <code>FIXED_DT = 1/120 s</code>, sedangkan lensa
                  memakai <code>BokehPass</code> Z-depth dan akumulasi shutter temporal <code>HalfFloatType</code>:
                </p>
                <pre className="overflow-x-auto border border-[#242832] bg-[#0B0D11] p-3.5 font-mono text-[11px] text-[#E6E8EE]">{`FOV_deg   = 2 * atan(24 / (2 * focal_mm)) * (180 / pi)  // ${settings ? settings.focal.toFixed(0) : '35'}mm <-> ${settings ? settings.fov.toFixed(1) : '37.8'} deg
k_shutter = strength ^ (dt * 60)
outColor  = mix(newFrame, prevAccum, k_shutter)`}</pre>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
