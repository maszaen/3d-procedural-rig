---
name: elevenlabs-narration
description: Cara menulis & memasang narasi VO film/dokumenter Rigmo Max yang disetujui user — memetakan tema dari visual, gaya bahasa (profesional tapi mudah dipahami), anggaran huruf per detik, aturan jeda (rapat & rata, kalimat pertama di detik 0), format naskah ElevenLabs v3 dengan tag ekspresi, lalu impor MP3 ElevenLabs (potong per kalimat, atempo, trim, jadwal, caption per kata). Baca SEBELUM menulis/merevisi narasi atau VO film apa pun.
---

# Narasi VO + ElevenLabs (disetujui user, gm02 Drilling & Blasting, Des 2026)

User menilai hasil gm02 versi ElevenLabs "hampir perfect": *"dari yang tadinya video basi, jadi hidup"*.
Mulai sekarang VO dibuat user sendiri di **ElevenLabs (model Eleven v3)**; tugasku = naskah + pemasangan.
Gemini TTS hanya cadangan (suara **Orus** + prompt gaya awal; Charon ditolak — "terlalu aneh").

## 1. Tentukan tema & isi DARI VISUAL (bukan dari pengetahuan umum)

1. Buat **tabel kejadian di layar dalam detik FILM** (sesudah semua potongan/skip): tiap shot, tiap aksi penting,
   tiap overlay/angka yang muncul, ledakan/benturan, kapan cut. Sumber: konstanta waktu di kode (mis. `GM02_T`,
   `GM02_CHG`), `GM02_SKIPS`, overlay `drawInfographics`/callout, file cine (cut user).
2. Satu kalimat = satu kejadian di layar. Kalimat harus **jatuh tepat saat visualnya terlihat**.
3. Angka yang tampil di overlay **disebut persis saat overlay muncul** (mis. "dua koma empat milimeter per detik"
   bersamaan panel getaran; "enam belas ton" bersamaan label muatan).
4. JANGAN bahas yang tidak relevan/aneh: proses antre truk, detail teknis yang tak terlihat, celetukan
   ("Nah", "pelan-pelan", "coba lihat"), pertanyaan retoris berlebihan. Shot terakhir = makna/fungsi, bukan proses.
