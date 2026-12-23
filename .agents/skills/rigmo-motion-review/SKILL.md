---
name: rigmo-motion-review
description: Mandatory for creating, revising, or reviewing Rigmo film scenes. Plan motivated action and cinematography, inspect every frame one complete shot at a time, repeat after revisions, and deliver review evidence.
---

# Standar wajib produksi dan pemeriksaan film Rigmo

Terapkan pada setiap adegan baru dan setiap revisi, termasuk perubahan kecil. Mulai dari skill [`rigmo-studio`](../../../.claude/skills/rigmo-studio/SKILL.md) supaya memakai aset dan alat yang sudah ada. Contoh tingkat pemeriksaan: [catatan Silver Cut](../../../arsip/bahan/before-the-rope/scene01/Review-Silver-Cut.md) dari film lama.

## Sebelum mengubah adegan

- Baca naskah dan [katalog](../../../docs/katalog.md): peta, karakter, gerakan, properti, look, dan suara yang tersedia. Ukur ruang gerak di lokasi sebenarnya.
- Untuk setiap aksi, tentukan pemicu yang bisa dipahami penonton, tujuan tokoh, urutan gerak, dan akibatnya. Pastikan tokoh hanya bereaksi pada hal yang bisa ia ketahui, lihat, atau dengar.
- Petakan arah pandang, tumpuan, titik kontak dan lintasan sebelum mengubah animasi.
- Tentukan informasi yang harus terbaca di setiap shot. Beri waktu untuk membaca petunjuk dan melihat reaksi. Pertahankan satu pengambilan selama aksinya jelas. Setiap potongan atau perpindahan kamera harus punya alasan cerita.

## Pemeriksaan visual wajib per shot

- Bagi timeline berdasarkan potongan kamera nyata. Untuk setiap shot, render semua frame dari frame pertama sampai satu frame sebelum potongan berikutnya pada fps proyek. Sertakan transisi masuk dan keluar.
- Lihat **setiap frame secara berurutan**. Selesaikan satu shot sebelum meninjau shot berikutnya. Lembar urutan harus memuat seluruh frame tepat sekali, berurutan dengan nomor yang bisa ditelusuri: `npm run film -- <project> <scene> --lembar=<shot>`. Cuplikan pilihan, interval sampling, playback cepat dan tes otomatis saja tidak cukup.
- Periksa perpindahan berat, telapak kaki, kontak tangan dan properti, ekspresi, gerak kuda, kesinambungan arah, benda yang menutupi subjek, perubahan fokus dan lintasan kamera.
- Periksa pada kecepatan normal juga (`--video`) untuk menilai tempo, dialog, suara, dan kesinambungan antarpotongan. Pastikan penonton bisa mengikuti aksi tanpa membaca naskah.
- Jika kontak meragukan atau subjek tertutup, perbesar frame terkait dan frame di sekitarnya. Ukur posisi dan lintasan di ruang 3D. Perbaiki penyebabnya pada gerak, penempatan, atau kamera.
- Setiap perubahan gerak, kamera, waktu, atau elemen visual yang memengaruhi shot membatalkan hasil pemeriksaan sebelumnya. Render dan lihat lagi **seluruh frame shot terdampak** beserta sambungannya sebelum melanjutkan. Jika perubahan dipakai bersama, periksa ulang semua shot pemakainya.

## Bukti wajib sebelum menyatakan selesai

1. Catat versi proyek dan jenis render. Untuk setiap shot, catat rentang frame inklusif, aksi yang harus terbaca, temuan, perbaikan, status pemeriksaan ulang, dan masalah tersisa.
2. Cocokkan fps, durasi, batas shot, serta jumlah frame video dengan proyek. Pastikan seluruh rentang tercakup tanpa celah atau duplikasi. Periksa juga audio dan subtitle bila ada. Untuk perubahan kode, jalankan build dan tes adegan yang relevan.
3. Sertakan proyek yang dapat dibuka, video bergerak dengan kecepatan asli, dan lembar pemeriksaan bernomor per shot dari versi yang sama. Buat ketiganya dengan `npm run film` dari akar repo. ID dan batas shot tercetak bila perintahnya dijalankan tanpa pilihan.
4. **Jangan tandai selesai** jika ada frame yang belum dilihat, bukti belum lengkap, atau aksi penting masih tidak terbaca. Lanjutkan perbaikan dan pemeriksaan. Jika terhalang, laporkan bagian yang belum terverifikasi, rentang frame, dan kendalanya. Bedakan pemeriksaan gerak pada render kerja dari verifikasi pencahayaan, material, dan fokus pada render final.
