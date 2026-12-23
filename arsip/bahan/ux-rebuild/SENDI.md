# Sendi manusia & kuda: daftar, batas putar, dan kontrol di Animate

Batas putar = rentang gerak (ROM) normal dewasa sehat, diukur dari posisi netral (berdiri tegak, lengan di
samping badan, telapak menghadap depan). Manusia: nilai acuan klinis umum (goniometri, mis. tabel AAOS). Kuda:
nilai goniometri klinis kuda dewasa; sumber berbeda beberapa derajat, jadi angka ditulis dibulatkan (≈).

Kolom **Rig** = sendi itu ada di model Rigmo dan bisa diputar di mode Animate, beserta batas yang dipakai.
Sendi yang tidak punya tulang di model (jari, rahang, putar lengan bawah, dst.) ditulis apa adanya.

---

## 1. Manusia

### Kepala & leher
| Sendi | Gerak & batas | Rig |
|---|---|---|
| Temporomandibular (rahang) | buka ≈ 25–30° (40–50 mm), geser samping ≈ 10 mm | tidak ada (wajah = ekspresi gambar) |
| Atlanto-oksipital (C0–C1) | angguk: fleksi 10–15°, ekstensi 25° | digabung ke **Kepala & leher** |
| Atlanto-aksial (C1–C2) | toleh: rotasi 40–45° per sisi | digabung ke **Kepala & leher** |
| Servikal C2–C7 | fleksi 35–40°, ekstensi 50–60°, lateral 40–45°, rotasi 35–40° | digabung ke **Kepala & leher** |
| **Total kepala + leher** | fleksi 50°, ekstensi 60°, lateral 45° per sisi, rotasi 80° per sisi | **Kepala & leher**: X −60..50, Y ±80, Z ±45 |

### Batang badan
| Sendi | Gerak & batas | Rig |
|---|---|---|
| Torakal T1–T12 | fleksi 20–45°, ekstensi 25°, lateral 20–40°, rotasi 30–35° | digabung ke **Tulang belakang** |
| Lumbal L1–L5 | fleksi 50–60°, ekstensi 25°, lateral 20–25°, rotasi 5–15° | digabung ke **Tulang belakang** |
| **Total torakolumbal** | fleksi 80°, ekstensi 30°, lateral 35° per sisi, rotasi 45° per sisi | **Tulang belakang**: X −30..80, Y ±45, Z ±35 |
| Lumbosakral & sakroiliaka | sangat kecil (≈ 2–4°), gerak panggul lewat pinggul | **Root** (seluruh badan, bebas) |

### Gelang bahu & lengan
| Sendi | Gerak & batas | Rig |
|---|---|---|
| Sternoklavikular | elevasi 45°, depresi 5–10°, protraksi / retraksi 15° | tidak ada (bahu menempel di badan) |
| Akromioklavikular | ≈ 20–30° total | tidak ada |
| Skapulotorakal | elevasi / depresi, rotasi ke atas ≈ 60° | tidak ada (termasuk di fleksi bahu 180°) |
| Glenohumeral (bahu) | fleksi 180°, ekstensi 60°, abduksi 180°, adduksi 30–45°, rotasi internal 70°, eksternal 90° | **Bahu kiri / kanan**: fleksi −60..180, abduksi −45..90*, rotasi internal 70 / eksternal 90 |
| Humeroulnar + humeroradial (siku) | fleksi 0–150°, hiperekstensi 0–5° | **Siku kiri / kanan**: fleksi 0..150 |
| Radioulnar (putar lengan bawah) | pronasi 80°, supinasi 80° | tidak terlihat (tangan berbentuk bola) |
| Radiokarpal + midkarpal (pergelangan tangan) | fleksi 80°, ekstensi 70°, deviasi radial 20°, ulnar 30° | tidak ada (tangan bola, tanpa arah) |
| Karpometakarpal ibu jari | abduksi 70°, fleksi 15°, ekstensi 20°, oposisi | tidak ada jari |
| MCP jari (5) | fleksi 90°, ekstensi 0–45°; ibu jari fleksi 50° | tidak ada jari |
| PIP jari (4) / IP ibu jari | fleksi 100° / 80° | tidak ada jari |
| DIP jari (4) | fleksi 90° | tidak ada jari |

\* Abduksi di rig diukur di luar bidang depan-belakang badan: lengan terangkat lurus ke atas lewat samping =
fleksi 180 + abduksi 0, jadi abduksi anatomis 180° tetap tercapai.

