# Before the Rope · Silver Cut

Versi setelah `0b9e663` memakai satu adegan di peta Wild West, 150 detik pada 24 fps. Rencana lama dan gambar di folder ini mendokumentasikan versi sebelumnya. Untuk pengambilan terbaru, buka kembali **File → Built-in Projects → Before the Rope** di editor yang sudah diperbarui. Salinan proyek yang pernah disimpan tidak otomatis berubah.

## Kontinuitas

Frame dihitung dari nol. Kedua ujung rentang termasuk dalam shot.

| Shot | Frame | Yang harus terlihat |
| --- | --- | --- |
| 01 | 0000–0301 | Dari rel dan pekerja dek ke Billy yang menjaga tiga kuda. Cole memberi tahu jam kedatangan kereta upah. |
| 02 | 0302–0401 | Satu kali cek waktu. Jendela angka berpindah dari 10.39 ke 10.40 tepat di frame 348. |
| 03 | 0402–1055 | Cole menjauh, Billy meminta bagiannya. Tarik perhatian ke kuda yang meminta apel, lalu ke reaksi Billy saat mendengar peluit. |
| 04 | 1056–1463 | Kereta tiba. Pastikan penonton mengenali Murphy, kotak makan merah dan posisi peti di tepi dek. |
| 05 | 1464–1901 | Tangan Thomas menghitung kantong upah. Nama di papan, sentuhan di kerah, ketukan, Jack berbalik. |
| 06 | 1902–2265 | Pertahankan pandangan dari sisi Murphy saat letusan terdengar. Billy dan kuda tetap satu bidang. |
| 07 | 2266–2437 | Murphy kehilangan tumpuan. Kotak makan jatuh dan sudut bawah peti menjepit kain. |
| 08 | 2438–2751 | Billy memilih kembali. Ikuti putaran, turun dari pelana dan perjalanan ke dek dalam satu pengambilan. |
| 09 | 2752–3239 | Billy mengangkat peti. Murphy melihat ukiran pada tutup jam dan mengembalikannya. Jam tetap tertutup. |
| 10 | 3240–3599 | Jack menyambar pergelangan Billy. Pekerja mendekat dan Murphy tak bisa memberi kesaksian. Judul mulai di frame 3480. |

Dialog tambahan Cole, “Payroll’s due at ten forty,” memberi alasan untuk membuka jam. Suara Inggris sintetis dan efek di `public/audio/rope/silver-cut.mp3` dipakai untuk memeriksa tempo. Petunjuk penggantian suara ada di awal `scripts/silver-cut-sound.py`.

## Pemeriksaan ulang

1. Jalankan `npm run dev`. Dari konsol browser di halaman Vite, jalankan `(await import('/scripts/test-silver-cut.ts')).result`. Tes membaca ulang proyek, memeriksa kamera di tiap frame, posisi gerbong, dialog, jam dan berkas audio.
2. Ekspor proyek dan video dari versi yang sama. Jalankan `python3 scripts/review-silver-cut.py film.rigmo film.mp4 review-baru`. Perlu FFmpeg, ffprobe dan Pillow.
3. Baca lembar per shot dari kiri ke kanan lalu turun satu baris. Angka di kiri menandai frame pertama tiap baris. Perbesar kontak dan transisi yang meragukan. Setelah mengubah gerak atau kamera, ulangi seluruh shot terkait beserta sambungannya.

Pemeriksaan ini memakai render kerja CPU dari geometri, pose dan kamera Rigmo pada 640 × 268. Lembar urutan diperkecil untuk menilai kontinuitas. Pencahayaan, transparansi, bayangan, tekstur dan kedalaman fokus perlu diperiksa lagi pada ekspor final dari editor.

## Catatan peninjauan

Semua frame 0000–3599 ditinjau per shot pada 35 lembar berurutan. Jalur kamera diperbaiki di percakapan Billy, gerbong, tepi dek dan penangkapan. Lintasan kuda kini memutari kanopi pinus dekat dek. Cek perpindahan jam di detik 116–118 saat menilai versi ini. Badan kedua tokoh masih menutupi sebagian gerak jam masuk ke kerah. Ukiran di tutup dan pengembalian jam terlihat di bagian berikutnya.
