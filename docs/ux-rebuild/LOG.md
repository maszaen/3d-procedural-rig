# UX Rebuild — Log Audit

Satu file untuk semua progres dan milestone. Setiap entri berisi:
- apa yang dibuat
- file dan fungsi yang diubah
- cara diuji, dengan angka hasil dan screenshot
- celah yang masih ada

Screenshot bukti ada di `docs/ux-rebuild/shots/`.

Status: ☐ belum · ◐ sebagian · ☑ selesai dan terverifikasi

---

## Fase 1 — Rekam langsung di scene

### Kriteria selesai (diuji dari sudut user, headless, di proyek BARU dan proyek yang sudah ada)

| # | Kriteria | Status |
|---|---|---|
| 1.1 | Tombol **● Rekam** di bar transport timeline Studio; tidak bentrok nama dengan tombol key kamera | ☐ |
| 1.2 | Menu opsi rekam: hitung mundur (0/3/5/10 detik + angka bebas), mulai dari (playhead / awal shot), berhenti otomatis (tidak / akhir shot / akhir work area), kamera saat rekam (ikuti subjek / kamera shot), pemeran lain ikut main. Opsi tersimpan antar sesi. | ☐ |
| 1.3 | Pilih subjek rekam: aktor, kuda, atau kereta dari pemeran scene. Default = yang sedang dipilih. | ☐ |
| 1.4 | Hitung mundur besar di tengah viewport + frame mulai. Scene diam di frame mulai selama hitung mundur. | ☐ |
| 1.5 | Subjek diambil alih tepat di posisi dan arah hadapnya pada frame mulai, dengan tampilan (kostum/warna kuda) yang sama. Aktor yang sedang berkuda ikut naik kuda. | ☐ |
| 1.6 | Selama rekam, film berjalan real-time dari frame mulai. Pemeran lain (procedural/take/bake), kereta, dan suara ikut main. | ☐ |
| 1.7 | Kontrol Playtest penuh: WASD, Shift, Space, E naik kuda/kereta, klik lantai. Kamera ikut subjek. | ☐ |
| 1.8 | HUD rekam: ● REC, durasi, frame film, nama subjek, tombol Selesai (F9) dan Batal (Esc). | ☐ |
| 1.9 | Selesai → take langsung terpasang di frame mulai pada subjek yang benar (tanpa penyelarasan manual). Kuda tunggangan ikut terpasang dan terkait. Kereta → key posisi rel. | ☐ |
| 1.10 | Rekam ulang di rentang yang sudah berisi rekaman → rentang itu diganti; take lama dipotong/dipecah, tidak ditumpuk. Key kereta di rentang itu diganti. | ☐ |
| 1.11 | Sambungan halus: blend masuk dan keluar beberapa frame. Sesudah take berakhir, aktor menahan pose terakhir (tidak teleport balik ke gerak lama). | ☐ |
| 1.12 | Batal → tidak ada yang berubah di proyek. | ☐ |
| 1.13 | Rekam berlapis: subjek kedua direkam sementara subjek pertama yang sudah direkam ikut main. | ☐ |
| 1.14 | Undo (Ctrl+Z) membatalkan satu rekaman utuh. | ☐ |
| 1.15 | Berlaku di proyek baru (bukan khusus proyek bawaan). | ☐ |

### Entri progres

#### [F1-01] Implementasi inti rekam di scene — 2026-12-18

**Format take** (`src/studio/anim/takes.ts`)
- `PlacedTake` mendapat field baru:
  - `blendIn`, `blendOut`: blend sambungan
  - `hold`: tahan pose terakhir sesudah take berakhir
  - `source: 'scene'`: penanda hasil rekam di scene
- `PoseKey.h` menandai pose key terakhir hasil bake yang tetap ditahan.
- `sampleBase` sekarang berlapis, dengan urutan prioritas: take (+blend ke isi di bawahnya) > pose key bake > tahan pose > procedural.
  - Isi di bawahnya bisa berupa take lama, pose key, tahan pose, atau pose procedural (`under`).
  - Kedalaman lapisan maksimal 4.
- Fungsi baru:
  - `carveTakes`: mengosongkan rentang rekaman. Take lama dibuang, dipotong, atau dipecah. Sisa kiri/kanan dibuat tumpang tindih selebar blend supaya sambungan halus.
  - `heldTakeAt`, `takeWeight`, `baseSourceAt`.

**Anim editor** (`src/studio/anim/animEditor.ts`)
- Pose procedural manusia/kuda dikirim ke `sampleBase` sebagai sumber blend.

