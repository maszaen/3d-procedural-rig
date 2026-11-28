// Uji halo DoF pada close-up Jack: aperture scene (≤ 1) lalu aperture besar sebagai stress test.
export default [
  { js: `
    [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'HIDE PANEL')?.click();
    e.openTimeline();
    while (!window.sceneStudio) await new Promise(r => setTimeout(r, 100));
    window.sceneStudio.loadFilm('saloon'); window.sceneStudio.pause();
    await new Promise(r => setTimeout(r, 2000));
    window.sceneStudio.seek(784);
    await new Promise(r => setTimeout(r, 2500));
    return e.getSettings().aperture;`, shot: 'dof_scene' },
  { js: `e.set({ aperture: 40 }); await new Promise(r => setTimeout(r, 1500)); return 40;`, shot: 'dof_stress' },
];
