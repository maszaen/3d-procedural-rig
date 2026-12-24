import { evaluateActiveShot, fromProject } from './cameraEval';
import type { RigmoProject } from './rigmoFormat';

const rate = 48000;
const cache = new WeakMap<RigmoProject, { signature: string; buffer: AudioBuffer }>();

// Measure translation before handheld shake. Each cut has its own attack and tail,
// so a jump to a different camera never turns into a gust.
function windEnvelope({ cinematography, fps, duration }: RigmoProject) {
  const drive = new Float32Array(duration + 1);
  const poses = fromProject(() => Array.from({ length: duration }, (_, f) => evaluateActiveShot(cinematography, f)));
  for (let start = 0, end; start < duration; start = end) {
    end = start + 1;
    while (end < duration && poses[end].cutId === poses[start].cutId) end++;
    let level = 0;
    for (let f = start; f < end; f++) {
      const a = poses[f].rawEye;
      const b = poses[Math.min(f + 1, end - 1)].rawEye;
      const speed = fps * Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const target = Math.max(0, (speed - 2) / (speed + 52));
      const tau = target > level ? .10 : .21;
      level += (target - level) * (1 - Math.exp(-1 / (fps * tau)));
      drive[f] = level * Math.min(1, (f - start) / (.12 * fps), (end - f) / (.24 * fps));
    }
  }
  return drive;
}

// Fixed seed and sample clock keep the editor, timeline seeks and offline export identical.
export function cameraWindBuffer(project: RigmoProject): AudioBuffer {
  const { duration, fps, cinematography } = project;
  const signature = JSON.stringify([duration, fps, cinematography]);
  const existing = cache.get(project);
  if (existing?.signature === signature) return existing.buffer;
  const drive = windEnvelope(project);
  const length = Math.round(rate * duration / fps);
  const buffer = new AudioBuffer({ length, sampleRate: rate, numberOfChannels: 2 });
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  // A common low rush plus a softer, wider layer. Open the upper band gradually
  // with speed, rolling off the hiss and removing sub-bass on both channels.
  let seed = 0x771ce;
  function air() {
    let bass = 0, body = 0, high = 0, out = 0;
    return (speed: number) => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      const noise = seed / 2147483648;
      bass += .009 * (noise - bass);
      body += (.023 + .04 * speed) * (noise - body);
      high += (.09 + .16 * speed) * (noise - high);
      out += .18 * (body - bass + (.12 + .15 * speed) * (high - body) - out);
      return out;
    };
  }
  const centre = air(), side = air();
  for (let i = 0; i < length; i++) {
    const frame = i * fps / rate, j = Math.floor(frame);
    const speed = drive[j] + (drive[j + 1] - drive[j]) * (frame - j);
    const gain = .19 * speed;
    const mid = gain * centre(speed);
    const width = gain * .48 * side(speed);
    left[i] = mid + width;
    right[i] = mid - width;
  }
  cache.set(project, { signature, buffer });
  return buffer;
}
