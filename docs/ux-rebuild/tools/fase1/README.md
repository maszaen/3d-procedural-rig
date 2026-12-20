# Skrip uji Fase 1 (rekam di scene)

Uji headless dari sudut user, di Chromium terisolasi (profil kosong). Semua tulis non-GET ke
`/__rigmo_cine`, `/__rigmo_anim`, `/__rigmo_anomaly`, `/__rigmo_render` diblokir di level jaringan
(CDP `Fetch.enable`, lihat `cdp.mjs`). Browser ditutup selagi blokir masih aktif.

Prasyarat: dev server Vite di port 5174 (`npx vite --host 127.0.0.1 --port 5174 --strictPort`).

```bash
bash chrome.sh /tmp/rigmo-prof        # Chromium :9444 (Linux/cloud; SwiftShader)
node final.mjs /tmp/out-final > /tmp/out-final.log 2>&1
```

- Output selalu ke file; jangan dipotong dengan `| head` (skrip bisa mati sebelum menutup browser).
- SwiftShader hanya ±2–3 fps. Skrip menyetel `engine.settings.timeScale = fps/24` supaya satu frame layar
  ≈ satu frame film (meniru mesin ≥ 24 fps). Jam film rekaman = waktu simulasi, jadi hasil tetap 24 fps.
- `lib.mjs` memasang helper `window.__T` (seek, pose, takes, issues, waitPhase, waitFrame).

| Skrip | Isi |
|---|---|
| `final.mjs` | Semua skenario Last Bloom S01 (opsi, picker, kereta f189, Caleb f300, punch-in, undo, batal, bake, turun kuda, kamera shot + akhir shot) + proyek baru |
| `recB.mjs` | Follow/Shift/E, kereta sesudah rekaman, slider kereta, bake vs take, diff undo |
| `np.mjs` | Proyek baru sesudah perbaikan pose basi |
| `rest.mjs` | Rekam ulang kereta, E naik kuda proxy, klik lantai |
| `vis.mjs` | Screenshot dekat (kamera fokus aktor) frame blend & akhir take |
| `diag.mjs` | Perangkap `enterRagdoll` saat turun kuda |
| `coat.mjs` | Warna kuda engine vs kuda scene |
| `recstart.mjs` | Menu Awal rekaman (klik select asli), naik kuda + gallop, lari awal + ambil alih W, ragdoll, bake |
| `recstart2.mjs` | Ulang dengan arah lega: tempomat gallop tanpa tombol, ragdoll K sampai bangkit, putar ulang vs live |
| `recvis.mjs` | Screenshot live vs putar ulang ragdoll kuda dari pose kamera yang sama (`Shadow` = subjek kuda) |
| `lbcheck.mjs` | Regresi Last Bloom S01 f300: kecepatan scene diteruskan + tempomat, sambungan 0 anomali |
