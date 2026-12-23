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

| # | Kriteria | Status | Bukti (entri F1-xx, angka, screenshot) |
|---|---|---|---|
| 1.1 | Tombol **● Rekam** di bar transport timeline Studio; tidak bentrok nama dengan tombol key kamera | ☑ | F1-10: `ui_buttons` → satu tombol "Rekam", toggle kamera terpisah "Auto-key"; `v2_02_picker.jpg` |
| 1.2 | Menu opsi rekam: hitung mundur (0/3/5/10 detik + angka bebas), mulai dari (playhead / awal shot), berhenti otomatis (tidak / akhir shot / akhir work area), kamera saat rekam (ikuti subjek / kamera shot), pemeran lain ikut main. Opsi tersimpan antar sesi. | ☑ | F1-10: pilih "3 dtk" → `sceneRecOpts` & localStorage `rigmo.max.sceneRec.v1` sama; dimuat ulang saat start (`rigmoSession.ts` baris ±286); `v2_01_options.jpg` |
| 1.3 | Pilih subjek rekam: aktor, kuda, atau kereta dari pemeran scene. Default = yang sedang dipilih. | ☑ | Panel "Rekam siapa?" Karakter/Kuda/Kendaraan + keterangan ("naik Midnight", "2 rekaman"); default = aktor terpilih (`setSceneRecPicker`), tanpa pilihan = subjek pertama; `v2_02_picker.jpg` |
| 1.4 | Hitung mundur besar di tengah viewport + frame mulai. Scene diam di frame mulai selama hitung mundur. | ☑ | Run A: dua sampel fase countdown → f189, posisi kereta 5918,93 m & pose Caleb identik, `timeScale` 0; `v2_03_countdown_train.jpg`, `v2_06_countdown_caleb_coat.jpg` |
| 1.5 | Subjek diambil alih tepat di posisi dan arah hadapnya pada frame mulai, dengan tampilan (kostum/warna kuda) yang sama. Aktor yang sedang berkuda ikut naik kuda. | ☑ | Proyek baru: selisih ambil alih 0 cm (F1-08). S01: kuda engine = Midnight 0 cm, 9,6 m/s diteruskan, kostum `bloom_caleb`, warna kuda dicat sama (F1-09); aktor berkuda langsung di pelana |
| 1.6 | Selama rekam, film berjalan real-time dari frame mulai. Pemeran lain (procedural/take/bake), kereta, dan suara ikut main. | ☑ | Film jalan dari frame mulai (`recClock`), kereta hasil rekam & caption ikut main. Suara diukur di keluaran audio (F1-15): selama rekam RMS 0,110 / puncak 0,451 (scene.mp3), sebelum & sesudah rekam RMS 0 |
| 1.7 | Kontrol Playtest penuh: WASD, Shift, Space, E naik kuda/kereta, klik lantai. Kamera ikut subjek. | ☑ | W/S/A/D, Shift (kuda 16,5 m/s; jalan kaki 5,6 m/s), Spasi (`airborne`), E turun & naik kuda (`mounted` f439), Ctrl rem, kamera ikut. Klik lantai (F1-15): klik kiri = jalan ke titik (Caleb pindah 1,6 m ke titik klik), klik kanan = putar kamera; `v4_klik_lantai.jpg` |
| 1.8 | HUD rekam: ● REC, durasi, frame film, nama subjek, tombol Selesai (F9) dan Batal (Esc). | ☑ | HUD: "REC 00:02.0 f237 Kereta No. 27", Selesai (F9), Batal (Backspace — Esc tetap melepas mouse seperti Playtest), petunjuk per subjek; tidak menimpa toolbar/panel masinis (F1-05); `v2_04_rec_train_hud.jpg` |
| 1.9 | Selesai → take langsung terpasang di frame mulai pada subjek yang benar (tanpa penyelarasan manual). Kuda tunggangan ikut terpasang dan terkait. Kereta → key posisi rel. | ☑ | Caleb + Midnight terpasang di f300 (link sama, part human/horse); kereta → 5 key f189–f285, gerak asli f0/f100/f188 selisih 0 m |
| 1.10 | Rekam ulang di rentang yang sudah berisi rekaman → rentang itu diganti; take lama dipotong/dipecah, tidak ditumpuk. Key kereta di rentang itu diganti. | ☑ | Punch-in f343: take lama terpecah f300–350 + f372–410, take baru blend 8/8. Rekam ulang kereta f220: key lama f227/245/262 diganti, key sebelum f220 tetap (`v2_rest_results.json`) |
| 1.11 | Sambungan halus: blend masuk dan keluar beberapa frame. Sesudah take berakhir, aktor menahan pose terakhir (tidak teleport balik ke gerak lama). | ☑ | f299→310 ≤ 43,4 cm/frame (kuda 9,6 m/s = 40 cm/frame), 0 anomali f299–310 & seluruh take; akhir take f409→410→411→430 ≤ 0,1 cm (tahan pose); `v2_09_*` |
| 1.12 | Batal → tidak ada yang berubah di proyek. | ☑ | Backspace: data animasi & sinematografi proyek identik sebelum/sesudah; kamera kerja kembali ke posisi semula |
| 1.13 | Rekam berlapis: subjek kedua direkam sementara subjek pertama yang sudah direkam ikut main. | ☑ | Rekam Caleb f300 sementara kereta hasil rekam f189 ikut main: kereta tampil = key (5985,67 m, 10,2 m/s) di f348 |
| 1.14 | Undo (Ctrl+Z) membatalkan satu rekaman utuh. | ☑ | Ctrl+Z sesudah punch-in → take Caleb kembali f300–f410 utuh (satu langkah); selisih tersisa hanya stempel waktu `actorAnim.savedAt` |
| 1.15 | Berlaku di proyek baru (bukan khusus proyek bawaan). | ☑ | Proyek baru (`createProject`): ambil alih 0 cm, take f24–f132, 0 anomali, prompt "Jalan kaki · tidak ada kuda di dekat subjek" |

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

#### [F1-02] Lingkungan & metode uji ulang — 2026-12-18 (sesi cloud)

- Chromium headless terisolasi (profil kosong, SwiftShader), port 9444. Semua tulis non-GET ke `/__rigmo_cine`,
  `/__rigmo_anim`, `/__rigmo_anomaly`, `/__rigmo_render` diblokir lewat CDP `Fetch.enable`; browser ditutup selagi
  blokir aktif. Contoh: uji final memblokir 18 tulis. `md5sum cine/*.json` sebelum/sesudah: sama.
- SwiftShader hanya 2–2,75 fps. Skrip menyetel `engine.settings.timeScale = fps/24` (0,083–0,115) supaya 1 frame
  layar ≈ 1 frame film (meniru mesin ≥ 24 fps). Jam film rekaman = waktu simulasi, jadi hasilnya tetap 24 fps.
- Skrip uji disimpan di `docs/ux-rebuild/tools/fase1/` (README berisi cara pakai). Output selalu ditulis ke file.
- Hasil mentah: `shots/fase1/v2_*_results.json`.

#### [F1-03] Perbaikan: kontrol tidak sampai ke subjek selama rekam

- Gejala (run A, sebelum perbaikan): `cam.follow` = false selama rekam. W hanya bekerja di kabin kereta; kuda
  Midnight melambat sendiri dari 9,6 ke 0,55 m/s walau W ditahan; E tidak menurunkan Caleb. Artinya rekaman
  Caleb di F1-01 dibuat tanpa input pemain sama sekali.
- Penyebab: `possessSubject` memanggil `setViewMode('free')` SESUDAH follow dinyalakan. Keluar dari viewfinder
  memanggil `placeSpectatorAtActiveCamera`, yang mematikan follow; WASD/E/Spasi lalu jatuh ke kamera Spectator.
