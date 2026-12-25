/** Buat ulang suara satu film akting:
 *    npm run suara -- jack_benny/kunci keluar.mp3            jadwal dari kodenya, lalu ucapan, efek, musik, dan suasananya
 *    npm run suara -- jack_benny/kunci keluar.mp3 lapisan    tiap lapisan juga disimpan terpisah di folder ini
 *  Isi campurannya ditulis di projects/<project>/skrip/<film>/suara.py, mesinnya campur.py di folder ini.
 *  Butuh Python dengan numpy, scipy, mido, dan soundfile (RIGMO_PYTHON kalau bukan `python3`), ffmpeg, fluidsynth, dan bank
 *  instrumen FluidR3_GM.sf2 (RIGMO_SF2 kalau letaknya lain). */
import { spawnSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';
import { tempDir } from '../bundle.mjs';

const [film, out, stems] = process.argv.slice(2);
if (!film || !out) throw new Error('npm run suara -- <project>/<film> <keluar.mp3> [folder lapisan]');
const [home, part] = film.split('/'), script = join('projects', home, 'skrip', part, 'suara.py');
if (!existsSync(script)) throw new Error(`${script} belum ada. Contohnya projects/jack_benny/skrip/kunci/suara.py`);
const sf2 = [process.env.RIGMO_SF2, '/usr/share/sounds/sf2/FluidR3_GM.sf2', '/usr/share/soundfonts/FluidR3_GM.sf2', 'C:/soundfonts/FluidR3_GM.sf2'].find((p) => p && existsSync(p));
if (!sf2) throw new Error('FluidR3_GM.sf2 tidak ketemu. Tulis letaknya di RIGMO_SF2.');
const python = process.env.RIGMO_PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3'), dir = tempDir(), plan = join(dir, 'jadwal.json');
const step = (cmd, args, env) => { const r = spawnSync(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } }); if (r.error) throw r.error; if (r.status) throw new Error(`${cmd} berhenti dengan kode ${r.status}`); };
let failed = '';
try {
  step(process.execPath, ['scripts/run.mjs', 'scripts/suara/jadwal.ts', film, plan]);
  step(python, [script, plan, sf2, resolve(out), ...(stems ? [resolve(stems)] : [])], { PYTHONDONTWRITEBYTECODE: '1', PYTHONPATH: [resolve('scripts/suara'), process.env.PYTHONPATH].filter(Boolean).join(delimiter) });
} catch (e) {
  failed = e.message;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
if (failed) { console.error(failed); process.exit(1); }
