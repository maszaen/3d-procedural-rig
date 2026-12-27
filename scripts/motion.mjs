import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { actingHost } from './acting-host.mjs';
import { atomic, dependencies, hash, imageName, load, sample, save, shots, status, verified } from './motion-cache.mjs';

const [project, scene, ...args] = process.argv.slice(2);
if (![project, scene].every((x) => x && /^[\w-]+$/.test(x))) throw Error('Expected project and scene IDs');
for (const arg of args) {
  if (!/^--(acting|refresh|scan)$|^--(shots|contact|step)=.+$/.test(arg)) throw Error('Invalid option ' + arg);
}
const option = (k) => args.find((x) => x.startsWith('--' + k + '='))?.split('=')[1];
const profile = args.includes('--acting') ? 'acting' : 'fast',
  step = Number(option('step') ?? 6);
if (!Number.isSafeInteger(step) || step < 1) throw Error('Invalid step');
const scan = args.includes('--scan'),
  refresh = args.includes('--refresh');
const contacts = args
  .filter((x) => x.startsWith('--contact='))
  .map((x) => {
    const [a, b, from, to, max, ...extra] = x.slice(10).split(',');
    if (!a || !b || extra.length || ![from, to].every((v) => /^\d+$/.test(v)) || +from > +to || !Number.isFinite(+max) || !(+max > 0))
      throw Error('Invalid contact');
    return { a, b, from: +from, to: +to, max: +max };
  });
const doc = JSON.parse(readFileSync('projects/' + project + '/scenes/' + scene + '.json', 'utf8'));
if (contacts.some((c) => c.to >= doc.duration)) throw Error('Contact outside scene');
const all = shots(doc),
  root = join('renders/review-cache', project, scene, profile);
const folder = (id) => join(root, 'shot' + String(id).padStart(3, '0'));
const selection = option('shots') ?? 'tracked';
function selected() {
  if (selection === 'all') return all;
  if (selection === 'tracked') return all.filter((s) => existsSync(join(folder(s.id), 'motion.json')));
  const ids = new Set();
  for (const item of selection.split(',')) {
    if (!/^\d+(-\d+)?$/.test(item)) throw Error('Invalid shot range');
    const [a, b = a] = item.split('-').map(Number);
    if (a < 1 || b > all.length || a > b) throw Error('Shot out of range');
    for (let i = a; i <= b; i++) ids.add(i);
  }
  return all.filter((s) => ids.has(s.id));
}
const chosen = selected();
if (!chosen.length) throw Error('No tracked shots. Select --shots=1 or --shots=all');
const deps = dependencies(project, profile),
  request = hash(JSON.stringify([deps, doc, contacts]));
const report = { project, scene, profile, step, fps: 24, shots: [] };
let active;
async function page() {
  active ??= await actingHost({ project, scene, cin: doc.cinematography, fast: profile === 'fast' });
  return active.page;
}
try {
  for (const shot of chosen) {
    const path = join(folder(shot.id), 'motion.json'),
      old = load(path);
    let data = !refresh && load(path, request);
    if (!data) {
      const result = await (await page()).evaluate((input) => window.review.scan(input), { ...shot, contacts });
      data = { ...shot, renderer: deps.renderer, ...result };
      save(path, data, request);
    }
    if (active?.errors.length) throw Error(active.errors.join('\n'));
    const change = status(old, data),
      changed = data.frames.filter((v, i) => v !== old?.frames[i]).length;
    const dir = join(folder(shot.id), deps.renderer),
      checks = join(dir, 'checksums.json'),
      sums = load(checks) ?? {};
    const images = [],
      missing = [];
    if (!scan)
      for (const frame of sample(shot, step)) {
        const name = imageName(frame, data.frames[frame - shot.from]);
        images.push({ frame, name });
        if (!verified(join(dir, name), sums[name])) missing.push({ frame, name });
      }
    for (let i = 0; i < missing.length; i += 12) {
      const batch = missing.slice(i, i + 12);
      const urls = await (
        await page()
      ).evaluate(
        (fs) => window.review.render(fs),
        batch.map((m) => m.frame)
      );
      batch.forEach(({ name }, j) => {
        const bytes = Buffer.from(urls[j], 'base64');
        atomic(join(dir, name), bytes);
        sums[name] = hash(bytes);
      });
      save(checks, sums);
    }
    for (const image of images) image.checksum = sums[image.name];
    report.shots.push({ ...data, change, changed, images });
    console.log(
      'S' + shot.id,
      shot.from,
      shot.to,
      change,
      changed,
      'changed,',
      missing.length,
      'rendered,',
      images.length - missing.length,
      'reused',
      data.peaks
    );
  }
  if (active?.errors.length) throw Error(active.errors.join('\n'));
  atomic(join(root, 'report.json'), JSON.stringify(report));
  console.log(root, active ? 'browser used' : 'no browser');
} finally {
  await active?.host.close();
}