- Perbaikan (`rigmoStage.ts` `possessSubject`): ganti tampilan dulu, baru follow dinyalakan.
- Bukti sesudah: `cam.follow` = true saat countdown & rekam (kereta, Caleb, kamera shot); Shift → Midnight
  13,4 → 16,5 m/s; Ctrl rem 8,6 → 0 m/s; E → `dismount_braking` → `dismounting` → `unmounted`; Spasi → `airborne`.

#### [F1-04] Perbaikan: kamera kerja user tertimpa selama rekam

- Gejala: diff undo menunjukkan `cinematography.workCamera` berubah (mata 87,77/1,22/−70,08 → 87,87/2,41/−52,01).
  `beforeCamera` menyimpan posisi kamera ke proyek setiap frame, termasuk saat kamera mengikuti subjek. Sesudah
  rekam, viewport tidak kembali ke tempat semula dan nilai itu ikut tersimpan ke file `cine/`.
- Perbaikan (`rigmoStage.ts` `beforeCamera`): tidak menyimpan kamera kerja selama ada rekaman.
- Bukti: kamera kerja di (80, 4, −2) → rekam → sesudah selesai tetap (80, 4, −2), `workCamera` identik (`v2_recC_results.json`).
  Batal: sinematografi proyek identik.

#### [F1-05] Perbaikan: HUD rekam

- Panel masinis (tengah atas) tertimpa tombol Batal dan petunjuk "W A S D jalan…" (`r04_rec_train.jpg`, F1-01).
  Selama rekam, panel masinis kini ditumpuk di kolom kiri di bawah HUD REC + petunjuk (`left-56 top-76`, `App.tsx`),
  jadi tidak tumpang tindih di lebar viewport berapa pun. Bukti: `v2_04_rec_train_hud.jpg`.
- Petunjuk mengikuti subjek (`SceneRecOverlay.tsx`): kereta "W gas · S rem / mundur · Spasi rem darurat", kuda,
  penunggang (dengan "E turun dari kuda"), jalan kaki.
- Label "naik Midnight" & petunjuk penunggang mengikuti keadaan pelana saat ini. Sebelumnya label tetap "naik
  Midnight" sesudah turun. Bukti: HUD sesudah turun = "REC 00:01.4 f453 Caleb Hale".
- HUD REC (`left-[56px]`) tidak menimpa toolbar viewport (x 8–48): rect HUD = [56, 69, 257, 30].

#### [F1-06] Perbaikan: bake membawa blend masuk/keluar

- Sebelumnya `bakeTake` memakai frame klip mentah. Blend 8 f di awal hilang, dan sisa take lama yang tumpang
  tindih selebar blend malah menang atas pose key (take > pose key), jadi terjadi lompatan pose saat take di-bake.
- `takes.ts`:
  - `PoseKey.w`: bobot terhadap gerak di bawahnya.
  - `bakeTakeToPoseKeys(…, ctx)`: bila isi di bawah take diketahui tanpa simulasi (sisa take / pose key / tahan),
    campuran blend di-bake penuh; bila di bawahnya procedural, pose disimpan dengan bobot per frame. Frame
    ber-bobot tidak direduksi.
  - Sampler pose key mencampur key ber-bobot dengan tahan pose take / procedural.
  - `releaseBakedTake`: sisa take yang ditutupi dipangkas dari frame tempat take tampil.
  - `poseKeyWeightAt`, `baseBlendingAt`: dipakai `animEditor` (dorong tangan/kaki keluar kuda saat blend, scan melewati jendela blend).
- `rigmoSession.ts` `bakeTake` memakai keduanya.
- Bukti: bake take Caleb f300–f410 → 64 pose key, 8 frame blend ber-bobot (f300 0,034 … f307 0,966), key
  terakhir `h` = 1. Pose Caleb & Midnight sesudah bake vs sebelum: selisih maks 0,1 cm di f299–310, f409–411,
  f430. 0 anomali. Ctrl+Z mengembalikan take (1 take, 0 pose key).

#### [F1-07] Perbaikan: kereta

- `animRig.ts` `trainKeyedS`: satu aturan untuk film, slider, dan inspektor.
- Slider "Jarak di rel" sebelum key pertama (`keyHold.before === false`) kini = posisi kereta yang tampil (gerak
  asli), bukan nilai key pertama. Bukti: f100 slider 5883,33 = kereta tampil 5883,33; f188 5918,53 = 5918,53.
- Sesudah rekaman yang "Tahan pose terakhir", kereta meneruskan kecepatan akhirnya. Sebelumnya kereta 10 m/s
  berhenti seketika di key terakhir. Bila rekaman diakhiri dalam keadaan berhenti, kecepatan itu ≈ 0, jadi kereta
  diam. Bukti: f285 → f286 → f333: 10,195 m/s. Tooltip opsi menjelaskannya.
- Kecepatan di frame batas rentang key memakai beda satu sisi. Sebelumnya f189 terbaca 4,8 m/s (setengah);
  sekarang 9,64 m/s.

#### [F1-08] Perbaikan: pose basi antar proyek (teleport 123 m di proyek baru)

- Gejala: di proyek baru, Caleb diambil alih di posisi S01 f300, 123,31 m dari posisinya. Blend 8 f menarik pose
  dari tempat yang salah, sehingga muncul anomali (kaki tembus tanah, tangan melompat).
- Penyebab: `animEditor.finals` menyimpan pose akhir aktor terakhir yang dievaluasi. Aktor tanpa track tidak
  dievaluasi, sehingga `finalPose('caleb')` mengembalikan pose dari proyek sebelumnya (id aktor sama).
- Perbaikan (`animEditor.ts` `applyHumans`, `syncIssueRev`): pose akhir dibuang untuk aktor yang tidak dievaluasi
  di frame itu, dan semua dibuang saat proyek berganti.
- Bukti (`v2_np_results.json`): selisih ambil alih 0 cm, f24 sesudah rekam = sebelum (0 cm), 0 anomali f20–f142,
  Shift 5,6 m/s, Spasi → `jump_anticipation` → `airborne`.

#### [F1-09] Perbaikan: warna kuda engine ≠ kuda scene

- Film set Last Bloom mengecat material bertekstur Midnight `#423e49` (jas hitam di atas tekstur grulla). Kuda
  engine hanya menerima coat `grulla`, jadi selama rekam tampil abu-abu terang (`v2_12_rec_dismounted.jpg`).
- Perbaikan (`rigmoStage.ts` `mirrorHorsePaint` / `restoreHorsePaint`): warna material kuda scene disalin ke kuda
  engine. Material dicocokkan lewat tekstur coat yang sama (tekstur di-cache per coat), lalu dikembalikan sesudah
  rekam. Berlaku generik untuk proyek mana pun.
- Bukti (`v2_coat_results.json`): saat rekam, badan kuda engine `#423e49` = kuda scene; sesudah rekam kembali
  `chestnut` `#ffffff`. Screenshot `v2_06_countdown_caleb_coat.jpg`.

#### [F1-10] Uji final + inspeksi visual — sesudah F1-03..F1-09

Last Bloom S01 (`v2_final_results.json`, `v2_rest_results.json`, `v2_vis_results.json`):
- **Kereta f189**: hitung mundur 3 dtk, W 4 dtk, F9 → "Kereta No. 27 terekam: f189–f285 (4.0 dtk)", 5 key,
  `keyHold` {before: false, after: true}. Gerak asli f0/f100/f188/f189: selisih 0 m.
- **Caleb f300** (berdiri di sanggurdi di atas Midnight 9,6 m/s): keterangan "naik Midnight", diambil alih di
  pelana, kuda engine tepat di Midnight, 9,6 m/s. Take Caleb + Midnight terkait (link sama). Langkah per frame:
  f299→300 41,5 cm; f300→310 39,1–43,4 cm (kuda 39,3–40,6 cm). 0 anomali f299–310 dan seluruh take. Akhir take
  f409→410→411→430: ≤ 0,1 cm.
