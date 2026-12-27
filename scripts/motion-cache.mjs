import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';

export const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
export function atomic(path, bytes) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = path + '.' + randomUUID() + '.tmp';
  writeFileSync(tmp, bytes);
  renameSync(tmp, path);
}
export function save(path, data, request) {
  atomic(path, JSON.stringify({ data, request, checksum: hash(JSON.stringify(data)) }));
}
export function load(path, request) {
  try {
    const m = JSON.parse(readFileSync(path, 'utf8'));
    if ((request === undefined || m.request === request) && m.checksum === hash(JSON.stringify(m.data))) return m.data;
  } catch (e) {
    if (e.code !== 'ENOENT' && !(e instanceof SyntaxError)) throw e;
  }
}
export function verified(path, checksum) {
  if (!checksum) return;
  try {
    const bytes = readFileSync(path);
    if (hash(bytes) === checksum) return bytes;
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
}
export function imageName(frame, fingerprint) {
  if (!Number.isSafeInteger(frame) || frame < 0 || !/^[0-9a-f]{64}$/.test(fingerprint)) throw Error('Invalid review frame');
  return String(frame).padStart(6, '0') + '-' + fingerprint + '.jpg';
}
export function shots({ duration, fps, cinematography: { cuts } }) {
  if (fps !== 24 || !Number.isInteger(duration) || cuts[0]?.frame !== 0) throw Error('Expected 24 fps with cuts from frame 0');
  return cuts.map(({ frame: from }, i) => {
    const to = (cuts[i + 1]?.frame ?? duration) - 1;
    if (!Number.isInteger(from) || from > to || to >= duration) throw Error('Invalid cut');
    return { id: i + 1, from, to };
  });
}
export function sample({ from, to }, step) {
  if (!Number.isSafeInteger(step) || step < 1) throw Error('Invalid step');
  const frames = [];
  for (let f = from; f < to; f += step) frames.push(f);
  return [...frames, to];
}
export function status(old, next) {
  if (!old) return 'new';
  if (old.from !== next.from || old.to !== next.to) return 'cut';
  if (old.renderer !== next.renderer) return 'renderer';
  return next.frames.some((v, i) => v !== old.frames[i]) ? 'motion' : 'same';
}
export function dependencies(project, profile) {
  const renderer = [profile],
    motion = [];
  function visit(path) {
    if (statSync(path).isDirectory()) {
      for (const name of readdirSync(path).sort()) visit(join(path, name));
      return;
    }
    const bytes = readFileSync(path);
    const acting =
      path === 'src/studio/acting/inspect.ts' ||
      ((path.startsWith('src/sim/acting/') || path.startsWith('projects/')) &&
        path.endsWith('.ts') &&
        !/texture|shader|canvas|getContext\(/i.test(bytes.toString()));
    (acting ? motion : renderer).push([path, hash(bytes)]);
  }
  for (const path of [
    'src',
    'public',
    'server',
    'package-lock.json',
    'vite.config.ts',
    'projects/' + project + '/skrip',
    ...['app.mjs', 'acting-host.mjs', 'akting-page.js', 'motion-page.js', 'motion-cache.mjs', 'motion.mjs'].map((f) => 'scripts/' + f),
  ])
    visit(path);
  return { renderer: hash(JSON.stringify(renderer)), source: hash(JSON.stringify(motion)) };
}
