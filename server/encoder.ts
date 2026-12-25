/**
 * Pengode gambar film: x264 dari FFmpeg yang ikut terpasang bersama Rigmo, jadi hasilnya sama di semua komputer.
 * Yang dipatok mutunya, bukan besar filenya: adegan yang ramai mendapat data lebih banyak, yang tenang lebih sedikit.
 */
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

/** 0 = utuh, 51 = terburuk. Di 20 hasilnya sulit dibedakan dari aslinya, juga di layar besar. */
const QUALITY = 20;

/** Dari kode sumber: paket npm. Di aplikasi yang terpasang: folder aplikasinya (desktop/main.ts). */
const tool = () => process.env.RIGMO_FFMPEG ?? path.join(process.cwd(), 'node_modules', '@ffmpeg-installer', `${process.platform}-${process.arch}`, process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');

export interface Encoder {
  /** Satu gambar RGBA. Selesai setelah pengodenya menerima seluruh datanya. */
  add(picture: Uint8Array): Promise<void>;
  /** Tidak ada gambar lagi: tunggu sampai filenya utuh. */
  finish(): Promise<void>;
  stop(): Promise<void>;
}

/** `null` = pengodenya tidak bisa dijalankan di komputer ini. */
export async function openEncoder(file: string, width: number, height: number, fps: number): Promise<Encoder | null> {
  const color = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
  const child = spawn(tool(), [
    '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-video_size', `${width}x${height}`, '-framerate', String(fps), '-i', 'pipe:0',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=bicubic+accurate_rnd+full_chroma_int', '-pix_fmt', 'yuv420p',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', String(QUALITY), '-g', String(fps * 2), ...color, file,
  ], { stdio: ['pipe', 'ignore', 'pipe'], windowsHide: true });
  let said = '';
  child.stderr.on('data', (d: Buffer) => void (said = (said + d.toString()).slice(-400)));
  // Kalau ia berhenti di tengah jalan, kabarnya sampai lewat `add`.
  child.stdin.on('error', () => undefined);
  const closed = new Promise<number | null>((done) => child.on('close', done));
  if (!(await new Promise<boolean>((done) => child.on('spawn', () => done(true)).on('error', () => done(false))))) return null;
  // Gambar 3D-nya didahulukan: pengodenya cukup memakai sisa tenaga prosesor.
  try {
    os.setPriority(child.pid!, os.constants.priority.PRIORITY_BELOW_NORMAL);
  } catch {
    // tidak diizinkan di komputer ini
  }
  const broken = () => new Error(`The video encoder stopped. ${said.trim()}`.trim());
  return {
    add: (picture) => new Promise((ok, no) => child.stdin.write(picture, (e) => (e ? no(broken()) : ok()))),
    finish: async () => {
      child.stdin.end();
      if (await closed) throw broken();
    },
    stop: async () => {
      child.kill();
      await closed;
    },
  };
}
