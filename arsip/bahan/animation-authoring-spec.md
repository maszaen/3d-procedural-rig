# Rigmo Animation Authoring — Spec UX & Kapabilitas

Tujuan: kamu sendiri yang menganimasikan karakter (manusia + kuda) untuk film **The Last Bloom**,
memakai semua logic procedural playtest sebagai "bahan mentah", lalu di-bake jadi keyframe yang bisa
diedit bebas. Tidak ada lagi pose yang dikunci di kode (seperti `lastBloom/ride.ts` sekarang).

---

## 1. Konsep inti (3 kata saja)

| Istilah | Artinya | Bisa diedit? |
|---|---|---|
| **Take** | Rekaman procedural: input kamu (WASD, E naik kuda, dll) + seed + state awal, dari frame A ke B | Bisa di-trim, di-geser, di-rekam ulang sebagian (punch-in). Isi geraknya tetap hasil simulasi |
| **Bake** | Mengubah Take jadi keyframe per kontrol sendi | — |
| **Keys** | Keyframe sendi (sparse, kurva bezier) | Bebas total: geser, ubah kurva, hapus, tambah |

Satu aktor = satu track. Di track itu Take dan Keys bisa hidup berdampingan di rentang waktu berbeda
(misal f0–120 masih Take jalan procedural, f120–300 sudah di-bake dan diedit tangan).

Take disimpan sebagai **input + seed**, bukan pose. Konsekuensinya: kalau nanti logic naik kuda
diperbaiki, Take yang belum di-bake otomatis ikut membaik saat di-simulasi ulang. Begitu di-bake,
hasilnya beku dan sepenuhnya milikmu.

---

## 2. Dua mode

Toggle di toolbar atas / tombol **Tab**.

### ▶ PLAY mode (procedural)
- Viewport = playtest biasa. Kamu kontrol karakter terpilih (manusia atau kuda) dengan input normal.
- Timeline tetap kelihatan di bawah, playhead jalan real-time 24 fps.
- **R** = mulai rekam di posisi playhead. Aktor lain yang sudah punya Take/Keys ikut diputar
  (jadi kamu bisa akting "bereaksi" ke aktor lain). **R** lagi / **Esc** = stop.
- Hasilnya muncul sebagai strip Take berwarna di track aktor.
- **Punch-in**: set range in/out di timeline (I/O seperti editor video), tekan R → simulasi diputar
  otomatis sampai in, kontrol diserahkan ke kamu di in, rekam sampai out, lalu sisanya tetap.
- Rekam dua aktor sekaligus (rider + kuda) = satu **Linked Take** (lihat §6).

### ✎ ANIM mode (keyframe)
- Simulasi berhenti. Pose karakter = hasil evaluasi track (Take disimulasi ulang dari cache, Keys dievaluasi kurva).
- Klik karakter → terpilih, kontrol sendinya muncul sebagai titik/lingkaran di viewport.
- Klik kontrol → gizmo rotate/move. Drag = ubah pose. Auto-key (**K**) menyala → langsung jadi key.
- Mencoba edit di rentang yang masih Take → muncul prompt kecil: **"Bake range ini dulu? [B]"**.

---

## 3. Alur kerja utama (yang kamu minta)

```
PLAY: taruh playhead di f240 → R → naik kuda pakai E → gallop → R stop
      → strip Take "mount+gallop" f240–410 muncul (rider + kuda linked)
ANIM: klik strip → B (Bake)
      → dialog kecil: [Kontrol: semua | hanya badan atas | ...] [Reduce keys: ●──── toleransi]
      → Take berubah jadi Keys. Key di-reduce otomatis (bukan 1 key per frame)
      → edit: kaki kiri kena croup di f318? klik ankle_L → geser → beres
```

**Reduce keys** penting: bake mentah = 24 key/detik/kontrol (tidak bisa diedit manusia). Kita jalankan
curve fitting (Ramer–Douglas–Peucker + bezier fit) dengan toleransi yang bisa kamu geser sambil lihat
preview error. Default: error < 0.5 cm posisi / < 0.5° rotasi.

Opsi lain saat bake: **Bake ke Layer Dasar + buat Layer Edit kosong** (default, lihat §5) supaya
hasil bake tidak pernah rusak oleh editanmu.

