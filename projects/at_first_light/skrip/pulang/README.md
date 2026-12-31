# Pulang · scene 4

Dia terbangun di balik air terjun, menembus gua yang gelap, meminjam lampu seorang pemburu, sampai di rumah, dan menepati janjinya. Lalu lututnya habis. Semua yang terjadi di sini cuma ada di kepala Jack, dan tidak ada satu gambar pun yang
memberitahunya. Ceritanya di [NASKAH.md](../NASKAH.md), mesinnya milik aplikasi: [akting](../../../../docs/akting-kartun.md).

| Bagian | Berkas | Yang harus terbaca |
| --- | --- | --- |
| 1 · Bangun | `a_bangun.ts` | Batuk, meraba dadanya sebelum yang lain: botolnya masih ada, dan masih penuh. Di depannya air, di belakangnya gelap |
| 2 · Gelap | `b_gelap.ts` | Lari sampai titik terakhir cahayanya. Dinding yang diraba, bahu dan kening yang kena batu, lutut yang habis, tangan yang memegang botol itu yang terangkat lebih dulu |
| 3 · Kemah | `c_kemah.ts` | Orang tua yang tidak kaget. Dia melihat bekas talinya, botolnya, lalu matanya, dan tidak bertanya. "Bawa. Di depan masih gelap." |
| 4 · Perjalanan | `d_jalan.ts` | Baru sekarang kelihatan sebesar apa gua itu. Satu titik cahaya yang bergerak: balairung, lubang ke langit, hutan |
| 5 · Rumah | `e_rumah.ts` | "Ayah di sini." Tiga teguk, "udah pagi?", "Ayah basah.", tangan istrinya di bekas tali, matahari di celah pintu, dan lutut yang lepas |

| Lainnya | Berkas |
| --- | --- |
| Jalurnya di peta yang asli, pemain, botol, dan lampu | `panggung.ts`, sikap tergeletak yang dipakai tiga kali di `tergeletak.ts` |
| Air terjun dari belakang, basahnya, jejaknya, dan batu yang menggantung | `tempat.ts` |
| Kemah pemburu, api, dan lampunya | `kemah.ts` |
| Ucapan dan bentuk mulutnya | `ucapan.json` → `media/pulang-dialog.mp3` (ElevenLabs, Eleven v4) |
| Musik, efek, suasana | `suara.py` → `media/pulang.mp3`, bunyi dan gema guanya `scripts/suara/gua.py` |
| Semua gerakan pemainnya, ditulis sendiri oleh `npm run scene` | `GERAKAN.md` |

**Sikap yang sama di tiga tempat.** `LIE`, `lieCam`, dan `lieLamp` di `tergeletak.ts`: badan di birai air terjun, badan di lantai rumah, dan badan di gua scene 5 memakai `sprawled` yang sama persis dan kamera yang sama persis. Kalau salah satunya
diubah, ketiganya ikut.

**Musiknya dihitung mundur.** Lagu perjalanannya mendarat waktu lututnya kena lantai di samping Bunga. Lagu Bunga, yang semalam berhenti sebelum selesai, sampai ke nada terakhirnya persis waktu lututnya lepas.

```bash
npm run scene -- at_first_light/pulang --kamera                                         # tulis ulang scene beserta kameranya
npm run suara -- at_first_light/pulang projects/at_first_light/media/pulang.mp3         # campur ulang suaranya
npm test at-first-light -- --film=pulang                                                # aturan gerak, badan, tatapan, dan pijakan
```

## Pemeriksaan

31 Desember 2026, versi 1.17.0:

- Semua 4316 frame dirender (640 x 360) dan dilihat sesudah revisi terakhirnya: tiap 3 sampai 9 frame, dan tiap 3 frame waktu dia pingsan.
- `npm test at-first-light` lolos: pijakan di tanah map, badan dan benda padat, batas sendi, tatapan, pegangan tangan, siku, loncatan satu frame, dan ucapan. `npm test care` menguji gerakan barunya satu-satu.
- Gerakan di tiga scene sebelumnya dibandingkan sendi demi sendi dengan versi 1.16.0: tidak ada yang bergeser.
- Suaranya -17,1 LUFS, puncak -1,4 dB, dan tidak ada ucapan yang tertutup bunyi lain.

Yang harus tetap terbaca kalau adegannya diubah:

- **Tidak ada yang membocorkan.** Tidak ada mata terpejam sebelum perjalanannya, tidak ada gambar yang memudar, tidak ada gerak lambat. Dia bangun seperti orang yang selamat.
- **Kenapa pemburu itu membantu.** Dia melihat bekas tali di leher Jack dan botol di dadanya, dan tidak bertanya.
- **Lampunya.** Jack yang menaruhnya di lantai waktu berlutut. Di situ juga mukanya nanti rebah.
- **Kenapa dia pingsan.** Semalaman, sungai, dan lorong itu. Dia berdiri terlalu cepat, terhuyung, dan masih senyum.
- **Botolnya.** Habis diminum. Di scene 5 isinya masih penuh.
