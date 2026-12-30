import { waterEntry } from 'rigmo/assets/waterEntry';
import { Vector3 } from 'three';
import { stage, track, IMPACT, WATER, jack } from './panggung';

export function splash() {
  stage.add((set) => {
    const q = track.samples[IMPACT - track.from],
      velocity = new Vector3(0, q[13], q[12]);
    const center = jack.part('LF', IMPACT).lerp(jack.part('RF', IMPACT), 0.5);
    center.y = WATER;
    const entry = waterEntry(center, velocity, 1887);
    set.add(entry.group);
    return (t) => entry.update((t - IMPACT) / track.fps);
  });
}
