/**
 * Render film: halaman mengirim gambar mentah tiap bingkai, dikodekan di sini (server/encoder.ts), lalu disusun bersama
 * suara AAC menjadi satu MP4. Bahannya ditulis dulu ke `rigmo-data/render/<job>/`, jadi film panjang tidak memenuhi memori.
 *
 *   start (isi: tempat simpan, kosong = renders/<job>/<job>.mp4) → frame per bingkai → file (suara, subtitle) → finish
 *
 * Kalau pengodenya tidak bisa dijalankan, `start` menjawab `raw: false` dan halaman mengirim H.264 dari kartu grafisnya
 * sendiri: config → chunk per bingkai.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage } from 'node:http';
import { ALL_FORMATS, EncodedAudioPacketSource, EncodedPacket, EncodedPacketSink, EncodedVideoPacketSource, FilePathSource, FilePathTarget, Input, Mp4OutputFormat, Output } from 'mediabunny';
import { openEncoder, type Encoder } from './encoder';

interface Job {
  state: string;
  out: string;
  temp: string;
  encoder: Encoder | null;
  /* Tanpa pengode: H.264 dari halaman. */
  frames: Array<{ at: number; size: number; key: boolean }>;
  config?: VideoDecoderConfig;
  video?: fs.WriteStream;
}

export const readBody = async (req: IncomingMessage) => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return Buffer.concat(chunks);
};

/** H.264 yang dikirim halaman, satu per satu dari disk. */
async function* sent({ temp, frames }: Job, fps: number) {
  const file = await fs.promises.open(path.join(temp, 'video.bin'));
  try {
    let at = 0;
    for (const f of frames) {
      const data = new Uint8Array(f.size);
      await file.read(data, 0, f.size, at);
      at += f.size;
      yield new EncodedPacket(data, f.key ? 'key' : 'delta', f.at, 1 / fps);
    }
  } finally {
    await file.close();
  }
}

/** Gambar dan suara disusun berselang-seling menurut waktunya, supaya videonya lancar dari mana pun diputar. */
async function assemble(job: Job, fps: number) {
  const { temp, out, encoder } = job, part = `${out}.sementara`, sound = path.join(temp, 'audio.m4a');
  await encoder?.finish();
  const open = (file: string) => new Input({ source: new FilePathSource(file), formats: ALL_FORMATS });
  const picture = encoder ? open(path.join(temp, 'video.mp4')) : null, speech = fs.existsSync(sound) ? open(sound) : null;
  try {
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'reserve' }), target: new FilePathTarget(part) });
    const film = await picture?.getPrimaryVideoTrack(), video = new EncodedVideoPacketSource('avc');
    output.addVideoTrack(video, { frameRate: fps, maximumPacketCount: film ? (await film.computePacketStats()).packetCount : job.frames.length });
    const track = await speech?.getPrimaryAudioTrack(), audio = track && new EncodedAudioPacketSource('aac'), packets = track && new EncodedPacketSink(track).packets();
    if (audio) output.addAudioTrack(audio, { maximumPacketCount: (await track.computePacketStats()).packetCount });
    await output.start();
    const next = async () => (packets ? ((await packets.next()).value as EncodedPacket | undefined) : undefined);
    const heard = (await track?.getDecoderConfig()) ?? undefined, seen = film ? (await film.getDecoderConfig()) ?? undefined : job.config;
    let voice = await next(), first = true, start = true;
    const talkUntil = async (sec: number) => {
      for (; voice && voice.timestamp < sec; voice = await next(), first = false) await audio!.add(voice, first ? { decoderConfig: heard! } : undefined);
    };
    for await (const p of film ? new EncodedPacketSink(film).packets() : sent(job, fps)) {
      await talkUntil(p.timestamp);
      await video.add(p, start ? { decoderConfig: seen } : undefined);
      start = false;
    }
    await talkUntil(Infinity);
    await output.finalize();
  } finally {
    picture?.dispose();
    speech?.dispose();
  }
  fs.renameSync(part, out);
}