- **Punch-in f343**: take lama → f300–350 + f372–410, take baru f343–379 blend 8/8, 0 anomali f335–395.
- **Ctrl+Z**: take kembali f300–f410 utuh. **Batal**: animasi & sinematografi identik.
- **Kamera shot + Akhir shot dari f600**: berhenti tepat "f600–f719 (5.0 dtk)", tampilan kembali viewfinder.
- **Turun/naik kuda**: E di kuda diam → `unmounted`; rekam berikutnya di sebelah Midnight tanpa penunggang →
  E → `mounting` → `mounted` (f439), take Caleb + Midnight terkait.
- **Rekam ulang kereta f220** (S rem): key lama f227/245/262 diganti, key f189/f209 tetap.

Proyek baru: lihat F1-08.

Inspeksi visual (frame per frame):
- Blend f298–310, kamera fokus aktor dari dekat (`v2_09_blend_f298-310_focus.jpg`): Caleb turun dari posisi
  berdiri di sanggurdi ke pelana dalam 8 frame. Kaki tetap di luar badan kuda, tidak menyapu pelana, tidak ada
  lompatan. Kamera shot 02B: `v2_09_blend_shotcam_f300-310.jpg`.
- Akhir take f389/f390/f391/f410 (`v2_09_end_f389-410_focus.jpg`): identik, pose ditahan tanpa teleport.
- Kereta: panel masinis tidak tertimpa (`v2_04`), kamera ikut kabin.

#### [F1-11] Celah tersisa & catatan

- **Klik lantai (1.7)**: kamera rekam = orang ketiga (TPS). Seperti di Playtest TPS, klik viewport mengunci
  mouse-look; klik lantai hanya ada di preset kamera tetap (MOBA/Side/Cinema/Ortho) yang tidak dipakai saat rekam.
  Uji: klik di lantai → Caleb bergeser 0 m. Perlu keputusan: preset tetap saat rekam, atau klik lantai lewat
  kamera shot.
- **Suara (1.6)**: `cinemaAudio.tickPlayback` berjalan dengan `session.playing` = true selama rekam (jalur sama
  dengan playback). Keluaran audio tidak bisa didengar di headless; perlu dicek di mesin user.
- **Ragdoll sesudah turun kuda**: di uji final, turun kuda di f420 (kuda diam di dekat rel) tercatat
  `actions.state = 'ragdoll'` di f450. Penyebabnya ditemukan di F1-13 (ditabrak kereta yang tampak).
- **Kereta film set saat rekam**: bila subjek tidak berdiri di dek kereta film set, kereta fisika (tak terlihat,
  posisi jadwal) dikeluarkan dari lantai bergerak. Tujuannya agar subjek tidak ditabrak kereta yang tak tampak.
  Akibatnya subjek bisa menembus kereta film set yang tampak; koreografi film set tidak dirancang aman tabrakan
  (Caleb berkuda berdempetan dengan kereta). Bila subjek di dek → kereta fisika disinkronkan ke kereta yang tampak
  (`syncPhysicsTrain`).
- **Tahan pose saat masih berlari**: F9 ketika kuda masih berlari kencang akan membekukan pose lari (sesuai 1.11).
  Rem dulu (Ctrl), lalu F9; atau pakai "Kembali ke gerak lama".
- **Anomali bawaan film set**: Caleb f290–298 (sebelum f300, tanpa rekaman) KNEE_R/SHIN_R tembus barrel/pelana
  Midnight 6–12 cm, ANKLE_R 3–4,5 cm. Ini koreografi bawaan S01, bukan hasil rekam; di luar Fase 1.
- **Undo**: selain take, yang berbeda hanya `actorAnim.savedAt` (stempel waktu simpan otomatis).
- **Insiden (sesi lokal sebelumnya)**: Chrome uji sempat tertinggal tanpa blokir setelah output skrip dipotong
  `| head`. Sudah dicek: tidak ada file yang tertulis. Sejak itu output selalu ditulis ke file.
- Typecheck `npx tsc --noEmit -p .`: hanya error lama (horseRider, episode1DustRed, sumbuTerakhir20m).

#### [F1-12] UI dirombak mengikuti Blender — 2026-12-19

Keluhan user: UI rekam & widget panel terlihat "AI slop" (slider track + tombol bulat + kotak nilai, kartu kaca,
pil warna-warni, font mono), bukan Blender.

**Referensi** (diunduh dari manual resmi docs.blender.org, sesi memakai environment `3d-procedural-rig` yang
mengizinkan host itu):
- Halaman: `interface/controls/buttons/{fields,buttons,menus}`, `interface/window_system/tabs_panels`,
  `editors/timeline`, `animation/keyframes/editing`, `scene_layout/object/properties/transforms`.
- Warna = sampel piksel gambar manual (Blender 4): panel `#3D3D3D`, field `#545454` (hover `#656565`), field
  bergabung berjarak 1 px dengan sudut luar 4 px, pilihan/isian `#4772B3`, chevron tombol rekam aktif `#42608D`,
  menu/popover `#181818`, select menu `#282828`, tab Properties `#1D1D1D`/`#2B2B2B`.
- Gambar acuan utama: tombol Auto Keying + popover (`editors_timeline_keyframes-auto.png`) dan panel Transform
  sidebar N.

**Widget** (`src/studio/ui/BlenderWidgets.tsx`, API lama tetap sehingga semua panel ikut berubah):
- `BlenderScrub` → number field Blender: satu kotak, label di dalam kiri, nilai kanan, segitiga ‹ › saat hover.
  Slider (bar isian biru) hanya untuk faktor 0..1 / persen — aturan Blender.
- Perilaku sesuai manual "Number Fields": seret relatif (kursor dikunci/disembunyikan), Ctrl = per langkah, Shift
  = presisi, klik/Enter = ketik dengan ekspresi aman (`2*3`, `pi`, `sqrt(2)`, `50cm` → 0,5 m), Enter/klik luar =
  terap, Esc/klik kanan = batal, Tab/Shift-Tab = field berikut, Ctrl-Wheel = satu langkah, Minus saat hover =
  negasi, Backspace saat hover = nilai bawaan, Ctrl-C/Ctrl-V = salin/tempel nilai.
- `Segmented` = enum terekspansi bergabung. `Btn` = tombol operator (aktif biru). `BlenderCheck` 14 px.
  `BlenderSection` = panel Blender (chevron, Ctrl-klik = buka sendiri). `TabBar` = tab gaya workspace.
- Baru: `BlenderPopover` (panah ke tombol), `MenuItem`/`MenuLabel`/`MenuSep`, `InfoLabel`, `evalNumberExpr`.
- `font-mono` dialihkan ke Inter + angka tabular secara global (`index.css`); Blender tidak memakai monospace di UI.

**Layar yang dirombak:**
- Tombol rekam = tombol Auto Keying Blender (● + label, gabung chevron ⌄; aktif biru, chevron `#42608D`).
- Popover opsi: baris properti terbelah, enum, select menu Blender untuk opsi berlabel panjang.
- Menu "Rekam siapa?" = menu Blender: klik item = langsung mulai (seperti item menu), Enter/F9 = yang disorot,
  panah atas/bawah memindah sorotan.
- Overlay rekam = teks viewport Blender (teks putih berbayang, baris "(frame) subjek | naik kuda") menggantikan
  teks viewport biasa selama rekam.
- Hitung mundur tanpa kartu; laporan hasil = report Blender (ikon info) di kiri bawah viewport.
- Panel masinis & HUD konteks bawah: panel `#181818` + slider Blender Gas/Mundur/Rem.
- Header timeline: toggle Terbang/Auto-key, transport bergabung, field frame Blender (seret/ketik), toggle
  mute/snap ikon, field zoom (menggantikan `<input type=range>`).
- Tab Properties: ikon saja (label di tooltip), tab aktif menyatu dengan panel.
- Panel Shot: field detik Blender (seret/ketik), select gelap, tombol operator.
- Inspektor aktor & kereta: kotak info berwarna → `InfoLabel`; route kereta = field slider bertanda stasiun.

