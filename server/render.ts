/**
 * Render film: browser mengirim potongan video H.264 yang langsung ditulis ke disk, lalu audio per scene digabung
 * menjadi `renders/<job>/<job>.mp4` (+ subtitle).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import type { IncomingMessage } from 'node:http';

interface Job {
  state: string;
  log: string;
  out?: string;
  stream?: fs.WriteStream;
  frames: number;
}

export const readBody = async (req: IncomingMessage) => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return Buffer.concat(chunks);
};

export function renderRoutes(root: string) {
  const jobs = new Map<string, Job>();
  return async (req: IncomingMessage, url: URL, send: (code: number, body: unknown) => void) => {
    const job = url.searchParams.get('job') ?? '', step = url.pathname.split('/').pop();
    if (!/^[\w-]{1,80}$/.test(job)) return send(400, { error: 'job tidak valid' });
    const dir = path.join(root, job), entry = jobs.get(job);
    if (step === 'status') return send(200, entry ? { state: entry.state, out: entry.out, log: entry.log, frames: entry.frames } : { state: 'unknown' });
    if (req.method !== 'POST') return send(405, { error: 'method' });
    if (step === 'start') {
      entry?.stream?.end();
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
      jobs.set(job, { state: 'rendering', log: '', stream: fs.createWriteStream(path.join(dir, 'video.h264')), frames: 0 });
      return send(200, { ok: true, dir });
    }
    if (step === 'file') {
      const name = url.searchParams.get('name') ?? '';
      if (!/^(audio_\d{3}\.wav|subtitles\.srt|snap_[\w-]{1,60}\.png)$/.test(name)) return send(400, { error: 'nama file' });
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, name), await readBody(req));
      return send(200, { ok: true });
    }
    if (step === 'cancel') {
      entry?.stream?.end();
      if (entry) entry.state = 'cancelled';
      return send(200, { ok: true });
    }
    if (!entry?.stream) return send(409, { error: 'job belum dimulai' });
    const { stream } = entry;
    if (step === 'chunk') {
      const body = await readBody(req);
      if (!stream.write(body)) await new Promise<void>((r) => stream.once('drain', () => r()));
      entry.frames++;
      return send(200, { ok: true });
    }
    if (step === 'finish') {
      const fps = Number(url.searchParams.get('fps')) || 24, out = path.join(dir, `${job}.mp4`);
      Object.assign(entry, { state: 'encoding', out });
      await new Promise((r) => stream.end(r));
      const args = ['-y', '-framerate', String(fps), '-f', 'h264', '-i', path.join(dir, 'video.h264')];
      const parts = fs.readdirSync(dir).filter((f) => /^audio_\d{3}\.wav$/.test(f)).sort();
      if (parts.length) {
        const list = path.join(dir, 'audio_list.txt');
        fs.writeFileSync(list, parts.map((f) => `file '${path.join(dir, f).split(path.sep).join('/')}'`).join('\n'));
        args.push('-f', 'concat', '-safe', '0', '-i', list, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '256k');
      }
      args.push('-c:v', 'copy', '-movflags', '+faststart', out);
      const mux = spawn('ffmpeg', args, { windowsHide: true });
      mux.stderr.on('data', (d: Buffer) => (entry.log = (entry.log + String(d)).slice(-4000)));
      mux.on('error', () => (entry.state = 'error: ffmpeg tidak ditemukan'));
      mux.on('close', (c) => {
        entry.state = c === 0 ? 'done' : `error ${c}`;
        if (c === 0) fs.rmSync(path.join(dir, 'video.h264'), { force: true });
      });
      return send(200, { ok: true, out });
    }
    return send(404, { error: 'endpoint' });
  };
}