5. Hook di kalimat pertama: masalah yang terlihat (mis. "Batuan … sangat padat. Bahkan excavator … hanya mampu
   menggores permukaannya.").

## 2. Gaya bahasa

- **Profesional tapi mudah dipahami**: Bahasa Indonesia baku yang mengalir, kalimat aktif, 1 ide per kalimat,
  istilah teknis seperlunya + langsung dijelaskan konteksnya (primer berisi detonator, crusher primer = tahap pertama
  pengolahan bijih).
- Istilah tambang dibaca Inggris: excavator, crusher, haul truck, stemming, hopper, ROM pad.
- **Angka ditulis sebagai kata** ("enam koma delapan meter") — TTS membacanya benar; caption mengikuti teks ini.
- Penutup hangat & bermakna ("Dari sini, bijih dihancurkan lebih halus agar emasnya dapat diekstraksi.").
- Contoh naskah yang disetujui: `scripts/tts/gm_02_v3_naskah.md` / `scripts/tts/gm_02_v3_elevenlabs.txt`.

## 3. Anggaran durasi (huruf per detik, termasuk spasi & tanda baca)

| Suara | huruf/detik |
|---|---|
| ElevenLabs v3 (gaya dokumenter) | **≈ 12** mentah (bisa dipercepat atempo ≤ 1,06 → ≈ 12,7) |
| Gemini Orus | ≈ 16 |
| Gemini Charon | ≈ 13,5 |

Rumus: `huruf maks kalimat ≈ (jendela visual − 0,3 s) × huruf/detik`. Angka yang dieja ("dua koma empat")
dibaca lebih lambat → beri ruang ekstra. Total naskah gm02 (104,6 s film) ≈ 1.590 huruf.

## 4. Aturan jeda (permintaan user: "jangan ada jeda", "nearly consistent")

- **Kalimat pertama mulai di detik 0** → pangkas hening awal klip (`trim_lead.py`).
- Jeda antar kalimat **target 0,3 s, minimum 0,2 s, maksimum ±0,8 s**. Tidak boleh ada bagian kosong panjang.
- Kalimat boleh **maju ≤ 1,3 s** dari jadwal visualnya demi jeda rata (J-cut: narasi mulai sedikit sebelum cut = bagus).
- Kalimat yang terikat kejadian diberi `"lock": true` (tidak boleh maju): kalimat ledakan (setelah dentum),
  kalimat aksi ("Truk lalu mundur" saat truk benar-benar mundur), dsb.
- Kalau ada jeda > 0,8 s: perpanjang kalimat SEBELUMNYA dengan info relevan yang terlihat di layar, atau geser `film0`.
- Kalau narasi kepanjangan: ringkas kalimat yang paling over (lihat tabel), jangan menumpuk geser.

Semua ini sudah otomatis di `NARRATION` (`src/studio/gm_02/drillingBlastingDoc.ts`): konstanta `VO_TARGET_GAP`,
`VO_MIN_GAP`, `VO_MAX_PULL`, field `film0` & `lock` dari `*.vo.json`.

## 5. Format naskah untuk ElevenLabs (user generate manual)

```
[calm, confident] Batuan di tambang ini sangat padat. Bahkan excavator berkapasitas besar hanya mampu menggores permukaannya.

[matter-of-fact] Karena itu, batuan harus dipecah dulu melalui pengeboran dan peledakan.

[steady] Mesin bor kemudian membuat lubang hingga kedalaman [emphasis] enam koma delapan meter.
```

- Tag ekspresi **bahasa Inggris dalam `[ ]`**, di awal kalimat (boleh juga di tengah: `[relieved]`, `[emphasis]`).
- **Satu baris kosong** antar kalimat. Urutan = urutan `v3_01 … v3_NN`.
- Tag halus agar tetap dokumenter: calm, confident, informative, steady, precise, matter-of-fact, serious,
  slightly tense (sebelum ledakan), intense/building (ledakan), reassuring, relieved, satisfied, descriptive,
  careful, warm/concluding (penutup). Hindari tag teatrikal (shouting, laughing, whisper).
- Ingatkan user: tag hanya bekerja di **Eleven v3**.
- Simpan juga sebagai `scripts/tts/<film>_elevenlabs.txt`.

## 6. Memasang MP3 ElevenLabs ke film

User menaruh satu file panjang (mis. `H:/Magang/3DSim/ElevenLabs_v01.mp3`; ada juga `.aaf` timeline — tidak perlu).

1. Siapkan `scripts/tts/<ep>_el.vo.json` = salinan naskah (`id`, `text` TANPA tag, `film0`, `lock`).
2. Titik potong per kalimat (deteksi hening + dynamic programming ke jumlah huruf):
   `python scripts/tts/split_bounds.py --audio ../ElevenLabs_v01.mp3 --script scripts/tts/<ep>_el.vo.json --out scripts/tts/<ep>_el.bounds.json`
   Cek tabel: huruf/detik tiap kalimat harus mirip (±20%); kalau satu menyimpang jauh → salah potong.
3. Simulasikan jadwal dengan beberapa `tempo` (1,00 / 1,04 / 1,06); pilih tempo terkecil yang membuat
   narasi selesai ≤ (durasi film − 0,6 s) dan keterlambatan dari `film0` ≤ ±0,4 s. gm02 memakai **1,06**.
4. Potong + manifest: `python scripts/tts/import_split_vo.py --audio ../ElevenLabs_v01.mp3 --bounds … --script … --episode <ep>_el --voice ElevenLabs --tempo 1.06`
5. Pangkas hening awal: `python scripts/tts/trim_lead.py scripts/tts/<ep>_el.manifest.json`
6. Arahkan import di dokumen film ke `<ep>_el.manifest.json` + `<ep>_el.vo.json`; `b.say('narrator', simT, id, { caption: false })`
   (narator bukan aktor; `caption:false` = tidak masuk subtitle bawaan/SRT — caption per kata digambar overlay).
7. Cek jadwal di headless (lihat skill `rigmo-safe-render`): cetak awal kata pertama & jeda tiap kalimat; perbaiki `film0`/`lock`.
8. Render preview & kirim ke user.

Gemini (cadangan): `python scripts/tts/generate_vo.py --script … [--only id1,id2]` (manifest otomatis; `--only`
tidak menghapus WAV lama → hapus file yatim manual). Prompt gaya yang disukai (suara Orus):
*"Spoken Indonesian (Bahasa Indonesia baku tapi santai). Warm, friendly, clear documentary narrator explaining mining
engineering to a general audience. Natural conversational pacing, not rushed, gentle emphasis on key numbers."*
Jangan jalankan generator tanpa izin user; jangan pernah mencetak kredensial (GOOGLE_PROJECT_ID / API key).

## 7. Caption per kata (sudah dibangun; pakai ulang)

- 3–5 kata per tampilan, dipecah per frasa (tanda baca); frasa < 3 kata digabung ke tetangganya lalu dibagi rata.
- Kata aktif = kapsul kuning `#FFD60A` teks hitam; kata lain putih + bayangan; posisi 0,80 × tinggi layar.
- Timing kata dari amplop `levels` VO (jeda nyata ↔ tanda baca, kata dibagi menurut panjang).
- Subtitle lama & header kiri atas dimatikan (`SHOW_SUBTITLES=false`, `SHOW_PHASE_HEADER=false`).
- Panel overlay besar harus di atas 0,76 × tinggi agar tidak tertabrak caption.
