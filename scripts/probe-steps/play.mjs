// Putar scene sebentar secara real-time dan cek frame maju, kamera bergerak, tanpa error.
export default [
  { js: `
    [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'HIDE PANEL')?.click();
    e.openTimeline();
    while (!window.sceneStudio) await new Promise(r => setTimeout(r, 100));
    const st = window.sceneStudio;
    st.loadFilm('ranch'); st.pause(); st.seek(0);
    await new Promise(r => setTimeout(r, 2000));
    const cam0 = e.cam.camera.position.toArray().map(v => +v.toFixed(2));
    st.play();
    await new Promise(r => setTimeout(r, 4000));
    const out = { playing: st.isPlaying(), frame: st.getFrame(), cam0, cam1: e.cam.camera.position.toArray().map(v => +v.toFixed(2)) };
    st.pause();
    return out;` , shot: 'play_ranch' },
];
