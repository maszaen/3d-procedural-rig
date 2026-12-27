/**
 * Lihat scene tanpa membuka aplikasi. Data project tidak disentuh.
 *   npm run film -- at_first_light                                    daftar shot scene pertama
 *   npm run film -- at_first_light afl_01_jembatan --detik=3.5,10    gambar pada detik itu (atau --frame=84,240)
 *   npm run film -- at_first_light afl_01_jembatan --lembar          SEMUA frame, satu lembar bernomor per shot
 *   npm run film -- at_first_light afl_01_jembatan --lembar=5,6      shot ke-5 dan ke-6 saja
 *   npm run film -- at_first_light afl_01_jembatan --video           video pratinjau lengkap dengan suara
 *   pilihan: --lebar=1280  --keluar=folder (bawaan renders/tinjau/<scene>)  --lompat=2 (lembar: tiap dua frame)
 *            --rentang=240-480 (video: frame sebagian saja)
 */
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import ffmpeg from '@ffmpeg-installer/ffmpeg';
import { openApp } from './app.mjs';

const args = process.argv.slice(2), flag = (n) => args.find((a) => a === `--${n}` || a.startsWith(`--${n}=`)), value = (n) => flag(n)?.split('=')[1];
const [project, sceneId = ''] = args.filter((a) => !a.startsWith('--'));
if (!project) throw new Error('npm run film -- <project> [scene] [--detik=..|--frame=..|--lembar|--video]');
const list = (n) => value(n)?.split(',').map(Number), bytes = (url) => Buffer.from(url.split(',').pop(), 'base64');
const t0 = Date.now(), took = () => `${((Date.now() - t0) / 1000).toFixed(0)} dtk`;
if (flag('dari-video')) {
  if (!flag('lembar') || !value('dari-video') || flag('lompat')) throw Error('Use --lembar --dari-video=file.mp4 without --lompat');
  const { filmSheets } = await import('./film-sheets.mjs');
  await filmSheets(project, sceneId, value('dari-video'), value('rentang'), value('keluar') ?? join('renders', 'tinjau', sceneId), list('lembar'));
} else await renderFilm();

async function renderFilm() {
  const { page, errors, close } = await openApp({ width: 1280, height: 800 });
  try {
    const film = await page.evaluate(([p, s, w]) => window.rigmo.film.open(p, s, w), [project, sceneId, Number(value('lebar')) || 1280]);
    const dir = value('keluar') ?? join('renders', 'tinjau', film.scene);
    mkdirSync(dir, { recursive: true });
    console.log(`${film.title}: ${film.frames} frame, ${film.w}×${film.h}, ${film.shots.length} shot (${took()})`);
    const save = (name, url) => {
      writeFileSync(join(dir, name), bytes(url));
      console.log('  ' + join(dir, name));
    };
    const stills = list('frame') ?? list('detik')?.map((s) => Math.round(s * film.fps));
    if (stills) {
      for (const f of stills) save(`${String(f).padStart(5, '0')}.jpg`, await page.evaluate((f) => window.rigmo.film.frame(f, 0.92, true), f));
    } else if (flag('lembar')) {
      const only = list('lembar'), skip = Number(value('lompat')) || 1, COLS = 6, PER = 48;
      for (const [i, shot] of film.shots.entries()) {
        if (only && !only.includes(i + 1)) continue;
        const frames = [];
        for (let f = shot.from; f <= shot.to; f += skip) frames.push(f);
        for (let k = 0; k < frames.length; k += PER) {
          const part = frames.slice(k, k + PER), url = await page.evaluate(([fs, c]) => window.rigmo.film.sheet(fs, c), [part, COLS]);
          save(`shot${String(i + 1).padStart(2, '0')}_${part[0]}-${part[part.length - 1]}.jpg`, url);
        }
      }
    } else if (flag('video')) {
      const wav = join(dir, 'suara.wav'), out = join(dir, `${film.scene}.mp4`);
      const [a, b] = value('rentang')?.split('-').map(Number) ?? [0, film.frames - 1];
      if (![a,b].every(Number.isSafeInteger) || a<0 || b<a || b>=film.frames) throw Error('Invalid video range');
      const ff = spawn(ffmpeg.path, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(film.fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', join(dir, 'gambar.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
      const done = new Promise((ok, no) => ff.on('close', (c) => (c ? no(new Error('ffmpeg gagal')) : ok())).on('error', () => no(new Error('ffmpeg tidak ditemukan'))));
      for (let f = a; f <= b; f += 8) {
        const urls = await page.evaluate(([from, to]) => Array.from({ length: to - from }, (_, i) => window.rigmo.film.frame(from + i, 0.94, true)), [f, Math.min(b + 1, f + 8)]);
        for (const u of urls) if (!ff.stdin.write(bytes(u))) await new Promise((r) => ff.stdin.once('drain', r));
        if ((f - a) % 240 === 0) console.log(`  ${f}/${b} (${took()})`);
      }
      ff.stdin.end();
      await done;
      writeFileSync(wav, bytes(await page.evaluate(() => window.rigmo.film.sound())));
      await new Promise((ok, no) => spawn(ffmpeg.path, ['-y', '-loglevel', 'error', '-i', join(dir, 'gambar.mp4'), '-ss', String(a / film.fps), '-t', String((b - a + 1) / film.fps), '-i', wav, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out], { stdio: 'inherit' }).on('close', (c) => (c ? no(new Error('ffmpeg gagal')) : ok())));
      for (const f of [wav, join(dir, 'gambar.mp4')]) rmSync(f);
      console.log('  ' + out);
    } else for (const [i, s] of film.shots.entries()) console.log(`  ${String(i + 1).padStart(2)}  ${String(s.from).padStart(5)}-${String(s.to).padEnd(5)}  ${((s.to - s.from + 1) / film.fps).toFixed(1).padStart(5)} dtk  ${s.name}`);
    if (errors.length) console.log('GALAT di halaman:', errors.slice(0, 5).join(' | '));
    console.log('selesai', took());
  } finally {
    await close();
  }
}