**Session** (`src/studio/rigmoSession.ts`)
- Tipe baru: `SceneRecOptions`, `SceneRecState`, `SceneRecSubject`.
- Opsi tersimpan di localStorage `rigmo.max.sceneRec.v1`. Default: hitung mundur 5 dtk, playhead, manual, ikuti subjek, ikut main, tahan, blend 8 f.
- `applySceneRecording`, satu langkah undo:
  - klip disalin ke proyek
  - rentang dikosongkan
  - pose key bake di tengah rentang dibuang
  - take dipasang di `f0` dengan xf identitas (tanpa penyelarasan)
  - blend masuk selalu; blend keluar bila ada isi sesudahnya atau opsi "kembali"; selain itu tahan pose
  - key kereta di rentang diganti
  - durasi scene diperpanjang bila rekaman melewati akhir
- `tick` memakai `recClock` (frame = f0 + waktu simulasi × 24) selama rekam.
- `seek` dan `togglePlay` dikunci selama rekam.
- `bakeTake`: take yang menahan pose → pose key terakhir diberi `h = 1`.

**Stage** (`src/studio/rigmoStage.ts`)
- `beginSceneRecording`:
  - kuda yang ditunggangi → yang direkam penunggangnya
  - frame mulai: playhead atau awal shot
  - berhenti otomatis: akhir shot / akhir area kerja
- Fase `prep`: menunggu frame mulai tergambar (3 frame).
- `possessSubject`: subjek diambil alih tepat di pose yang tampil.
  - Arah hadap diambil dari torso.
  - Kostum memakai karakter CAST aktor; warna kuda memakai `coat`.
  - Aktor yang sedang berkuda langsung duduk di pelana (`setMountedImmediate`).
  - Kuda scene terdekat (≤ 30 m) dicerminkan supaya bisa dinaiki dengan E. Bila tidak ada kuda dekat, kuda engine diparkir dan dikunci (`horseLocked`).
  - Kereta: masinis masuk kabin di posisi rel frame mulai.
- Fase `countdown`: `timeScale = 0`, jadi scene diam.
- Fase `recording`:
  - jam film dari waktu simulasi
  - sampel pertama tepat di t = 0
  - sampel per frame di `afterPose`
- `applySceneRecVisibility`: slot subjek dan kudanya disembunyikan, digantikan pemain engine. Opsi "Sembunyikan" menyembunyikan pemeran lain.
- `finishSceneRecording` / `cancelSceneRecording`:
  - semua state engine dikembalikan: kostum, warna kuda, mode, kamera, timeScale, kereta
  - state Playtest sandbox tidak ditimpa (`engine.persistLocked`)
- `drivesActor` = false selama subjek diambil alih. Pointer viewport diteruskan ke engine (klik lantai, mouse look).
- Kereta lepas dari key film bila sedang dikemudikan.
- `locateActor`:
  - subjek yang sedang direkam = posisi pemain engine
  - aktor ber-take = posisi dari take/pose key/tahan pose
  - akibatnya kamera "Ikuti" mengikuti hasil rekaman
- `sceneRecMeta`: keterangan di panel pilih subjek ("naik Midnight", "2 rekaman").

**Engine** (`src/sim/engine.ts`)
- `persistLocked`
- `horseLocked`

**UI**
- `SceneRecControls.tsx` (baru): tombol "● Rekam ▾" di bar transport.
  - Panel "Rekam siapa?": dikelompokkan Karakter / Kuda / Kendaraan dengan keterangan.
  - Panel opsi: hitung mundur (segmented + slider 0–30 dtk), mulai dari, berhenti, kamera, pemeran lain, sesudah rekaman, blend.
- `SceneRecOverlay.tsx` (baru):
  - angka hitung mundur besar
  - HUD REC di kiri atas: durasi, frame film, subjek, kuda, Selesai (F9), Batal (Backspace), petunjuk kontrol
  - notifikasi hasil selama 7 detik
- `CameraTimeline.tsx`: toggle kamera "Rekam" diganti nama menjadi "Auto-key" (ikon key, warna aksen), jadi tidak bentrok dengan Rekam.
- `ActorAnimRows.tsx`:
  - take hasil rekam berwarna merah
  - gradasi blend masuk/keluar di bar
  - ekor putus-putus "tahan pose" sampai take berikutnya
- `App.tsx`:
  - F9 di Studio: rekam yang terpilih, atau buka panel
  - selama rekam: F9 selesai, Backspace batal, pintasan Studio lain mati
  - HUD Playtest (prompt E, HUD masinis) ikut tampil selama rekam
  - Bug lama diperbaiki: tombol "Rekam Take (F9)" di Playtest tidak berubah jadi REC dan jumlah take tetap 0. Penyebabnya status perekam tidak masuk kunci render ulang App.

Typecheck: `npx tsc --noEmit -p .` hanya menyisakan error lama (horseRider, episode1DustRed, sumbuTerakhir20m).