/** `granted`: tempat simpan yang sudah dipilih user lewat dialog. Selain itu hanya boleh di dalam `renders/`. */
export function renderRoutes(root: string, granted: ReadonlySet<string> = new Set()) {
  const jobs = new Map<string, Job>(), home = path.join(root, 'renders');
  const clear = (j: Job) => fs.rmSync(j.temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  return async (req: IncomingMessage, url: URL, send: (code: number, body: unknown) => void) => {
    const q = url.searchParams, id = q.get('job') ?? '', step = url.pathname.split('/').pop(), job = jobs.get(id);
    if (!/^[\w-]{1,80}$/.test(id)) return send(400, { error: 'invalid job' });
    if (step === 'status') return send(200, job ? { state: job.state, out: job.out, frames: job.frames.length } : { state: 'unknown' });
    if (req.method !== 'POST') return send(405, { error: 'method' });
    const body = await readBody(req);
    if (step === 'start') {
      const pick = body.toString('utf8');
      if (pick && !granted.has(pick)) return send(403, { error: 'no save location was chosen' });
      await job?.encoder?.stop();
      job?.video?.destroy();
      const temp = path.join(root, 'rigmo-data', 'render', id), out = pick || path.join(home, id, `${id}.mp4`), [w, h, fps] = ['w', 'h', 'fps'].map((k) => Number(q.get(k)));
      fs.rmSync(temp, { recursive: true, force: true });
      for (const d of [temp, path.dirname(out)]) fs.mkdirSync(d, { recursive: true });
      const encoder = w > 0 && h > 0 && fps > 0 ? await openEncoder(path.join(temp, 'video.mp4'), w, h, fps) : null;
      jobs.set(id, { state: 'rendering', out, temp, encoder, frames: [], video: encoder ? undefined : fs.createWriteStream(path.join(temp, 'video.bin')) });
      return send(200, { ok: true, out, raw: !!encoder });
    }
    if (step === 'file') {
      const name = q.get('name') ?? '';
      if (/^snap_[\w-]{1,60}\.png$/.test(name)) {
        fs.mkdirSync(path.join(home, id), { recursive: true });
        fs.writeFileSync(path.join(home, id, name), body);
      } else if (job && name === 'audio.m4a') fs.writeFileSync(path.join(job.temp, name), body);
      else if (job && name === 'subtitles.srt') fs.writeFileSync(job.out.replace(/\.mp4$/i, '') + '.srt', body);
      else return send(400, { error: 'file name' });
      return send(200, { ok: true });
    }
    if (job?.state !== 'rendering') return send(409, { error: 'the job has not started' });
    if (step === 'cancel') {
      job.state = 'cancelled';
      await job.encoder?.stop();
      job.video?.destroy();
      clear(job);
      return send(200, { ok: true });
    }
    if (step === 'frame' && job.encoder) {
      await job.encoder.add(body);
      return send(200, { ok: true });
    }
    if (step === 'config' && job.video) {
      const { description, ...config } = JSON.parse(body.toString('utf8')) as VideoDecoderConfig & { description: string };
      job.config = { ...config, description: new Uint8Array(Buffer.from(description, 'base64')) };
      return send(200, { ok: true });
    }
    if (step === 'chunk' && job.video) {
      job.frames.push({ at: Number(q.get('at')), size: body.length, key: q.get('key') === '1' });
      if (!job.video.write(body)) await new Promise<void>((r) => job.video!.once('drain', () => r()));
      return send(200, { ok: true });
    }
    if (step === 'finish') {
      job.state = 'encoding';
      if (job.video) await new Promise((r) => job.video!.end(r));
      // Tidak ditunggu: halaman menanyakan `status`.
      void assemble(job, Number(q.get('fps')) || 24).then(() => (job.state = 'done'), (e) => (job.state = `error: ${e instanceof Error ? e.message : e}`)).then(() => clear(job)).catch(() => undefined);
      return send(200, { ok: true, out: job.out });
    }
    return send(404, { error: 'endpoint' });
  };
}
