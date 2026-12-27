import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { atomic, verified, imageName } from './motion-cache.mjs';
const path = process.argv[2],
  root = dirname(path);
const { shots } = JSON.parse(readFileSync(path, 'utf8'));
const frames = [];
for (const { id, renderer, images, distances, peaks, from, to, frames: hashes } of shots) {
  if (!images.length) throw Error('Render previews before creating a viewer');
  if (!/^[a-f0-9]{64}$/.test(renderer) || !Number.isInteger(id)) throw Error('Invalid shot');
  for (const { frame, name, checksum } of images) {
    if (name !== imageName(frame, hashes[frame - from])) throw Error('Invalid fingerprint');
    const bytes = verified(join(root, 'shot' + String(id).padStart(3, '0'), renderer, name), checksum);
    if (!bytes) throw Error('Missing or damaged JPEG: ' + name);
    frames.push({
      id,
      frame,
      to,
      src: 'data:image/jpeg;base64,' + bytes.toString('base64'),
      contacts: distances.filter((d) => d.frame === frame),
      warnings: frame === from ? peaks : null,
    });
  }
}
const html = readFileSync(new URL('./motion-view.html', import.meta.url), 'utf8');
const out = join(root, 'preview.html');
atomic(
  out,
  html.replace('/*DATA*/', () => JSON.stringify(frames).replaceAll('<', '\\u003c'))
);
console.log(out, frames.length, 'frames');