**Uji perilaku field** (event mouse/keyboard asli CDP, `tools/fase1/fieldtest.mjs`, `v3_field_results.json`):
- hover → 2 segitiga; panah kanan 5 → 6, kiri → 5.
- seret +60 px → 11 (≈1 langkah/10 px).
- klik → teks terpilih semua; ketik `2*3` Enter → 6; ketik 25 lalu Esc → tetap 6, popover tetap terbuka.
- Ctrl-Wheel ↑ → 7; Backspace saat hover → 5 (bawaan).
- Minus saat hover di Location X kamera → 116,95 → −116,95 m.

Perbandingan berdampingan: `shots/fase1/ui/cmp_01_rec_popover.jpg`, `cmp_02_transform.jpg`,
`cmp_03_timeline_header.jpg`, `cmp_04_menu.jpg`.

**Uji ulang alur rekam lewat UI baru** (`tools/fase1/final.mjs`, `v3_final_results.json`; menu: klik item = mulai):
- Opsi 3 dtk tersimpan; kereta f189 → 5 key f189–f285, gerak asli f0/f100/f188/f189 selisih 0 m.
- Caleb f300 diambil alih di pelana, kuda engine tepat di Midnight 9,6 m/s; f299→310 38,6–45,1 cm/frame
  (kuda 37,1–43,4); 0 anomali f299–310 dan seluruh take.
- Punch-in rapi, Ctrl+Z mengembalikan take utuh, Batal: animasi & sinematografi identik.
- Bake = take (selisih 0 cm). Auto-stop tepat f600–f719. Proyek baru: ambil alih 0 cm, prompt jalan kaki tampil.
- 18 tulis diblokir; `md5sum cine/*.json` sama sebelum/sesudah.

#### [F1-13] Ragdoll sesudah turun kuda: penyebab ditemukan + penjaga kereta tak terlihat

- Kasus f420 kini terulang (dua kali). Perangkap pada `ActionMachine.applyImpact`/`enterRagdoll`
  (`tools/fase1/diag2.mjs`, `v3_diag2_results.json`) menunjukkan pemicunya `Train.impacts`
  (`src/sim/train.ts`): Caleb turun kuda tepat di atas rel (z −37,7). Kereta hasil rekam f189 (meluncur
  10,2 m/s sesudah rekaman) lewat di rel itu dan menabraknya. Ini fisika yang benar (kereta yang tampak
  menabrak), bukan bug rekam.
- Celah laten yang ikut ketemu: bila kereta khusus film set belum di-key, kereta fisika berjalan sesuai jadwal di
  posisi yang tidak tampak. Lantai bergeraknya sudah dimatikan saat rekam, tetapi `impacts`-nya masih aktif,
  sehingga subjek bisa ditabrak kereta tak terlihat.
- Perbaikan: `Train.ghost` (`train.ts`) dan `syncPhysicsTrain` (`rigmoStage.ts`). Selama rekam, kereta fisika
  hanya boleh menabrak bila ia berada di posisi kereta yang tampak: dikemudikan, disinkronkan ke dek (subjek di
  atas kereta), atau di-key. Sesudah rekam, `ghost` dikembalikan false.
- Bukti (`v3_ghost_results.json`): f600 tanpa key kereta → `ghost` true; sesudah batal → false; subjek kereta →
  false; dengan key kereta → false.

#### [F1-14] Celah tersisa (pembaruan)

- **1.7 Klik lantai** dan **1.6 suara**: selesai di F1-15.
- **JOINT_SNAP di proyek baru** (selesai di F1-15): 2 peringatan (bukan kritis) saat mendarat sesudah lompat sambil lari 5,6 m/s:
  lutut kanan 26 cm/frame di f95, tangan kanan 33 cm/frame di f98, dari gerak Playtest yang direkam apa adanya.
  Di uji tanpa lompat: 0 anomali. Belum diperiksa visual frame per frame.
- **UI di luar alur rekam**: panel lab kuda/sendi & Playtest ikut berubah lewat widget, tetapi belum dirapikan
  satu per satu; baris timeline & Outliner masih gaya lama.
- Tombol rekam masih memakai label "Rekam" (Blender hanya ikon ●) supaya jelas dalam bahasa Indonesia.

#### [F1-15] Fase 1 tuntas: klik lantai, suara, sentakan mendarat — 2026-12-19

**Klik lantai saat rekam (1.7)**
- `rigmoStage.ts`: `onPointerDown`/`onPointerUp` → `recClickFloor`. Klik kiri (tanpa seret) memancarkan sinar dari
  kamera yang sedang tampil (orang ketiga, atau kamera shot di viewfinder) lewat titik kursor ke lantai yang bisa
  dipijak. Saat mouse terkunci, sinar lewat tengah layar (titik bidik).
- `engine.clickMoveTo()` (baru, dipakai juga klik lantai Playtest): jalan kaki → `loco.moveTo`, berkuda →
  `horseLoco.moveTo`. Klik kanan/tengah tetap mengunci mouse untuk memutar kamera.
- Petunjuk HUD diperbarui.
- Uji (proyek baru, `f1rest.mjs`): klik di lantai → Caleb berjalan 1,6 m ke titik klik, lalu berhenti; take
  terpasang f24–f85.

**Suara (1.6)**
- `AnalyserNode` dipasang ke `masterGain` + `voiceOut` (mix rekaman & dialog lewat `voiceOut`), `f1audio.mjs`.
- Hasil: diam (pause) RMS 0; selama rekam RMS 0,110, puncak 0,451 (1 suara aktif: `/bloom/scene.mp3`); sesudah
  batal RMS 0 (`v4_audio_results.json`).

**Sentakan saat mendarat dari lompatan (dulu 2 peringatan JOINT_SNAP di proyek baru)**
- Penyebab 1, `actionMachine.stepLanding` (pendaratan ringan): pose udara → pose jalan dibaurkan dalam 22% durasi
  mendarat (±1 frame film). Hasilnya tangan kiri menyentak 54 cm dalam satu frame. Kini 70% (±4–5 frame).
- Penyebab 2, `buildAirbornePose`: `nearGroundReach` dihitung dari tinggi lantai tepat di bawah badan. Saat
  melintasi tepi platform/dek, nilainya meloncat 0 → 1 dalam satu langkah, sehingga lutut menyentak 26,5 cm. Kini
  lajunya dibatasi (penuh dalam ±0,17 dtk).
- Penyebab 3: selama baur, telapak pose udara bisa di bawah lantai (ujung kaki tembus 2,1 cm). Kaki kini diangkat
  ke permukaan dan tungkai di-IK ulang.
- Bukti (`snap.mjs` / `snapvis.mjs`, `v4_snap_results.json`):
  - sebelum: 3 anomali (f95 KNEE_L 27 cm, f96 TOE_L 2,1 cm, f97 HAND_L 54 cm);
  - sesudah: 0 anomali, lutut maks 20,9 cm/frame, tangan maks 29,1 cm/frame;
  - frame f84→f104 (lari → lepas landas → melayang → mendarat di tepi trotoar batu → lari) mulus:
    `v4_landing_f84-104.jpg`.
- Perubahan ini di animasi Playtest engine, jadi berlaku juga di Playtest biasa.

Semua kriteria 1.1–1.15 ☑.

---

## Project / Map / Scene & penyimpanan — 2026-12-19

### Masalah
- Tiga pemilih kanan atas membingungkan:
  - "Project" = daftar paket kode;
  - "Map" = tampilan saja;
  - "Scene" = scene di file.
  Tidak ada project milik user dan tidak ada aset map.
- **Kehilangan data**: scene yang ditambahkan user di project bawaan **hilang total saat reload**.
  - `loadInitialFile` membangun ulang paket dari kode (`pack.build()`) lalu hanya menerapkan override
    kamera/animasi untuk scene yang ada di kode.
  - `syncCineFromRepo` mengulang hal yang sama.
  - Simpanan localStorage juga gagal diam-diam bila kuota penuh (take/klip besar).
  - Riwayat undo di IndexedDB ikut dikosongkan saat isi file berubah, jadi tidak bisa jadi sumber pemulihan.