---

## 4. Control rig (apa yang bisa kamu key)

Karakter kita bukan skeleton rotasi tapi stickman berbasis posisi + IK (`WorldPose`). Jadi kita taruh
**control rig** di atasnya, persis seperti rig animator di Maya/Blender:

### Manusia
| Kontrol | Tipe | Isi |
|---|---|---|
| `root` | move+rotate | posisi pelvis + yaw (badan berpindah) |
| `hips` | rotate | pitch/roll/twist pelvis |
| `chest` | rotate | torsoPitch/Roll/Twist |
| `head` | rotate + look-at opsional | yaw/pitch/roll |
| `hand_L/R` | move (IK) + rotate | target tangan + pole siku |
| `foot_L/R` | move (IK) + rotate | target ankle + pole lutut + footPitch + roll toe/heel |
| `elbow_L/R`, `knee_L/R` | pole | arah tekuk |
| per lengan/kaki | **IK ↔ FK** switch | FK = pitch/abduct/flex (LimbSpec yang sudah ada) |
| jari/props | (fase lanjut) | grip open/close |

### Kuda
| Kontrol | Isi |
|---|---|
| `root` | posisi + yaw body |
| `body` | pitch/roll, rootLift |
| `neck`, `head` | pitch/yaw (+ roll head) |
| `leg_FL/FR/HL/HR` | IK hoof target (+ FK `HorseLegAngles` toggle) |
| `ears`, `tail` | perk / lift / swish |

### Space switching (kunci untuk naik kuda)
Tiap kontrol IK punya **space**: `world` | `body` | `horse.saddle` | `horse.root` | `prop`.
Kaki rider di stirrup = `foot_L` di space `horse.saddle` → kamu edit gerak kuda, kaki rider ikut,
tidak tembus. Ganti space di tengah shot tanpa lompatan (otomatis kompensasi pose, seperti
"space switch with match" di rig profesional).

---

## 5. Layer animasi

Track aktor punya layer (tumpuk dari bawah):

1. **Base** — hasil bake (atau key tangan awal).
2. **Edit** (additive) — offset yang kamu buat. Edit lutut 5° di f300 = satu key additive dengan falloff,
   bukan merusak 170 key bake di bawahnya.
3. Layer tambahan bebas (misal "napas", "gemetar takut"), bisa mute/solo/weight 0–1.

Ini yang bikin "gampang develop": kamu tidak pernah takut merusak hasil bake. Kalau jelek, mute layer.

---

## 6. Linked Take (rider + kuda)

Rekam naik/turun kuda = satu Take yang mengikat dua aktor. Strip-nya muncul di kedua track
dengan ikon rantai. Bake satu = bake keduanya, dan kontak (tangan di saddle horn, kaki di stirrup,
duduk di saddle) otomatis jadi **constraint** di space kuda, bukan posisi world mati.

Detektor anomali yang sudah ada (`mountAnomalyDetector`) dijalankan otomatis setelah bake dan setiap
edit: frame bermasalah (tembus kuda, ROM berlebih, snap) diwarnai **merah di timeline** — klik =
loncat ke frame itu dengan kontrol yang salah sudah terpilih.

---

## 7. Layout layar (ANIM mode)

```
┌─────────────┬──────────────────────────────────────────┬────────────────┐
│ OUTLINER    │                                          │ INSPECTOR      │
│ ● Ellie     │              VIEWPORT                    │ Kontrol: knee_L│
│   └ Base    │   (klik karakter / klik titik kontrol,   │ space: world ▾ │
│   └ Edit ◐  │    gizmo rotate/move, onion skin ±N)     │ IK ●  FK ○     │
│ ● Horse     │                                          │ pitch  ▮▮▮ 12° │
│ ● Cole      │                                          │ pose library ▾ │
├─────────────┴──────────────────────────────────────────┴────────────────┤
│ TIMELINE  [▶PLAY|✎ANIM]  ⏺R  K auto  f 318 / 648    filter: ▾ terpilih  │
│ Ellie   ▸ [===Take walk===][◆──◆───◆──◆ keys ─────◆]   ▒▒ merah=anomali │
│   ▾ root   ◆────◆─────────◆                                             │
│   ▾ foot_L ◆──◆──◆────◆                                                 │
│ Horse   ▸ [⛓ Take mount+gallop ════════]                                │
│ Camera  ▸ (track kamera yang sudah ada, tidak disentuh)                 │
└─────────────────────────────────────────────────────────────────────────┘
```

