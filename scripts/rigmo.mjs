/**
 * Rigmo dari baris perintah. Dikerjakan oleh aplikasi yang sedang terbuka, jadi hasilnya langsung terlihat di layar.
 *
 *   rigmo status                                    apa yang sedang terbuka
 *   rigmo daftar                                    semua project dan scene
 *   rigmo buka <project> [scene]
 *   rigmo gambar [project] [scene] --detik=3,8      gambar film pada detik itu (atau --frame=90,170)
 *   rigmo gambar --lembar                           satu lembar, tengah tiap shot
 *         pilihan: --lebar=1280  --keluar=folder
 *   rigmo jalankan <berkas.ts>                      ubah project dengan kode: export default ({ session, stage }) => ...
 *   rigmo render --keluar=film.mp4                  pilihan: --ukuran=720|1080|1440|2160  --scene  --dari=0 --sampai=120
 *                                                   --cepat = tepi tidak dihaluskan
 *
 * Mengedit file di projects/ juga langsung tampil di aplikasi, tanpa perintah apa pun.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { dirname, join, resolve } from 'node:path';

const argv = process.argv.slice(2), flag = (n) => argv.find((a) => a === `--${n}` || a.startsWith(`--${n}=`)), value = (n) => flag(n)?.split('=').slice(1).join('=');
const [verb = 'bantuan', ...rest] = argv.filter((a) => !a.startsWith('--')), numbers = (n) => value(n)?.split(',').map(Number);
const fail = (text) => {
  console.error(text);
  process.exit(1);
};

/** Folder kerja: yang terdekat ke atas dari sini. */
function home() {
  for (let d = process.cwd(); ; d = dirname(d)) {
    if (existsSync(join(d, 'projects')) || existsSync(join(d, 'rigmo-data'))) return d;
    if (dirname(d) === d) return process.cwd();
  }
}
const root = home(), door = () => {
  try {
    const d = JSON.parse(readFileSync(join(root, 'rigmo-data', 'pintu.json'), 'utf8'));
    process.kill(d.pid, 0);
    return d;
  } catch {
    return null;
  }
};

const send = ({ address, key }, name, args) => new Promise((done, no) => {
  const r = http.request(`${address}/__rigmo_order?name=${name}`, { method: 'POST', headers: { 'X-Rigmo-Key': key } }, (res) => {
    const parts = [];
    res.on('data', (c) => parts.push(c)).on('end', () => done(JSON.parse(Buffer.concat(parts).toString('utf8'))));
  });
  r.on('error', no).end(JSON.stringify(args));
});

async function ask(name, args = {}) {
  let to = door();
  if (!to && process.env.RIGMO_APP) {
    console.error('Membuka Rigmo...');
    const { ELECTRON_RUN_AS_NODE: _, ...env } = process.env;
    spawn(process.env.RIGMO_APP, [], { detached: true, stdio: 'ignore', env }).unref();
    for (let i = 0; !to && i < 240; i++) (await new Promise((r) => setTimeout(r, 250)), (to = door()));
  }
  if (!to) fail(`Rigmo belum terbuka untuk folder ${root}.\nBuka aplikasinya dulu${existsSync(join(root, 'package.json')) ? ' (npm run desktop)' : ''}, lalu ulangi.`);
  const got = await send(to, name, args).catch((e) => fail(`Rigmo tidak menjawab: ${e.message}`));
  if (got.error) fail(got.error);
  return got;
}
const show = ({ ok: _, ...o }) => console.log(JSON.stringify(o, null, 1));

if (verb === 'status') show(await ask('status'));
else if (verb === 'daftar') for (const p of (await ask('list')).projects) console.log(`${p.id}  "${p.title}"\n  scene: ${p.scenes.join(', ')}${p.map ? `\n  map: ${p.map}` : ''}`);
else if (verb === 'buka') show(await ask('open', { project: rest[0], scene: rest[1] }));
else if (verb === 'gambar') {
  const got = await ask('picture', { project: rest[0], scene: rest[1], frames: numbers('frame'), seconds: numbers('detik'), width: Number(value('lebar')) || undefined, sheet: !!flag('lembar') });
  const dir = resolve(value('keluar') ?? join(root, 'renders', 'tinjau', got.scene));
  mkdirSync(dir, { recursive: true });
  console.log(`${got.title}: ${got.frames} frame, ${got.shots.map((s, i) => `shot ${i + 1} ${s.from}-${s.to} ${s.name}`).join(' | ')}`);
  for (const p of got.pictures) {
    writeFileSync(join(dir, `${p.name}.jpg`), Buffer.from(p.data.split(',').pop(), 'base64'));
    console.log(join(dir, `${p.name}.jpg`));
  }
} else if (verb === 'jalankan') {
  if (!rest[0] || !existsSync(rest[0])) fail(`Berkasnya tidak ada: ${rest[0] ?? '(kosong)'}`);
  show(await ask('run', { file: resolve(rest[0]) }));
} else if (verb === 'render') {
  const out = value('keluar');
  const got = await ask('render', { out: out && resolve(out.endsWith('.mp4') ? out : `${out}.mp4`), size: Number(value('ukuran')) || undefined, scope: flag('scene') ? 'current' : undefined, from: numbers('dari')?.[0] ?? (flag('sampai') ? 0 : undefined), to: numbers('sampai')?.[0], smooth: !flag('cepat') });
  for (let last = -1; ; await new Promise((r) => setTimeout(r, 1000))) {
    const { render: r } = await ask('status');
    if (!r || r.state === 'cancelled') fail('Render dibatalkan.');
    if (r.state === 'error') fail(r.message);
    if (r.state === 'done') break;
    if (Math.floor(r.progress / 10) !== last) console.log(`${r.progress}% ${r.message ?? ''}`), (last = Math.floor(r.progress / 10));
  }
  console.log(`${got.frames} frame tersimpan: ${got.out}`);
} else console.log(readFileSync(new URL(import.meta.url), 'utf8').split('*/')[0].replace(/^\/\*\*|^ \* ?/gm, '').trim());