### Alur baru (seperti aplikasi pada umumnya)
- **Project ▾** = dokumen kerja.
  - Daftar "Project saya" + "Bawaan (dari kode)"; project bawaan yang sudah kamu ubah bertanda "diedit".
  - Aksi: Project baru… (nama + pilih map), Duplikat, Ganti nama, Hapus (project user), Kembalikan ke versi kode
    (project bawaan), Buka file .rigmo (jadi project baru), Simpan salinan .rigmo, Simpan sekarang (Ctrl+S).
- **Map ▾** = map project ini.
  - "Aset map saya (permanen)": klik = pakai di project ini; ganti nama / hapus aset.
  - "Map bawaan": map dari semua paket, nama kembar diberi nama paketnya.
  - Daftarkan map ini sebagai aset…, Impor map dari file (.rigmo / .json).
  - Aset disimpan di `rigmo-data/maps/` dan dipakai ulang di project mana pun.
- **Scene ▾** = scene di project ini.
  - Aksi: Scene baru…, Duplikat, Ganti nama, Pindah atas/bawah, Hapus.
  - Bagian "Ditemukan di disk": scene buatan user yang hanya tersisa di `cine/` + `actor-anim/` → **Pulihkan**
    (kamera, shot, slow-mo, animasi aktor & take).
- Status simpan di kiri pemilih: Tersimpan / Menyimpan… / Tersimpan di browser / Gagal.

### Penyimpanan (`src/studio/docStore.ts`, `rigmoSession.ts`, `vite.config.ts`)
- Tiga lapis, yang terbaru (`savedAt`) menang saat dibuka:
  - localStorage — sinkron saat start;
  - IndexedDB `rigmo-docs` — kuota besar;
  - disk — dev server `/__rigmo_doc` → `rigmo-data/projects/<docId>.rigmo`, `/__rigmo_mapasset` →
    `rigmo-data/maps/<id>.json`, ditulis atomik.
- Simpan otomatis tiap perubahan (disk debounce 1 dtk), saat tab disembunyikan / ditutup, dan Ctrl+S.
- Project bawaan (`docId` = `pack:<id>`) = scene kode terbaru + simpanan user (`mergeBuiltin`). Yang digabung:
  scene tambahan user (urutan disimpan), judul & map yang diganti user, scene bawaan yang dihapus user, dan
  override `cine/`/`actor-anim/`.
- Project user (`doc_…`) disimpan utuh di filenya sendiri. `cine/`/`actor-anim/` kini hanya ditulis untuk scene
  project bawaan, supaya duplikat tidak menimpa override aslinya.
- `rigmo-data/` di-gitignore dan dikecualikan dari watcher Vite (data milik user).
- Migrasi: simpanan lama `rigmo.max.pack.v6` otomatis jadi project di penyimpanan baru.

### Uji ujung-ke-ujung lewat UI (`tools/fase1/persist.mjs`, `shots/project/persist_results.json`)
- The Last Bloom → Scene baru "Scene Uji Reload" (durasi 300, +1 kamera).
- Daftarkan map "Wild West Aset" → Project baru "Proyek Uji" dengan aset itu → Scene B → ganti nama "Proyek Uji 2".
  - File disk: `doc_….rigmo`, `pack__last_bloom.rigmo`, `maps/map_….json`.
- **Reload**: "Proyek Uji 2" (Scene 01, Scene B) tetap ada. The Last Bloom tetap punya "Scene Uji Reload"
  (300 f, 2 kamera, 1 shot). Aset map tetap ada.
- **Hapus cache browser** (localStorage + IndexedDB) lalu reload: semuanya pulih dari disk.
- Ekspor → impor: project baru dengan 3 scene (judul kembar diberi "(impor)").
- Scene yatim di `cine/` (file uji) muncul di menu Scene → Pulihkan → scene "Scene Hilang 3 Jam" (1 kamera, 1 shot,
  durasi 401 f). Data kamera dari disk dirapikan (field key yang hilang dilengkapi).
- Hapus project: hilang dari menu & disk, project lain terbuka.
- Regresi: alur rekam (kereta, Caleb, batal) jalan di atas penyimpanan baru, 0 error konsol.
- Screenshot: `shots/project/01_menu_project.jpg` … `05_dialog_hapus.jpg`.

### Catatan untuk kerjaan 3 jam yang hilang
Isi scene yang belum pernah tersimpan di disk tidak bisa dikembalikan. Yang bisa dipulihkan: kamera, shot,
slow-mo (`cine/prj_….json`) dan animasi aktor + take (`actor-anim/prj_….json`), bila dev server sempat
menulisnya. Buka menu **Scene ▾** di project tempat scene itu dulu dibuat; bila filenya ada, akan muncul
"Pulihkan: <judul scene>". Kejadian cerita (rute/dialog) scene itu tidak pernah ditulis ke disk, jadi tidak ikut
pulih.

## Perbaikan UI: status di bar atas, tombol shot aktif, tanpa em-dash

Keluhan user: banner biru "SPECTATOR" dan merah "REC" di atas viewport mengganggu dan berwarna mencolok,
em-dash dilarang di app, tombol ke akhir shot aktif hilang.

- Banner Spectator, Auto-key, Pratinjau dan Eyedropper di viewport dihapus. Gantinya `HeaderStatus` di tengah
  bar atas, gaya status bar Blender: judul mode putih, detail abu, chip tombol bergaris tipis. Satu titik merah
  kecil hanya untuk Auto-key. Chip yang tidak muat hilang utuh (tidak terpotong), detail terpotong dengan elipsis.
- Grup navigasi shot di header timeline kembali lengkap: awal shot, key sebelumnya / berikutnya di shot, akhir
  shot (`jumpShotEdge`, `jumpKeyInActiveShot`). Hilang sejak restyle e9fe34e. Reset keyframe shot tetap di menu Key.
- Em-dash dihapus dari semua teks UI: tooltip, pesan, label menu, judul project / scene / shot bawaan, case
  Motion Review Lab, log anomali. Judul lama yang tersimpan di dokumen user dan nama aset map dirapikan saat
  dimuat (`tidyLabel`). Dialog dan narasi film (suara & caption per kata) serta tulisan di objek 3D tidak diubah.

Bukti (`tools/fase1/hdr.mjs`, `hdr2.mjs`, `shotkeys.mjs`, `shots/fix_hdr/`):
- Terbang / Auto-key: status muncul di bar atas, 0 banner di viewport, 0 em-dash di teks DOM & tooltip,
  0 error konsol. Lebar 1600 dan 1280 tanpa chip terpotong (`04_autokey_header_*.png`).
- Shot 2 (f82 sampai f244): key berikutnya 82, 86, 90, 94, sebelumnya 90, akhir shot 244, awal shot 82.

### Perbaikan: "Ke frame terakhir shot aktif" mengabaikan batas akhir shot
User: tombol akhir shot tidak benar-benar ke akhir shot. Penyebab: `jumpShotEdge`, `jumpKeyInActiveShot` dan
`getActiveShotRange` menghitung akhir shot = awal shot berikutnya dikurangi 1 (shot terakhir = durasi scene) dan
mengabaikan `end` shot. Shot yang dipotong (mis. dibuat 3 dtk dari pandangan) jadi meloncat ke area tanpa kamera
atau ke ujung scene. Tes sebelumnya kebetulan hanya memakai shot yang tidak dipotong.
- Satu sumber: `activeShotSpan()` memakai `cutEndFrame`, `last` = frame terakhir yang masih menampilkan shot.
  Dipakai tombol awal/akhir shot, key di shot, Reset keyframe shot dan Create Shot Start→End Keys.
