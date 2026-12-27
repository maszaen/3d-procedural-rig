---
name: rigmo-film-audio
description: Create and review Rigmo film audio. Use for character voices, ElevenLabs or Kokoro speech, dialogue timing, procedural Foley, sound effects, ambience and stereo mixes. Explains the shared mixer and the sound catalog, and keeps the tested Silver Cut recipe.
---

# Suara film Rigmo

## Pakai yang sudah ada dulu

Studio dan hasil render memakai satu pencampur (`src/sound/film.ts`): yang terdengar saat diputar sama dengan di video.
Rekaman, efek, dan musik ada di [katalog](../../../docs/katalog.md#efek-suara), didaftarkan di `src/sound/library.ts`.

| Butuh | Pakai |
| --- | --- |
| Efek saat kejadian | `b.sfx(detik, 'gunshot', 0.9, 'caleb')`. Sumbernya ikut jarak dan arah kamera |
| Musik, suasana | `b.music(0, 60, 'showdown', 0.5)`, `b.ambience(0, 60, 'wind_grass')`. Musik mengecil sendiri saat dialog |
| Derap kuda | Tidak perlu apa-apa, mengikuti laju kuda |
| Dialog berekaman | `b.say(aktor, detik, id)` dengan manifest suara |
| Narasi | `scheduleNarration` di `src/sound/narration.ts` |
| Kendali penuh | Satu mix jadi untuk seluruh scene: `b.mix(0, panjang, '/audio/film/scene.mp3')`. Selama diputar suara lain diam |

Mix jadi cocok kalau bunyi kontaknya harus pas sampai per sampel. Contohnya film lama Gold Run (`cues.ts` mengukur
jarak sumber dan tapak kuku tiap frame, `sound.py` membuat mix-nya), sekarang hanya di riwayat git: `git show 87f397d:projects/the_last_bloom/skrip/gold_run/cues.ts`.
Film akting memakai `npm run suara` dan `suara.py` di folder scenenya.

Musik di `public/audio/music` karya Kevin MacLeod: kreditnya wajib masuk deskripsi video.

## Dialog Indonesia dengan ElevenLabs

Alatnya di `scripts/suara/`, dipakai film mana pun yang memakai [panggung akting](../../../docs/akting-kartun.md#suara). Contoh
yang hidup: Jack & Benny (`projects/jack_benny/skrip/kunci/`).

1. Akunnya milik pemilik project dan dihubungkan lewat konektor. Jangan pernah meminta API key.
2. Satu suara per tokoh, model `eleven_v4`, `language_code: id`. Pikirkan dulu suasana adegannya, lalu satu
   take. Emosi boleh ditulis di depan kalimat (`[pleading]`, `[mocking]`), tapi jangan kata volume (`[whispering]`, `[shouting]`),
   dan jangan menulis konteks di dalam kurung karena ikut dibacakan. Satu WAV per ucapan, waktu tiap kata dari hasil transkripsinya.
3. `scripts/suara/ucapan.py` memangkas hening, menjajarkan semua baris ke satu `media/<film>-dialog.mp3`, dan menulis `ucapan.json`:
   letak, panjang, waktu tiap kata, dan bentuk mulut tiap frame. Naskah akting memakainya: `say(t, id)`, `on(t, id, kata)`, `queue(...)`. Gerak
   jatuh di kata yang tepat karena waktunya dibaca dari rekaman, bukan ditebak.
4. `npm run suara -- <project>/<film> <keluar.mp3>` membaca jadwal dari naskahnya lalu membuat mix-nya: ucapan di depan, musik
   mundur saat ada yang bicara, efek dari `public/audio`. Musik tiap adegan ditulis di `suara.py` di folder film. Di akhir ia
   mencetak kalimat yang jaraknya ke bunyi lain kurang dari 6 dB.
5. Efek dan musik baru disimpan di `public/audio` dan didaftarkan di `src/sound/library.ts` dengan raknya, supaya film
   berikutnya memakainya lagi.

Mulai dari apa yang perlu didengar penonton. Di Silver Cut, Cole menyebut jadwal kereta, klik jam menandai pergantian menit, lalu peluit terdengar sebelum lokomotif terlihat. Ketiganya menyampaikan informasi tanpa potongan kamera tambahan.

## Siapkan dialog per karakter

1. Baca naskah, daftar dialog dan timeline aktif. Buat tabel berisi ID ucapan, tokoh, teks, suara, kecepatan, frame awal dan durasi. Simpan satu WAV per ucapan agar revisi satu baris tidak mengubah penampilan tokoh lain.
2. Untuk suara sementara berbahasa Inggris AS, gunakan Kokoro lewat `kokoro-onnx` dengan `lang="en-us"`. Pertahankan identitas suara tokoh antaradegan. Ubah jeda, tanda baca, dan kecepatan per ucapan sesuai emosi. Tulis angka sebagaimana harus diucapkan, misalnya “ten forty”. Simpan teks subtitle secara terpisah.
3. Dengarkan setiap take. Ukur durasi dari jumlah sampel dibagi laju sampel. Sesuaikan tempo bicara dan jeda sebelum mengubah waktu aksi. Jangan potong ujung kata. Cocokkan mulut, tatapan dan respons lawan bicara dengan take yang dipilih.
4. Untuk proyek baru, gunakan waktu mulai `frame / fps` dan indeks sampel `round(frame * sample_rate / fps)`. Hitung setiap posisi dari awal timeline supaya pembulatan tidak menumpuk. Simpan ID take yang stabil saat urutan dialog berubah.

### Referensi suara Before the Rope

| Tokoh | Suara Kokoro | WAV Silver Cut | Kecepatan sesuai urutan WAV di kolom kiri |
| --- | --- | --- | --- |
| Cole | `am_michael` | 6, 0 | 0.94, 0.97 |
| Billy | `am_fenrir` | 1, 2, 3, 4 | 0.95, 0.95, 0.90, 0.89 |
| Jack | `am_onyx` | 5 | 0.91 |

Urutan pemutaran adalah **6, 0, 1, 2, 3, 4, 5**. Kalimat Cole tentang jadwal ditambahkan terakhir dan masuk pada detik 9,55. Kodenya masih ada di commit lama: `git show 2dc1ded:src/studio/beforeTheRope/s01/marks.ts` dan `git show 2dc1ded:scripts/silver-cut-sound.py`. Jangan mengurutkan ulang file berdasarkan nomor saat menyusun timeline.

## Bangun suara dari kejadian fisik

Pisahkan dialog, suasana, bunyi kontak, dan nada latar saat menyusun mix. Gunakan sampel proyek di `public/audio/sfx/` untuk suara khas seperti ringkikan, langkah kuda, kerikil dan angin. Untuk bunyi yang harus mengikuti kontak dengan presisi, gunakan NumPy dan SciPy. Berikut contoh dari skrip Silver Cut yang bisa disesuaikan dengan bahan, ukuran dan jarak sumber.

| Kejadian | Cara membuat dan menempatkannya |
| --- | --- |
| Klik jam | Tumpuk dua bunyi logam pendek pada 1.630 Hz dan 2.670 Hz. Bunyi kedua lebih pelan dan terlambat 31 ms. Pada detik 14,5, klik bertepatan dengan perubahan angka. |
| Gigitan apel | Gabungkan gesekan 158 ms dari noise tersaring mulai 1.020 Hz dan benturan lembut 196 Hz. Dua kontak pertama berjarak 100 ms, lalu kunyahan berikutnya berjarak tidak seragam. |
| Pintu geser | Mulai dari gesekan sepanjang gerak. Tambahkan bunyi logam pada detik ke-0,73 dan hentakan kayu pada detik ke-0,78 saat pintu mencapai batas. |
| Peluit di kejauhan | Lapisi sinus 230, 277, 348, 462, 554, 694 dan 927 Hz. Naikkan nada sedikit saat tekanan meningkat. Tambahkan pantulan lebih pelan setelah 410 dan 890 ms dari posisi stereo berbeda. |
| Kereta melambat | Pasangkan dua benturan roda berjarak 129 ms. Renggangkan jarak antarpasangan saat kereta mengerem. Geser posisi stereo mengikuti lintasan dan redam suara luar ketika kamera masuk gerbong. |

Gunakan seed tetap saat membuat noise agar revisi bisa dibandingkan. Silver Cut memakai `1887`. Jaga urutan pemanggilan generator saat mereproduksi mix lama. Untuk adegan baru, seed terpisah per bunyi memudahkan revisi lokal.

## Tempatkan suara dalam ruang

- Atur level berdasarkan kuat rata-rata tiap take. Dengarkan konsonan awal dan akhir. Silver Cut memakai fade 18 ms untuk suara dan posisi stereo dekat tengah.
- Untuk pantulan dialog Silver Cut, kirim tujuh salinan singkat ke kiri dan kanan secara bergantian. Mulai dari 31 ms, tambah 28 ms tiap pantulan, turunkan pengali dari 0,10 sampai 0,034. Kurangi jika kata terdengar dobel. Sesuaikan dengan ruang adegan berikutnya.
- Beri angin kiri dan kanan titik awal serta kecepatan sedikit berbeda. Turunkan suasana ketika dialog penting masuk. Sisakan ruang hening setelah kejadian besar.
- Untuk meniru keluaran Silver Cut, gabungkan dalam stereo float 32 kHz, gunakan `0.96 * tanh(1.88 * mix)` lalu fade satu detik terakhir dan enkode MP3 160 kbps. Dengarkan kemungkinan distorsi setelah enkode.

## Reproduksi Silver Cut (film lama, contoh lengkap dengan suara tokoh)

Keluarkan skripnya dulu: `git show 2dc1ded:scripts/silver-cut-sound.py > /tmp/silver-cut-sound.py`. Jalankan dari akar repo dengan FFmpeg di PATH. Acuan yang diuji memakai Python 3.12, NumPy 2.3.5, SciPy 1.17.0, kokoro-onnx 0.6.1, ONNX Runtime 1.32.0 dan FFmpeg 7.1.5. Gunakan direktori baru agar take lama dan MP3 produksi tetap utuh.

```bash
repo="$PWD"
work="$(mktemp -d)"
mkdir -p "$work/takes" "$work/public/audio"
ln -s "$repo/public/audio/sfx" "$work/public/audio/sfx"
python3 -m venv "$work/venv"
"$work/venv/bin/python" -m pip install numpy==2.3.5 scipy==1.17.0 kokoro-onnx==0.6.1 onnxruntime==1.32.0
```

Untuk menghasilkan suara baru, ambil [model](https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/kokoro-v1.0.onnx) dan [bank suara](https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/voices-v1.0.bin) dari rilis Kokoro ONNX. Simpan sebagai `$work/takes/kokoro.onnx` dan `$work/takes/voices.bin`. Simpan model di luar Git.

```bash
(cd "$work" && "$work/venv/bin/python" /tmp/silver-cut-sound.py "$work/takes" --scratch)
mix="$work/public/audio/rope/silver-cut.mp3"
ffprobe -v error -show_entries stream=channels,sample_rate,bit_rate,duration "$mix"
```

`--scratch` hanya membuat WAV yang belum ada. Jika mengubah teks, suara atau kecepatan, pindahkan WAV lama ke folder arsip sebelum mengulang. Jika ketujuh WAV sudah tersedia, salin ke `$work/takes` dan hilangkan `--scratch`. Jalur ini hanya perlu NumPy, SciPy dan FFmpeg. Skrip menulis ulang MP3 relatif terhadap direktori kerja.

Untuk adegan baru, buat skrip dan nama keluaran sendiri. Ambil durasi, fps, tokoh dan waktu kejadian dari proyek itu. Angka 150 detik dan nomor WAV di atas khusus Silver Cut.

## Verifikasi sebelum menyerahkan

- Bandingkan take mentah dan mix dalam gambar pada kecepatan normal. Periksa tempo, arah, perpindahan ruang, suara yang menutupi dialog dan sinkronisasi dengan kontak. Uji juga dalam mono.
- Hitung durasi audio setelah didekode. Untuk Silver Cut, 4.800.000 sampel per kanal pada 32 kHz menghasilkan 150 detik. Durasi kontainer MP3 bisa sedikit lebih panjang karena padding.
- Pasang mix dengan `b.mix`, putar di Studio, lalu `npm run film -- <project> <scene> --video` untuk memeriksa sinkron dengan gambar dan subtitle.
- `npm test sound` mengecek katalog dan pencampurnya.
- Laporkan mana yang berasal dari model suara, sintesis kode dan sampel. Catat versi, pengaturan, take yang diganti dan batas pemeriksaan. Jika mengubah gerak, kamera atau waktu adegan, ikuti [pemeriksaan visual wajib](../rigmo-motion-review/SKILL.md) untuk seluruh shot terdampak.