- Timeline = **CameraTimeline yang sudah ada diperluas** dengan baris aktor. Dope sheet + Graph Editor
  + EasePicker yang sudah kamu pakai untuk kamera, dipakai juga untuk sendi. Satu muscle memory.
- Baris aktor collapse → satu summary key per frame. Expand → per kontrol. Filter "hanya kontrol terpilih".
- Onion skin (ghost pose ±2/±5 frame) toggle **O**.

---

## 8. Hotkey

| Key | Aksi |
|---|---|
| Tab | PLAY ↔ ANIM |
| Space | play/pause |
| ← / → , Shift+← / → | ±1 frame, ±key berikutnya |
| R | rekam Take (PLAY) |
| I / O | set in/out range |
| B / Shift+B | bake Take terpilih / bake range |
| S | set key kontrol terpilih (semua channel) |
| K | auto-key on/off |
| W / E | gizmo move / rotate |
| F | fokus kamera ke kontrol/karakter |
| Ctrl+C / Ctrl+V / Ctrl+Shift+V | copy pose / paste / paste mirror |
| Shift+click | multi-select kontrol |
| H / Alt+H | sembunyikan kontrol / tampilkan semua |
| O | onion skin |
| Ctrl+Z / Ctrl+Shift+Z | undo/redo (memakai undoStore IndexedDB yang sudah ada) |

---

## 9. Penyimpanan & keamanan data

- File baru `actor-anim/<projectId>.json` lewat plugin dev-server (pola sama dengan `/__rigmo_cine`).
  Animasi buatanmu = `userEdited`, kode tidak pernah menimpa. Reset hanya oleh kamu.
- Take disimpan kecil (input + seed + state awal), di-cache hasil simulasinya di `SimFrameCache`.
- Keys disimpan per kontrol sebagai `CurveSpec` (format kurva bezier yang sama dengan kamera).
- Determinisme: rekaman Take memakai RNG seeded (`mulberry32`) seperti playback studio, jadi Take
  selalu diputar ulang identik. Live playtest saat ini pakai `Math.random` → saat merekam diganti seeded.

---

## 10. The Last Bloom

Sekarang s01/s02 di-bake di kode (`ride.ts bake()`, `home/blocking.ts rehearse()`) dan langsung ditulis
ke view, jadi tidak bisa diedit di UI. Migrasi:
1. Tombol **"Import ke timeline"**: hasil bake kode → Base layer Keys per aktor (sudah di-reduce).
2. Setelah itu sumber kebenaran = `actor-anim/last_bloom_s01.json` milikmu. Kode lama jadi fallback saja.

---

## 11. Fase pembangunan

| Fase | Isi | Hasil yang bisa kamu pakai |
|---|---|---|
| **1. Pose manual** ✅ | Seleksi karakter (manusia + kuda), control rig + gizmo, Keys + baris aktor di timeline, auto-key, simpan `actor-anim/*.json` | Animasi tangan penuh dari nol |
| **2. Record & Bake** ✅ | Mode PLAY/ANIM, Take (input+seed), punch-in, bake + reduce keys | Alur "rekam procedural → bake → edit" |
| **3. Layer & Linked** ✅ | Layer additive, Linked Take rider+kuda, space switching, constraint kontak, anomali merah di timeline | Edit naik kuda tanpa tembus |
| **4. Last Bloom** ✅ | Import bake kode ke timeline, onion skin, pose library, mirror | Mulai garap film |

Setiap fase diverifikasi live di editor + tangkapan layar fase yang diedit, sebelum lanjut.


---

## Catatan implementasi Fase 2 (beda dari rencana awal)

- **Rekam di Playtest, pasang di Studio.** Take direkam di Playtest (F9) dengan semua logic asli (jalan, lari, naik/turun
  kuda, dst.). Hasilnya dipasang di playhead aktor lewat panel *Animasi Aktor ▸ Take Rekaman*. Opsi "Sejajarkan"
  memutar dan menggeser take supaya awalnya pas di posisi dan arah aktor. Belum ada mode PLAY langsung di dalam timeline
  film dengan aktor lain ikut diputar.