- Tooltip tombol menyebut frame tujuannya, mis. "Ke frame terakhir shot aktif (f149)".

Bukti (`tools/fase1/shotend.mjs`, `shots/fix_hdr/shotend_results.json`, `05_akhir_shot_dipotong.png`):
- Shot 82 dipotong di 150: akhir ke 149 (kode lama 244), di f150 sudah tanpa kamera. Dari celah f200: 149.
- Shot terakhir 720 dipotong di 800: 799 (kode lama 864). Shot utuh 245 sampai 347: 347.
- Key di shot yang dipotong tidak melewati 149 (142, 146, berhenti, kembali 142).

## Perbaikan: posisi kereta terlalu peka, lock kamera tertinggal sesudah Terbang

Keluhan user: slider "Rute" (5.92 km dalam beberapa senti layar) melesat jauh sekali digeser sedikit, satuan km
tidak terbaca. Mematikan Terbang tidak mematikan Lock Camera to View.

- Panel Posisi di rel ditulis ulang: tombol "Taruh di peron" lalu satu field "Dari peron <nama>" dalam meter
  (minus = sebelum peron, plus = sudah lewat). Seret 10 px = 1 m, Shift lebih halus, Ctrl per 1 m, klik untuk
  ketik. Peron acuan dikunci selama seret. Slider rute, field jarak absolut (16757.8 m) dan "Geser halus" dibuang.
  Jarak stasiun berikutnya di HUD masinis juga meter.
- Panel animasi tidak dirender ulang saat nilai pratinjau / key / pilihan berubah (snapshot App tidak memuat state
  animasi), jadi field memakai nilai basi. Ditambah `animUiKey` (editRev + pilihan) ke snapshot.
- Terbang menyimpan keadaan lock sebelum menyala dan mengembalikannya saat dimatikan. Membuka lock saat Terbang
  = Terbang selesai. Lock tidak lagi dimuat nyala dari sesi lalu (mulai mati, seperti Record).

Bukti (`tools/fase1/trainpos.mjs`, `shots/fix_train/`):
- Klik peron Dust Creek: 0.0 m "Tepat di peron". Seret 100 px: +10.0 m. Ketik -25: "25.0 m sebelum peron".
  Tidak ada slider rute, tidak ada "km" di panel.
- Lock: mati → Terbang on (lock nyala) → Terbang off (lock mati). Lock nyala manual → Terbang on/off → lock tetap
  nyala. Buka lock saat Terbang → Terbang mati.

## Perbaikan: kereta muter-muter dengan 2 key, kecepatan tetap, viewport buram di luar shot

Keluhan user: rekam kereta tidak bisa kecepatan konstan (momentum). Sesudah menghapus key tengah dan menyisakan
2 key, kereta melesat (layar sebelumnya: 2 key, 3184.9 km/h, posisi 16757.8 m) dan muter terus seperti ada key
di tengah. Viewport di frame tanpa shot buram.

Penyebab kereta: jadwal kereta (`serviceAt`) memakai jam simulasi engine, `s = awal + putaran x panjang rute`,
jadi makin lama app menyala `s` sudah di putaran ke-2/3, sementara film memakai waktu frame (putaran 0). Key dari
sumber berbeda (take Playtest, gabungan rekaman lama + baru, perekam yang menginterpolasi antar sampel mentah) bisa
berbeda kelipatan putaran. Loncatan putaran penuh tidak terlihat (posisinya sama), tapi begitu key tengah dihapus,
kereta harus menempuh beberapa putaran (puluhan km) di antara 2 key.
- `unwrapLaps`: sampel mentah perekam take & sampel rekam di scene disambung sebelum direduksi jadi key.
- `mergeTrainKeys`: rekaman baru disejajarkan ke putaran kurva lama di frame awalnya, lalu `fixTrainLaps`.
- `fixTrainLaps`: selisih antar key yang mustahil secara fisik (> 40 m/s) tapi hilang bila digeser kelipatan
  panjang rute = loncatan putaran, key sesudahnya digeser. Gerak sah (mis. 5 km dalam 10 menit) tidak disentuh.
- Data yang sudah tersimpan diperbaiki otomatis (dicek tiap array key kereta berganti, termasuk sesudah hapus key).

Kecepatan tetap:
- Tempomat saat mengemudi / rekam: C = tahan kecepatan sekarang persis (tanpa hambatan gulir), W/S mengubah
  target, Spasi (rem darurat) mematikan. HUD masinis menampilkan "Tempomat 36 km/h tetap".
- Panel kereta: field "Kecepatan tetap f→f" (km/h) di antara 2 key. Mengetik / menyeret membuat segmen Linear dan
  menggeser key sesudahnya. Bila segmen belum Linear, labelnya "Kecepatan rata-rata" dengan petunjuk.

Viewport buram: kamera cadangan "tanpa shot" punya aperture 6 + autofocus, dan DOF kamera shot juga dipakai di
pandangan bebas. Sekarang DOF & motion blur hanya saat melihat lewat kamera shot.

Bukti (`tools/fase1/trainfix.mjs`, `dofpanel.mjs`, `legpanel.mjs`, `shots/fix_train2/`):
- `unwrapLaps([5900, 5910, 5920, 5, 15, 25])` → 5920, 5924.1, 5934.1, ...; `fixTrainLaps` membuang +2 putaran,
  key 5 km dalam 10 menit tidak diubah.
- Rekaman kereta dirusak (separuh key +2 putaran) → otomatis tersambung lagi. Dirusak lagi + hapus key tengah →
  2 key, 36.0 km/h rata sepanjang segmen dan sesudahnya (sebelumnya ribuan km/h).
- Ketik 50 km/h → 50.0 km/h persis tiap sampel. Ketik 40 → field "Kecepatan tetap 40.0", kecepatan di playhead
  40.0 (sebelumnya rata-rata 43.2 tapi playhead 63.3 karena kurva Halus). Ctrl+Z kembali.
- Tempomat saat rekam: C di 36 km/h → sampel 35.7 km/h konstan sampai akhir, segmen terakhir 1 key Linear.
- DOF (Rendered): shot 2 viewfinder aperture 6; celah tanpa shot 0 (kamera cadangan aperture 6); pandangan bebas 0.

## Perbaikan: cara memanjangkan scene

User: scene baru 240 f (10 dtk, frame terakhir 00:00:09:23) dan tidak tahu cara memanjangkannya. Field Duration
memang ada tapi terselip di tab Properties.
- Header timeline: field **Akhir** (seperti End di header Timeline Blender) menggantikan teks "/ 864", plus
  detik di sebelahnya. Seret 1 px = 1 f (Ctrl per 10 f) atau klik lalu ketik, mis. `30*24`. Rekaman yang lewat
  akhir scene tetap otomatis memanjangkan scene.
- Work area yang menempel di akhir (durasi atau durasi - 1) ikut memanjang. Dulu work area 0..durasi-1 tetap di
  ujung lama, jadi play berhenti di akhir lama walau scene sudah dipanjangkan.
- `updateProjectMeta` mendorong snapshot undo di setiap panggilan, jadi menyeret field Duration / Passepartout
  membuat satu langkah undo per piksel. Kini field seret mendorong satu snapshot per gestur (`history: false`).

Bukti (`tools/fase1/sceneend.mjs`, `shots/fix_train2/01_header_akhir_1600.png`, `02_header_akhir_1280.png`):
scene baru Akhir 240 (10.0 dtk) → ketik 30*24 → 720, work area 0..720 → seret 100 px → 820 → Ctrl+Z 720 →
Ctrl+Z 240. Work area 0..durasi-1 lalu durasi 480 → work area 0..480. Header muat di lebar 1600 & 1280.

## Pemeran: aset manusia & kuda, pustaka garmen, bentuk badan

