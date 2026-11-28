// FILM=ranch [FRAMES=0,130 | default: satu frame per cut kamera] node scripts/probe.mjs scripts/probe-steps/film.mjs
const film = process.env.FILM ?? 'ranch';
const explicit = process.env.FRAMES ? process.env.FRAMES.split(',').map(Number) : null;
const setup = `
  [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'HIDE PANEL')?.click();
  e.openTimeline();
  while (!window.sceneStudio) await new Promise(r => setTimeout(r, 100));
  window.sceneStudio.loadFilm(${JSON.stringify(film)});
  window.sceneStudio.pause();
  await new Promise(r => setTimeout(r, 3000));
  const sc = window.sceneStudio.getScene();
  const cuts = sc.keys.filter(k => k.kind === 'camera').sort((a, b) => a.frame - b.frame);
  window.__frames = ${explicit ? JSON.stringify(explicit) : `cuts.map((c, i) => Math.min(sc.duration, Math.round((c.frame + (cuts[i + 1]?.frame ?? sc.duration)) / 2)))`};
  window.__labels = window.__frames.map(f => cuts.filter(c => c.frame <= f).pop()?.label ?? '');
  return { duration: sc.duration, frames: window.__frames };
`;
const steps = [{ js: setup }];
for (let i = 0; i < (explicit?.length ?? 16); i++) {
  steps.push({
    js: `const f = window.__frames[${i}]; if (f === undefined) return 'skip'; window.sceneStudio.seek(f); await new Promise(r => setTimeout(r, 1600)); return f + ' ' + window.__labels[${i}];`,
    shot: `${film}_${String(i).padStart(2, '0')}`,
  });
}
export default steps;
