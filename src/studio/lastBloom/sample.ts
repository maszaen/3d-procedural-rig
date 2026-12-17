import { blendHorseSnapshots, type HorseSnapshot } from '../../sim/horseLocomotion';
import { blendBakedWorldPoses, createWorldPose, type WorldPose } from '../../sim/worldPose';

// The controller reuses the same hoof objects at 120 Hz. Each retained pose
// must own its contacts or interpolation will read the final stride everywhere.
export function captureHorse(s: HorseSnapshot) {
  const hooves = structuredClone(s.hooves);
  return { ...s, hooves, hoovesWorld: hooves };
}
export function sampler() {
  const pose = createWorldPose();
  let scratch: ReturnType<typeof captureHorse>;
  return {
    rider(a: WorldPose, b: WorldPose, alpha: number) {
      return alpha === 0 ? a : blendBakedWorldPoses(a, b, alpha, pose);
    },
    horse(a: ReturnType<typeof captureHorse>, b: HorseSnapshot, alpha: number) {
      if (!alpha) return a;
      scratch ??= captureHorse(a);
      blendHorseSnapshots(a, b, alpha, scratch);
      return scratch;
    },
  };
}
