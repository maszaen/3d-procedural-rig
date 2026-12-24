/** Mengambil gambar dan suara film frame demi frame tanpa jam layar. Dipakai skrip (scripts/film.mjs) lewat `window.rigmo.film`. */
import { ASPECTS, type Engine } from '../sim/engine';
import { drawSubtitle, encodeWav, renderSceneAudio } from './filmRender';
import { cutEndFrame } from './rigmoFormat';
import type { RigmoSession } from './rigmoSession';
import type { RigmoStage } from './rigmoStage';
import { FPS, subtitleAt } from './scene';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class FilmTap {
  private paper = document.createElement('canvas');
  constructor(private session: RigmoSession, private stage: RigmoStage, private engine: Engine) {}

  /** Buka scene (kosong = scene pertama) lewat kamera film, selebar `width` piksel. */
  async open(project: string, scene = '', width = 1280) {
    const { session: s, stage, engine } = this;
    await s.ready;
    if (!(await s.openDoc(project))) throw new Error(`Project ${project} does not exist`);
    await s.scripts;
    if (s.scriptError) throw new Error(`The project script failed: ${s.scriptError}`);
    if (scene && !s.file.projects.some((p) => p.id === scene)) throw new Error(`Scene ${scene} does not exist. Options: ${s.file.projects.map((p) => p.id).join(', ')}`);
    s.selectProject(scene || s.file.projects[0].id);
    s.setStudioMode('animate');
    s.setViewMode('viewfinder', false);
    s.showOverlays = false;
    stage.viewportShading = engine.viewportShading = 'rendered';
    for (let i = 0; i < 1200 && (engine.mapLoad.active || engine.activeMapSpec?.id !== s.map.id); i++) await wait(100);
    await wait(300);
    await engine.look.ready;
    const p = s.project, ratio = ASPECTS[p.cinematography.aspect] ?? 16 / 9, w = Math.round(width / 2) * 2, h = Math.round(width / ratio / 2) * 2;
    engine.freeze(true);
    engine.fixedRenderDt = 1 / FPS;
    engine.setRenderOverride({ w, h });
    // Bingkai pertama memasang look scene ini, baru sesudahnya foto langitnya mulai dimuat.
    this.frame(0);
    await engine.look.ready;
    this.frame(0);
    const { cuts, cameras } = p.cinematography;
    return {
      scene: p.id, title: p.title, frames: p.duration, fps: FPS, w, h,
      shots: cuts.map((c, i) => ({ name: c.label || (cameras.find((x) => x.id === c.cameraId)?.name ?? `Shot ${i + 1}`), from: c.frame, to: cutEndFrame(cuts, i, p.duration) - 1 })),
    };
  }

  private draw(f: number, use: (picture: HTMLCanvasElement) => void) {
    this.session.exactFrame = f;
    this.session.playing = false;
    this.engine.onAfterRender = use;
    this.engine.step();
    this.engine.onAfterRender = null;
  }

  /** Satu frame sebagai JPEG (data URL). */
  frame(f: number, quality = 0.92, subtitle = false): string {
    let url = '';
    this.draw(f, (c) => {
      const { paper } = this, g = paper.getContext('2d')!, text = subtitle ? subtitleAt(this.session.project, f)?.text : undefined;
      paper.width = c.width;
      paper.height = c.height;
      g.drawImage(c, 0, 0);
      if (text) drawSubtitle(g, text, c.width, c.height, c.height);
      url = paper.toDataURL('image/jpeg', quality);
    });
    return url;
  }

  /** Beberapa frame dalam satu lembar bernomor (data URL JPEG). */
  sheet(frames: number[], cols = 6, cell = 320): string {
    const { paper } = this, el = this.engine.renderer.domElement, h = Math.round((cell * el.height) / el.width), g = paper.getContext('2d')!;
    paper.width = cols * cell;
    paper.height = Math.ceil(frames.length / cols) * h;
    frames.forEach((f, i) => this.draw(f, (c) => {
      const x = (i % cols) * cell, y = Math.floor(i / cols) * h;
      g.imageSmoothingQuality = 'high';
      g.drawImage(c, x, y, cell, h);
      g.font = '600 13px sans-serif';
      g.lineWidth = 3;
      g.strokeText(String(f), x + 6, y + 16);
      g.fillStyle = '#ffee66';
      g.fillText(String(f), x + 6, y + 16);
    }));
    return paper.toDataURL('image/jpeg', 0.88);
  }

  /** Suara seluruh scene, WAV base64. */
  async sound(): Promise<string> {
    const { session: s, stage } = this, p = s.project, frames = [];
    for (let f = 0; f < p.duration; f++) {
      s.exactFrame = f;
      stage.beforeFrame(performance.now());
      frames.push(stage.soundFrame(f - 1, f));
    }
    const bytes = new Uint8Array(await encodeWav(await renderSceneAudio(p, frames, 0)).arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(text);
  }

  /** Pinjam layar aplikasi yang sedang dipakai untuk mengambil gambar, lalu kembalikan seperti semula. */
  async borrow<T>(project: string, scene: string, width: number, use: (film: Awaited<ReturnType<FilmTap['open']>>) => Promise<T> | T): Promise<T> {
    const { session: s, stage, engine } = this;
    if (stage.renderJob?.active) throw new Error('A film render is running.');
    const was = { doc: s.docId, scene: s.file.activeProjectId, frame: s.exactFrame, mode: s.studioMode, view: s.viewMode, overlays: s.showOverlays, shade: stage.viewportShading };
    try {
      return await use(await this.open(project || was.doc, scene || (project && project !== was.doc ? '' : was.scene), width));
    } finally {
      this.close();
      stage.viewportShading = engine.viewportShading = was.shade;
      if (s.docId !== was.doc) await s.openDoc(was.doc);
      if (s.file.activeProjectId !== was.scene) s.selectProject(was.scene);
      s.setStudioMode(was.mode);
      s.setViewMode(was.view, false);
      s.showOverlays = was.overlays;
      s.seek(was.frame);
    }
  }

  close() {
    this.engine.setRenderOverride(null);
    this.engine.fixedRenderDt = null;
    this.engine.freeze(false);
  }
}