Permintaan user: tempat spawn kuda / karakter (karakter kok cuma satu), karakter & kuda jadi aset tetap yang bisa
dipakai ulang, tab baru untuk spawn (dropdown) atau buat custom bernama, kustomisasi manusia (topi, wajah, baju,
celana, bentuk badan) dan kuda (seperti di Playtest / Horse Lab), baju diekstrak dari semua karakter agar bisa
dipakai siapa saja, bentuk badan default / gendut / berotot / perempuan / perempuan ideal / perempuan gendut tanpa
mesh tambahan.

### Pustaka garmen (`wardrobeParts.ts`)
- Kostum dulu ditulis per karakter (`switch(id)` di `models.ts`). Sekarang 90-an potongan berdiri sendiri dalam
  kategori Topi, Rambut tambahan, Baju luar, Leher, Sabuk & senjata, Aksesoris, plus dasar badan (lengan, manset,
  kaki, alas kaki, warna sepatu, hak, kerah). Kostum = `Outfit` (dasar + daftar potongan).
- 37 karakter CAST = preset `LEGACY_OUTFITS` yang dibangun ulang angka demi angka dari kode lama. Potongan kain
  mengikuti palet karakter (baju, lis, celana, rambut, kulit); topi & barang kulit / logam memakai warna aslinya.
- Bukti identik: sidik jari per material (semua segitiga relatif grup karakter, tidak peduli pembagian mesh
  gabungan, `tools/fase1/wardhash.mjs`) sebelum vs sesudah refactor: 37 / 37 sama persis
  (`shots/cast/baseline_hashes.json`, `after_refactor_hashes.json`).

### Bentuk badan
- Deformasi halus di ruang jaket (hanya sisi depan, punggung tetap rata), diterapkan ke semua mesh di badan
  (rompi, mantel, kancing, sabuk ikut) sebelum mesh digabung. Tidak ada mesh tambahan. Badan bawaan tetap memakai
  geometri lama (segmen tambahan hanya bila bentuknya bukan default).
- Gendut: perut bulat +6 cm ke depan, hampir tidak melebar. Berotot: dada atas +3 cm. Perempuan: dua tonjolan dada
  lembut yang menyatu + pinggang sedikit ramping. Perempuan ideal: lebih jelas + pinggul sedikit. Perempuan gendut:
  dada + perut.
- Karakter perempuan bawaan (Clara, Mara, Rosa, Ruth, Elizabeth, Sari) kini memakai badan Perempuan. Kerah Ruth
  (dua oval besar di dada yang terlihat seperti mesh dada tambahan) diganti kerah V pipih di garis leher.
  Sidik jari: hanya 6 karakter itu yang berubah, 31 lainnya identik (`after_cast_hashes.json`).

### Aset pemeran (`castAssets.ts`)
- Bawaan: semua karakter CAST + 19 kuda bernama dari film. Custom: disalin dari aset lain lalu diubah, disimpan di
  localStorage + disk (`/__rigmo_castasset` → `rigmo-data/cast/<id>.json`), dan disalin ke file project yang
  memakainya (`RigmoFile.castAssets`) supaya tampil sama di komputer lain.
- `Actor.character` = id CAST atau aset custom (`findLook`). Kuda scene menyimpan `tack`, `hair`, `asset`.
  Stage membangun ulang kostum aktor bila asetnya diubah, dan menerapkan bulu / perlengkapan / rambut kuda.
- Kostum pemain di Playtest juga bisa memakai aset custom.

### Tab Pemeran (Properties, grup Aktor) + menu Add
- Manusia / Kuda → pilih aset (buatan kamu di atas, bawaan film di bawah) → Tambah ke scene (muncul di titik
  tengah pandangan yang mengenai lantai, menghadap kamera, digeser bila ada pemeran di dekatnya).
- Salin jadi aset baru (nama) → editor: Badan (bentuk, tinggi, kulit, rambut), Wajah (kumis, kumis setang,
  jenggot, brewok, alis, bulu mata, bintik, bekas luka, lipstik), Kostum (warna baju / lis / celana + potongan per
  kategori), Lengan, kaki & alas kaki. Kuda: bulu, surai, ekor, warna rambut, pelana, tanduk, sanggurdi, selimut,
  tali kekang, tas pelana, gulungan, tali dada, lentera.
- Di scene ini: daftar pemeran, ganti nama, Pakai aset terpilih (gerak & animasi tetap), Hapus (bisa Ctrl+Z).
- Menu Add di header viewport: Manusia (Pemeran) / Kuda (Pemeran) membuka tab ini. Memilih pemeran saat di tab
  Pemeran tidak lagi melompat ke tab Animasi.

### Bukti (`tools/fase1/castui.mjs`, `castpersist.mjs`, `castshow.mjs`, `castrec.mjs`, `bodyvis*.mjs`)
- Lewat UI: Add → Manusia (Pemeran) → Walt → Tambah ke scene → Salin "Koboi Gendut" → Gendut, topi bowler, mantel
  debu → Pakai aset terpilih: aktor memakai aset custom, kostum dibangun ulang. Kuda: Shadow → Salin "Kuda Uji" →
  Golden Palomino, selimut biru kavaleri, surai kepang → dipakai, model kuda ikut berubah.
- Profil browser baru: aset custom & pemeran pulih dari disk. File aset di disk dihapus + profil baru: aset tetap
  pulih dari salinan di file project (Walt tetap Koboi Gendut, kuda tetap Palomino).
- Rekam di scene dengan pemeran custom: pemain engine memakai kostum custom, take f12 sampai f48, 0 error.
- Foto: `shots/cast/08_depan_perempuan.png` (default, perempuan, perempuan ideal, perempuan gendut),
  `16_perempuan_bawaan_depan.png`, `18_aset_custom_depan.jpg`, `11_panel_manusia.png`, `13_panel_kuda.png`.

### Perbaikan: bentuk gendut kurang ke bawah
User: bentuk gendut aneh, bagian bawahnya kurang. Penyebab: perut berhenti mendadak di ujung bawah baju (tepat di
pinggul), menyisakan "rak" ke tutup pinggul di bawahnya, dan puncak perutnya terlalu tinggi.
- Puncak perut diturunkan ke sekitar sabuk, naik landai ke dada dan menutup cepat di bawah.
- Bentuk berperut (Gendut, Perempuan gendut) mendapat lanjutan badan di bawah ujung baju yang mengecil mengikuti
  tutup pinggul (`bellyUnderGeometry`), jadi perut menutup bulat ke arah pinggul. Rompi & sabuk ikut perut.
- Bukti: `shots/cast/20_perut_profil_polos.jpg`, `21_perut_serong_polos.jpg`, `22_perut_profil_rompi.jpg`,
  `23_perut_serong_rompi.jpg` (default, gendut, perempuan gendut).

### Perbaikan ulang: bentuk gendut jelek (karung menggantung, garis tembus)
User: "mesh terjelek", "buta". Versi sebelumnya: lanjutan mesh di bawah baju membuat perut seperti karung yang
menggantung di antara kaki; percobaan berikutnya (bola pinggul rig diperbesar) meninggalkan garis tembus bergerigi
dan lekukan di perut bawah karena tabung baju dan bola pinggul adalah dua benda terpisah yang saling memotong.
- Bentuk berperut kini memakai badan utuh (`torsoShellGeometry`): satu permukaan dari kerah sampai selangkangan
  yang di bawah pinggul menutup membulat, menggantikan tabung baju + bola pinggul rig (yang disembunyikan).
  Perut bentuk telur dibentuk di permukaan itu; garmen ikut deformasi yang sama.
- Garis tinta tipis (inverted hull, material tinta rig) mengikuti badan yang sudah dibentuk.
- Bukti: `shots/cast/20_perut_profil_polos.jpg`, `21_perut_serong_polos.jpg`, `22_perut_profil_rompi.jpg`,
  `23_perut_serong_rompi.jpg` (default, gendut, perempuan gendut): tanpa garis tembus, tanpa lekukan.

## Rekam di scene: langsung naik kuda, kecepatan awal, ragdoll kuda terekam — 2026-12-20

