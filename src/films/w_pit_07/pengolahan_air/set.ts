/** W.Pit 07 · Pengolahan air: operator PAC, flok, cahaya di pipa, dan kolam yang menyala, semuanya menurut jam film. */
import { MathUtils, type CatmullRomCurve3, type Mesh, type ShaderMaterial } from 'three';
import { flowGlow } from '../../../assets/flowGlow';
import { ponds } from '../../../sim/wPit07/plan';
import { registerFilmSet } from '../../../studio/filmSets';
import { FPS } from '../../../studio/scene';

const { clamp, smoothstep, smootherstep } = MathUtils;
const LAST = 1196;

/** Flok melambat saat kamera berhenti di dekatnya, lalu selesai mengendap sebelum lensa keluar dari air. Dihitung
 *  langsung dari frame, jadi scrub dan putar menghasilkan gambar yang sama. */
function settled(frame: number) {
  const from = 576, to = 705, slow = 670, ease = 14, speed = 0.2, rise = 740, clear = 790;
  let f = frame;
  if (frame >= clear) f = to;
  else if (frame > slow) {
    const past = frame - slow, u = Math.min(past / ease, 1), brake = ease * (u - u ** 3 + 0.5 * u ** 4);
    const rest = to - slow - speed * (clear - slow) - ((1 - speed) * ease) / 2;
    f = slow + speed * past + (1 - speed) * brake + rest * Math.max(0, (frame - rise) / (clear - rise)) ** 3;
  }
  return clamp((f - from) / (to - from), 0, 1);
}

registerFilmSet('wp07_pengolahan_air', {
  build({ root, acts }) {
    const plant = root.getObjectByName('Sistem pengolahan air')!;
    const glow = flowGlow(plant.userData.wpFlowPath as CatmullRomCurve3);
    root.add(glow.mesh);
    // Urutan kolam di denah = urutan aliran, dari titik injeksi PAC sampai pintu air.
    const shine = ponds.map(({ name }) => ((root.getObjectByName(name) as Mesh).material as ShaderMaterial).uniforms.highlight);
    return {
      update(t) {
        const f = clamp(t * FPS, 0, LAST), sec = f / FPS;
        acts!.operator(f);
        acts!.flok(settled(f));
        glow.set(sec, 0.012 + 1.025 * smootherstep(f, 187, 299), smoothstep(f, 180, 195) * (1 - smoothstep(f, 283, 299)));
        shine.forEach((light, i) => {
          const age = sec - 284 / FPS - i * 0.1;
          light.value = age > 0 && age < 0.2 ? 0.9 * Math.sin((Math.PI * age) / 0.2) ** 2 : 0;
        });
      },
      hide() {
        acts!.operator(0);
        acts!.flok(0);
        shine.forEach((light) => (light.value = 0));
        glow.dispose();
      },
    };
  },
});