### Tungkai
| Sendi | Gerak & batas | Rig |
|---|---|---|
| Coxofemoral (pinggul / paha) | fleksi 120°, ekstensi 30°, abduksi 45°, adduksi 30°, rotasi internal 45°, eksternal 45° | **Paha kiri / kanan**: fleksi −30..120, abduksi −30..45, rotasi ±45 |
| Tibiofemoral (lutut) | fleksi 0–135°, hiperekstensi 0–10°; rotasi tibia saat menekuk int 10° / eks 30–40° | **Lutut kiri / kanan**: fleksi 0..135 |
| Patellofemoral | ikut lutut | ikut lutut |
| Talocrural (pergelangan kaki) | dorsofleksi 20°, plantarfleksi 50° | **Pergelangan kaki**: X dorso 20 / plantar 50 |
| Subtalar | inversi 35°, eversi 15° | tidak terlihat (telapak satu segmen, tanpa guling) |
| Midtarsal | aduksi 20°, abduksi 10° kaki depan | **Pergelangan kaki**: Y putar telapak ±20 |
| MTP jari kaki | ibu jari ekstensi 70°, fleksi 45°; jari lain 40° / 40° | tidak ada (telapak satu segmen) |
| IP jari kaki | fleksi 60–90° | tidak ada |

---

## 2. Kuda

### Kepala, leher, telinga
| Sendi | Gerak & batas | Rig |
|---|---|---|
| Temporomandibular (rahang) | buka ≈ 20–30° | tidak ada (kepala satu bentuk) |
| Telinga (otot aurikular, tulang rawan) | putar ≈ 180° (±90° dari depan), tegak / rebah ≈ 60–90° | **Telinga** (keduanya) + **Telinga kiri / kanan**: tegak −70..25, putar ±90 |
| Atlanto-oksipital (poll) | angguk fleksi + ekstensi ≈ 90° total, lateral ≈ 10° | **Kepala**: angguk −45..45 |
| Atlanto-aksial | rotasi / miring kepala ≈ ±30° | **Kepala**: toleh ±30, miring ±30 |
| Servikal C2–C7 | turun (merumput) ≈ 80–90°, naik ≈ 30–35°, lateral ≈ ±50–60° | **Leher**: turun −35..85, toleh ±55, guling ±20 |

### Batang badan & ekor
| Sendi | Gerak & batas | Rig |
|---|---|---|
| Torakal T1–T18 | fleksi / ekstensi ≈ 8–10° total, lateral ≈ ±10°, rotasi aksial ≈ ±5° | digabung ke **Tulang belakang** |
| Lumbal L1–L6 | fleksi / ekstensi ≈ 5–10°, lateral kecil | digabung ke **Tulang belakang** |
| Lumbosakral (L6–S1) | fleksi / ekstensi ≈ 20–30° | digabung ke **Tulang belakang** |
| **Total lengkung badan** | lateral ≈ ±20° | **Tulang belakang**: lengkung ±20 |
| Badan terhadap tanah | bukan sendi (mendongak / rearing, miring) | **Badan**: bebas |
| Koksigeal (ekor Cd1–Cd20) | angkat ≈ 90°, turun / jepit ≈ 25°, kibas ≈ ±70° | **Ekor**: angkat −25..90, kibas ±70 |

### Kaki depan (kuda tidak punya tulang selangka; skapula menempel lewat otot)
| Sendi | Sudut berdiri, gerak & batas | Rig |
|---|---|---|
| Skapula ke badan (sinsarkosis) | geser / putar ≈ 20–25° | digabung ke **Bahu** |
| Scapulohumeral (bahu) | berdiri ≈ 120°; fleksi ≈ 35°, ekstensi ≈ 30° | **Bahu**: ayun maju 35 / mundur 30, abduksi −10..20 |
| Siku (cubiti) | berdiri ≈ 145°; fleksi ≈ 85°, ekstensi ≈ 10° | di rig tersembunyi di badan, digabung ke **Bahu** |
| Karpus (lutut depan) | berdiri lurus 180°; fleksi ≈ 140° (kuku menyentuh siku), hiperekstensi ≈ 5° | **Karpus**: tekuk 0..140 |
| Fetlock (metakarpofalangeal) | berdiri dorsofleksi ≈ 35°; dorsofleksi maks ≈ 75°, fleksi ≈ 100° dari lurus | **Fetlock**: dorsofleksi 75 / fleksi 100 |
| Pastern (PIP) | ≈ 10–20° total | digabung ke **Fetlock** |
| Coffin (DIP) | fleksi ≈ 60°, ekstensi ≈ 25° | **Kuku**: tekuk kuku 60 / 25 |

