import { spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Input, FilePathSource, MP4 } from 'mediabunny';
import ffmpeg from '@ffmpeg-installer/ffmpeg';
import { atomic, shots } from './motion-cache.mjs';

const w = 320,
  h = 180,
  cols = 6,
  stride = w * 3,
  size = stride * h;
export async function filmSheets(project, scene, path, range, dir, only) {
  if (![project, scene].every((id) => /^[\w-]+$/.test(id))) throw Error('Expected project and scene');
  const doc = JSON.parse(readFileSync(join('projects', project, 'scenes', scene + '.json'), 'utf8'));
  const cuts = shots(doc),
    [a, b] = range ? range.split('-').map(Number) : [0, doc.duration - 1];
  if ((range !== undefined && !/^\d+-\d+$/.test(range)) || a > b || b >= doc.duration || only?.some((id) => !cuts[id - 1]))
    throw Error('Invalid range or shot');
  const input = new Input({ formats: [MP4], source: new FilePathSource(path) });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || (await track.getDisplayWidth()) * 9 !== (await track.getDisplayHeight()) * 16) throw Error('Expected 16:9 video');
    const stats = await track.computePacketStats();
    if (stats.packetCount !== b - a + 1 || Math.abs(stats.averagePacketRate - 24) > 0.0001)
      throw Error('Expected 24 fps and ' + (b - a + 1) + ' frames');
  } finally {
    input.dispose();
  }
  const filter =
    "scale=320:180,drawtext=text='%{n}':start_number=" + a + ':fontsize=16:fontcolor=yellow:borderw=2:bordercolor=black:x=6:y=6';
  const ff = spawn(
    ffmpeg.path,
    [
      '-loglevel',
      'error',
      '-xerror',
      '-i',
      path,
      '-map',
      '0:v:0',
      '-vsync',
      '0',
      '-vf',
      filter,
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      '-',
    ],
    { stdio: ['ignore', 'pipe', 'inherit'] }
  );
  const done = new Promise((resolve) => ff.on('error', resolve).on('close', resolve));
  const tile = Buffer.alloc(size),
    sheet = Buffer.alloc(size * 48);
  let used = 0,
    n = 0,
    f = a,
    cut = 0;
  try {
    for await (const chunk of ff.stdout) {
      for (let pos = 0; pos < chunk.length; ) {
        const bytes = chunk.copy(tile, used, pos, pos + size - used);
        used += bytes;
        pos += bytes;
        if (used < size) continue;
        used = 0;
        if (f > b) throw Error('Too many frames');
        while (cuts[cut].to < f) cut++;
        const { id, to } = cuts[cut];
        if (!only || only.includes(id)) {
          const start = (Math.floor(n / cols) * h * cols + (n % cols)) * stride;
          for (let y = 0; y < h; y++) tile.copy(sheet, start + y * stride * cols, y * stride, (y + 1) * stride);
          n++;
          if (n === 48 || f === to || f === b) {
            const rows = Math.ceil(n / cols);
            const jpeg = spawnSync(
              ffmpeg.path,
              [
                '-loglevel',
                'error',
                '-f',
                'rawvideo',
                '-pix_fmt',
                'rgb24',
                '-s',
                cols * w + 'x' + rows * h,
                '-i',
                '-',
                '-frames:v',
                '1',
                '-q:v',
                '2',
                '-f',
                'mjpeg',
                '-',
              ],
              { input: sheet.subarray(0, rows * cols * size), maxBuffer: 16 * 1024 * 1024 }
            );
            if (jpeg.status !== 0) throw jpeg.error ?? Error(String(jpeg.stderr));
            const name = join(dir, 'shot' + String(id).padStart(2, '0') + '_' + (f - n + 1) + '-' + f + '.jpg');
            atomic(name, jpeg.stdout);
            console.log(name);
            n = 0;
            sheet.fill(0);
          }
        }
        f++;
      }
    }
    if ((await done) || used || f !== b + 1) throw Error('Incomplete decode: ' + (f - a) + ' frames');
  } finally {
    if (ff.exitCode === null) ff.kill();
  }
}