- **Take disimpan sebagai pose, bukan input + seed.** Playtest belum deterministik (`Math.random` tanpa seed), jadi
  yang disimpan adalah pose per frame (24 fps). Akibatnya, perbaikan logic setelah merekam tidak ikut ke take lama;
  take harus direkam ulang.
- **Bake** → pose key jarang (reduksi dengan toleransi cm, error dijamin di bawah toleransi). Pose key bisa digeser
  dan dihapus di baris "Pose (bake)". Edit kontrol di atasnya menjadi lapisan offset.
- **Edit lokal:** key baru otomatis memudar dalam ±N frame (default 12) lewat key penahan ○.
- Library take ada di `actor-anim/takes/` (take yang dibuang dipindah ke `takes/trash/`, tidak dihapus permanen).

## Catatan implementasi Fase 3

- **Layer**: layer dasar "Edit" + layer tambahan (mute / solo / bobot 0–100%, gabung ke bawah, hapus). Edit selalu masuk
  ke layer aktif. Nilainya dikonversi supaya hasil gabungan persis sesuai yang kamu atur di viewport/slider.
- **Penunggang ikut kuda**: aktor yang pelvisnya di atas pelana otomatis ikut transform badan kuda (root, angkat,
  pitch, roll) saat kudanya diedit atau di-take. Ini menggantikan "Linked Take constraint" di rencana awal.
- **Kontak (space switching)**: tangan/kaki bisa dikunci ke titik **dunia** (kaki menapak, tangan di pagar) atau ke
  **kuda** (tali kekang, pelana, sanggurdi) mulai playhead, dilepas di frame lain, dengan transisi masuk/keluar.
  Tampil sebagai bar biru (dunia) / hijau (kuda) di baris kontrol.
- **Anomali**: pemeriksa terpisah `anim/animCheck.ts` (detektor playtest tidak diubah) untuk tembus tanah, tembus kuda,
  ROM lutut/siku/leher, lutut terbalik, kaki/betis nyilang, dan snap antar frame.
  - Rentang take/pose key di-scan penuh otomatis ±0,35 dtk setelah edit. Frame lain diperiksa saat terlihat (scrub/play).
  - Tanda merah/oranye di baris aktor. Klik tanda untuk lompat ke frame itu dan memilih kontrol yang memperbaikinya.
- Batasan: kunci kaki ke dunia tidak bisa menarik badan; bila badan berjalan terlalu jauh, kaki berhenti di batas
  panjang tungkai.

## Catatan implementasi Fase 4

- **Import Pose Film ke Timeline** (panel Animasi Aktor): pose dasar aktor (+ kuda) diambil per frame dari sim atau
  film set (Last Bloom S01: 649 frame dalam ±3 dtk), dipasang di posisi aslinya, lalu langsung di-bake.
  - Akurasi terhadap film asli ≤ 1 cm.
  - Pose key kuda saat gallop rapat (hampir tiap frame), karena kuku bergerak terlalu cepat untuk direduksi.
- **Onion skin** (O): ghost kerangka ±N × jarak frame (merah = sebelum, hijau = sesudah). Di rentang take/pose ghost
  langsung tersedia; di bagian procedural, ghost muncul setelah frame itu pernah tampil.
- **Pose Library**: simpan pose (nilai kontrol + pose penuh), lalu terapkan sebagai **Kontrol** (offset) atau
  **Penuh** (pose key yang disejajarkan ke posisi/arah aktor), masing-masing bisa dicerminkan (⇋).
  Disimpan di localStorage + `actor-anim/poses.json`.
- **Copy/paste pose**: Ctrl+C / Ctrl+V / Ctrl+Shift+V (tempel cermin) untuk kontrol terpilih atau semua kontrol.
- Temuan scan pada animasi Last Bloom S01 asli (setelah import):
  - Kaki kanan masuk pelana di f282–297 (3–6 cm).
  - Betis/paha bersilang di f559–560.
  - Tangan masuk leher Midnight di f601–604 (3–5 cm).