### Kaki belakang
| Sendi | Sudut berdiri, gerak & batas | Rig |
|---|---|---|
| Sakroiliaka | sangat kecil | tidak ada |
| Coxofemoral (panggul) | berdiri ≈ 115°; fleksi ≈ 35°, ekstensi ≈ 25°, abduksi ≈ 20° (ligamen aksesori) | **Panggul**: ayun maju 35 / mundur 25, abduksi −10..20 |
| Stifle (lutut belakang) | berdiri ≈ 150°; fleksi ≈ 80°; terkunci patela saat berdiri | di rig tersembunyi di badan, digabung ke **Panggul** |
| Hock (tarsokrural) | berdiri ≈ 155°; fleksi ≈ 115°; tidak bisa lurus penuh (aparatus resiprokal dengan stifle) | **Hock**: tekuk 15..130 |
| Fetlock (metatarsofalangeal) | sama dengan depan | **Fetlock**: dorsofleksi 75 / fleksi 100 |
| Pastern / Coffin | sama dengan depan | **Fetlock** / **Kuku** |

---

## 3. Cara kerja di Animate

- Setiap sendi rig punya kontrol putar sendiri (cincin gizmo di sendinya + field di panel). Nilai = putaran
  tambahan di atas gerak dasar (procedural / take / pose key), sama seperti kontrol yang sudah ada.
- Batas anatomi berlaku pada sudut sendi HASIL AKHIR (gerak dasar + putaran kamu). Bila gerak dasarnya sendiri
  sudah melewati batas, sudut itu tetap boleh (tidak meloncat), tapi tidak bisa diputar lebih jauh lagi.
- Rotasi lengan / paha (internal / eksternal) tidak bisa diukur dari titik sendi saja, jadi batasnya berlaku pada
  putaran tambahan.
- Urutan: root → pinggul → tulang belakang → kepala → IK tangan / kaki → putaran sendi (bahu → siku,
  paha → lutut → pergelangan kaki). Jadi memutar paha ikut memindah lutut, pergelangan, dan telapak.
- Pada kuda, kontrol posisi kuku menentukan target IK. Putaran bahu atau panggul, karpus atau hock, lalu
  fetlock dan kuku diterapkan pada rantai hasil IK. Selama ragdoll, posisi sendi kaki mengikuti simulasi.
- Untuk pose simetris, gunakan salin dan tempel cermin. Membuka lengan kiri tetap menjadi gerakan membuka
  lengan saat dipindah ke sisi kanan.

## 4. Memindahkan karakter manusia

1. Hentikan playback, klik karakter atau kuda di viewport atau Outliner, lalu pilih **Move** di panel Animasi Aktor.
2. Dengan **Gerak prosedural** aktif, pilih **Jalan** atau **Lari** untuk manusia. Untuk kuda, pilih
   **Jalan**, **Trot**, **Canter**, atau **Gallop**. Kuda perlu jarak untuk mempercepat dan mengerem.
   Saat menunggang, nama pasangan muncul di panel. Seret badan salah satu atau panah X/Z.
   Lingkaran biru menunjukkan tujuan. Mesin gerak mengikuti permukaan dan memeriksa penghalang yang
   memiliki collider di peta.
3. Saat dilepas, karakter menyelesaikan langkahnya. Studio menyimpan take sejak frame awal seretan dan
   memindahkan playhead ke frame terakhirnya. Take mengganti rentang gerak dasar yang bertumpuk, termasuk
   saat Auto-key mati. Kuda dan penunggang mendapat dua take tertaut dengan rentang frame yang sama.
   Tekan **Ctrl+Z** untuk membatalkan satu seretan. Pilih **Rekam** dari playhead
   untuk meneruskan gerak dari sana.
4. Untuk pose di udara, matikan **Gerak prosedural**. Seret badan sejajar layar atau gunakan panah Y
   untuk mengubah ketinggian. Pilih kuda untuk mengangkat pasangan bersama. Mode bebas memakai key Root dan tidak memeriksa tabrakan. Bila Auto-key
   mati, tekan **I** sebelum berpindah frame. Rekam jalan kaki memakai permukaan pijakan di peta.
5. Tekan **Esc** atau matikan **Move** untuk kembali ke pegangan sendi. Memilih aktor lain juga keluar
   dari Move.

Untuk menguji gerak, jalankan `node_modules/.bin/esbuild scripts/test-studio-move.ts --bundle --platform=node --outfile=logs/test-studio-move.cjs`
lalu `node logs/test-studio-move.cjs` dari akar proyek.