Permintaan user: di mode rekam belum bisa langsung menaikkan karakter ke kuda; belum ada kecepatan awal jalan /
lari untuk karakter dan kuda; ragdoll kuda tidak terekam padahal ragdoll karakter terekam.

### Menu Rekam → bagian "Awal rekaman" (`SceneRecControls.tsx`)
- **Naik kuda**: Seperti di scene / Kuda terdekat / kuda tertentu di scene. Karakter yang berjalan kaki di frame
  mulai langsung duduk di pelana kuda itu saat diambil alih (yang sudah berkuda tetap di kudanya). Item karakter di
  menu menampilkan rencananya, mis. "Walt → naik Shadow".
- **Jalan kaki**: Scene / Diam / Jalan / Lari. **Kuda**: Ikut scene / Diam / Jalan (2 m/s) / Trot (4) / Canter (9) /
  Gallop (14). "Ikut scene" = kecepatan subjek di frame mulai (aktor yang sedang berjalan sekarang juga diteruskan,
  dulu hanya kuda).
- Opsi tersimpan bersama opsi rekam lain (`rigmo.max.sceneRec.v1`); kuda pilihan yang tidak ada di scene lain
  tampil sebagai "Seperti di scene".
- Perbaikan sampingan: klik item daftar BlenderSelect (dirender di portal) dulu dianggap klik di luar popover dan
  menutup popover rekam. Sekarang diabaikan.

### Tempomat kecepatan awal (`engine.ts` `startRecMotion`, `recCruise`)
- Subjek langsung melaju tanpa ancang-ancang: jalan kaki lewat `Locomotion.handoffFromExternal` (langkah aktif
  sejak frame pertama), kuda lewat kecepatan + progres pace yang sesuai gait (`horsePaceFor` / `horseSpeedForPace`,
  tabel gait yang sama dengan `applyManual`).
- Kecepatan itu ditahan seperti W (dan Shift) ditahan sampai pemain menekan W / S / Ctrl, klik lantai, turun / naik
  kuda, atau ragdoll. A / D dan mouse tetap membelokkan, ketukan Shift tetap menaikkan gait kuda.
- Celah lama yang ikut tertutup: kuda yang diambil alih saat berlari dulu hanya mendapat kecepatan awal tanpa progres
  pace, jadi menahan W langsung menurunkannya ke 1,5 m/s.
- HUD rekam: "Tempomat 14.0 m/s ditahan · W, S, atau Ctrl untuk ambil alih".

### Langsung naik kuda (`rigmoStage.ts` `recMountTarget`, `sceneRecMountPlan`)
- Kuda engine ditaruh di pose kuda pilihan, karakter `setMountedImmediate` di pelana, warna kuda dicerminkan.
- Karakter dipindah > 1,5 m ke pelana → take karakter DAN kudanya tanpa blend masuk (`cutIn`). Blend akan meluncurkan
  karakter melintasi scene; bila hanya kuda yang di-blend, pelana tertinggal dari penunggang (uji pertama: penunggang
  lepas 35 cm dari pelana dan tangan tembus leher kuda 12–15 cm di f25–f30, hilang sesudah keduanya dipotong).

### Ragdoll kuda terekam (`horseModel.ts`, `takes.ts`)
- Penyebab: perekam membaca `HorseModel.lastIK`, yang hanya diisi jalur IK. Saat ragdoll / bangkit, model digerakkan
  `applyRagdollWorldPose`, jadi take membekukan pose terakhir sebelum jatuh.
- `applyRagdollWorldPose` kini menulis pose yang tampil ke `lastIK` sebagai parameter IK (badan dari quaternion →
  heading / pitch / roll YXZ, leher, kebalikan rumus kepala, ekor, kuku) + `rag` (mode 1 = ragdoll, 2 = bangkit,
  4 lutut dunia). `applyLocomotionWorldIK` dengan `rag` memutar ulang badan lewat IK dan kaki lewat pemecah kaki
  ragdoll yang sama (`solveRagdollLegs`, dipisah dari `applyRagdollWorldPose`).
- Format take: `TakeClip.horseRag` (13 float per frame) terpisah dari 34 float kuda, jadi take lama tetap terbaca.
  Interpolasi guling badan lewat jalur terpendek (ragdoll bisa melewati ±180°); pergantian ragdoll ↔ IK memakai
  kaki frame terdekat. Bake: frame ragdoll selalu jadi pose key (47 float). Geser / putar take ikut memindah lutut.
- Ikut terbawa: Rekam Take di Playtest, gizmo / fokus kamera, deteksi penunggang, dan Import pose film (kuda film yang
  ragdoll kini tersimpan dengan lututnya).

### Bukti (`tools/fase1/recstart.mjs`, `recstart2.mjs`, `recvis.mjs`, `lbcheck.mjs`; `shots/rec_start/`)
Proyek baru, mulai lewat menu Rekam (klik mouse asli di select), 2,7 fps SwiftShader dengan timeScale fps/24:
- Menu: Naik kuda → Kuda terdekat, Kuda → Gallop dipilih dengan klik; popover tetap terbuka; item "Walt → naik
  Shadow". Tombol enum Jalan kaki tidak terpotong (lebar 52 px). `01_menu_awal_rekaman.png`.
- Walt (9 m dari Shadow) → langsung di pelana di f24, Shadow 14,0 m/s ditahan tempomat f24–f97 tanpa satu tombol pun
  (12 sampel, gait gallop). Take terkait, keduanya `blendIn` 0, kecepatan di take 13,8–14,3 m/s, pinggul tetap di
  pelana (3–10 cm dari pusat kuda), **0 anomali** f24–f96. `02_naik_langsung_gallop_f23-40.jpg`.
- Jalan kaki + Lari: 5,6 m/s ditahan f24–f60 tanpa tombol; W → tempomat lepas, turun ke jalan 2,0 m/s. Take 0
  anomali. Blend masuk 8 f dari pose berdiri ke lari membuat pinggul sempat 8,2 m/s di f31 (mengejar posisi take),
  lalu 5,6 m/s. `03_lari_awal_f23-31.jpg`.
- Ragdoll (Walt naik Shadow, canter, K): kuda ragdoll, Walt terlempar ragdoll, kuda bangkit. Klip: 189 frame ragdoll
  + 47 frame bangkit. Putar ulang vs pose live di frame yang sama (lutut + kuku dunia): ragdoll rata-rata 2,9 cm
  (p90 7,1, maks 15,8), bangkit rata-rata 3,1 cm; sisa selisih dari frame live yang tidak tepat bulat (±0,12 f).
- Screenshot live vs putar ulang dari pose kamera yang sama (gallop 14 m/s → K): `04` kuda jatuh & rebah, `05`
  penunggang terlempar, `06`/`07` kuda (sebagai subjek) bangkit sampai idle. Cocok di semua frame.
- Bake take kuda ber-ragdoll → 155 pose key (139 ragdoll), pose sesudah bake vs take: selisih 0 cm.
- Regresi Last Bloom S01 (opsi default): Caleb di Midnight 9,6 m/s di f300, ditahan tempomat sampai Ctrl (rem ke
  2,9 m/s), take terkait blend 8/8 seperti dulu, langkah 35–45 cm/frame, 0 anomali f300–f330 (3 anomali f296–f298 =
  koreografi bawaan S01, F1-11).
- Semua tulis diblokir (2–9 per uji), `md5sum cine/*.json actor-anim/*.json` sama sebelum / sesudah.

### Catatan
- Uji pertama menabrakkan Shadow ke gedung karena arah hadap acak; ragdoll akibat tabrakan itu juga terekam. Uji
  ulang memakai arah dengan jalur lega 70 m.
- Gait awal yang dipaksa dari subjek yang diam = perubahan mendadak di frame mulai (kuda f24 berdiri → f25 langkah
  gallop). Untuk sambungan mulus dari gerak scene, pakai "Ikut scene".
