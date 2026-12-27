# Semalam · scene 2

Dipotong langsung dari koin di jari kapten ke koin yang sama, sehari sebelumnya, di jari Jack. Kenapa ia mencuri, bagaimana ia
ketahuan, dan bagaimana ia tertangkap. Hampir sembilan menit. Naskahnya di [NASKAH.md](../NASKAH.md), mesinnya milik aplikasi:
[akting](../../../../docs/akting-kartun.md).

Tiap tempat punya temponya sendiri. Kameranya hampir selalu diam atau merayap pelan, dan ganti gambar hanya kalau ada yang perlu
dilihat dari dekat.

| Kejadian | Berkas | Tempo | Yang harus terbaca |
| --- | --- | --- | --- |
| ketuk | `a_ketuk.ts` | Tenang | Jack masih di luar dengan koinnya. Dari pojok ruangan: kapten menulis sendirian, pintunya diketuk, penanya berhenti. "Apa sih... siang-siang gini, ganggu aja." "Yaaa! Buka aja pintunya!" |
| koin | `a_gudang.ts` | Pelan, sunyi, cuma suara pena | "Satu botol, Kapten." Kapten tidak menengok. Koinnya didorong balik dengan ujung pena: "Tidak dijual. Pergi sana! Ganggu aja." Jack keluar, berhenti lama di ambang pintu, balik, berlutut, dan memohon sambil menangis. Kapten menggebrak meja: "besok SERATUS orang berlutut di sini!" Lalu mengejek: "Peluk anakmu malam ini... mumpung masih bisa." |
| senja | `b_senja.ts` | Satu gambar panjang | Jack sendirian, kecil, menyeberangi jembatan |
| rumah | `c_rumah.ts` | Hangat, sedih | Ia mengusap muka di depan pintu dan berlatih senyum. "Dari satu bunga... bisa tumbuh satu kebun." Janji kelingking. "Dia nggak akan sampai pagi, Jack." "Kalau aku diam di sini... aku yang bunuh dia." Satu kelopak gugur |
| ngendap | `d_ngendap.ts` | Menunggu, lalu bergerak pelan | Jack menunggu lentera penjaga hilang di balik sudut pagar, mengintip dari balik tiang, dan hanya prajurit muda yang menghadap ke gerbang. Batunya dilempar ke dalam: "Suara apa tuh?" "Coba kau cek sana." Selagi yang muda memeriksa tong, Jack masuk di belakang dua lainnya. "Nggak ada siapa-siapa. Cuma batu." Prajurit tua menyimpan batu itu. Tidak seorang pun pernah menghadap ke Jack selagi ia kelihatan |
| curi | `e_curi.ts` | Tidak bernapas | Papan berderit dan dengkurnya berhenti. Satu botol, dari pakunya sampai ke dadanya, tidak dipotong. Koinnya ditinggalkan di meja. Di luar: "Batu... nggak bisa terbang sendiri." "Periksa gudang." Jack keluar, prajurit muda itu sudah di halaman: "Maling! Ada maling!" Dua-duanya lari, Jack mendorongnya sampai terlempar. "Kejar dia! Cepat!" Sersan bangun, melihat paku yang kosong, lalu koin di mejanya. Koinnya disambar dan dibawa lari |
| lari | `f_lari.ts` | Kencang | Lari 9 meter per detik, melambat hanya di tikungan. Yang main dadu masuk ke gang yang sama dan tinggal beberapa meter di belakangnya. Langitnya mulai pucat, lentera di depan. Ia mengerem |
| kepung | `g_kepung.ts` | Semuanya berhenti, malam hampir pagi | Sersan menyerahkan koin dari meja itu ke kapten yang lewat. Koin itu di jari kapten: "Hei, bodoh. Koinmu tadi... ketinggalan di mejaku." "Aku sudah bilang tadi... obat ini TIDAK DIJUAL!" "Ikat bajingan ini!" "Siapkan eksekusi!" Gambar terakhirnya sama dengan gambar terakhir scene 1 |

| Lainnya | Berkas |
| --- | --- |
| Tempat, benda padat, pemain, dan lampu | `panggung.ts` |
| Koin: dicubit, di telapak, digenggam, jatuh. Satu koin untuk seluruh scene, pindah tangan dengan `things.handover` | `koin.ts` |
| Jalan lari dari pintu gudang sampai jembatan, dan lajunya | `jalan.ts` |
| Gudang: botol yang berayun, pintu, kursi, lonceng, pena | `gudang.ts` |
| Kamar: selimut, tirai, api, bunga yang gugur | `kamar.ts` |
| Ucapan dan bentuk mulutnya | `ucapan.json` → `media/semalam-dialog.mp3`. Jack: Filip, istrinya: Diva, Bunga: Shamalia, kapten: Silas, sersan: Angry AL, penjaga lentera: John, prajurit muda: Dipta, prajurit tua: Yohan (ElevenLabs, Eleven v4) |
| Musik, suasana, napas, lonceng | `suara.py` → `media/semalam.mp3` |
| Semua gerakan pemainnya, ditulis sendiri oleh `npm run scene` | `GERAKAN.md` |

Gudangnya berdiri di dalam benteng, titik nol panggung di (198.5, −105) map. Kamar Bunga di dalam rumah Jack, satu kilometer di
selatan. Satu ruang yang sama, jadi waktu dan jaraknya tetap benar.

```bash
npm run akting -- at_first_light afl_02_semalam curi:6                                     # lembar gerak satu kejadian
npm run scene -- at_first_light/semalam --kamera                                           # tulis ulang scene beserta kameranya
npm run suara -- at_first_light/semalam projects/at_first_light/media/semalam.mp3          # campur ulang suaranya
npm test at-first-light                                                                        # aturan gerak, badan, tatapan, pegangan
```

Untuk scene 3: koinnya kembali ke jari kapten di jembatan pagi hari, botolnya masih di dada Jack. Tangannya diikat di sini, di belakang
punggungnya, dengan tali yang sama yang di scene 1 dibukanya.
