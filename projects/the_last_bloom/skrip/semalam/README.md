# Semalam · scene 2

Dipotong langsung dari koin di jari kapten ke koin yang sama, sehari sebelumnya, di jari Jack. Kenapa ia mencuri, bagaimana ia
ketahuan, dan bagaimana ia tertangkap. Hampir delapan menit. Naskahnya di [NASKAH.md](../NASKAH.md), mesinnya milik aplikasi:
[akting](../../../../docs/akting-kartun.md).

Tiap tempat punya temponya sendiri. Kameranya hampir selalu diam atau merayap pelan, dan ganti gambar hanya kalau ada yang perlu
dilihat dari dekat.

| Kejadian | Berkas | Tempo | Yang harus terbaca |
| --- | --- | --- | --- |
| ketuk | `a_ketuk.ts` | Tenang | Jack masih di luar dengan koinnya. Dari pojok ruangan: kapten menulis sendirian, pintunya diketuk, penanya berhenti. "Apa sih... siang-siang gini, ganggu aja." "Yaaa! Buka aja pintunya!" |
| koin | `a_gudang.ts` | Pelan, sunyi, cuma suara pena | "Satu botol, Kapten." Kapten tidak menengok. Koinnya didorong balik dengan ujung pena. Jack keluar, berhenti lama di ambang pintu, balik, dan berlutut. Kapten menggebrak meja: "besok SERATUS orang berlutut di sini!" Lalu mengejek: "Peluk anakmu malam ini... mumpung masih bisa." |
| senja | `b_senja.ts` | Satu gambar panjang | Jack sendirian, kecil, menyeberangi jembatan |
| rumah | `c_rumah.ts` | Hangat, sedih | Ia mengusap muka di depan pintu dan berlatih senyum. "Dari satu bunga... bisa tumbuh satu kebun." Janji kelingking. "Dia nggak akan sampai pagi, Jack." "Kalau aku diam di sini... aku yang bunuh dia." Satu kelopak gugur |
| ngendap | `d_ngendap.ts` | Menunggu, lalu bergerak | Dari balik batu ia menghitung langkah penjaga lentera: selalu sepuluh. Penjaga menara membelakangi jalan. Jack berhenti di luar, di samping gerbang, dan melempar batu jauh ke kanan: "Hm? Apa tuh?" "Ah... paling kucing." Di balik punggungnya ia masuk dan berjalan utuh sampai ke gudang, tanpa satu pun potongan yang memindahkannya. "Siapa itu?" "Kuda. Giliranmu." |
| curi | `e_curi.ts` | Tidak bernapas | Papan berderit dan dengkurnya berhenti. Botol itu dikalungkan, koinnya ditinggalkan di meja. Pintunya tidak mau rapat, angin membangunkan sersan: kakinya turun satu per satu, satu koin di meja, satu paku kosong. "Maling!" |
| lari | `f_lari.ts` | Kencang | Lari 9 meter per detik, lonceng di belakang, lentera di depan. Ia mengerem |
| kepung | `g_kepung.ts` | Semuanya berhenti | "Koinmu... ketinggalan." "Itu bayarannya." Botolnya dibiarkan di leher Jack: "Biar semua orang lihat." Lalu sambil pergi: "Besok pagi." Gambar terakhirnya sama dengan gambar terakhir scene 1 |

| Lainnya | Berkas |
| --- | --- |
| Tempat, benda padat, pemain, dan lampu | `panggung.ts` |
| Koin: dicubit, di telapak, jatuh | `koin.ts` |
| Gudang: botol yang berayun, pintu, kursi, lonceng, pena | `gudang.ts` |
| Kamar: selimut, tirai, api, bunga yang gugur | `kamar.ts` |
| Ucapan dan bentuk mulutnya | `ucapan.json` → `media/semalam-dialog.mp3`. Jack: Filip, istrinya: Diva, Bunga: Shamalia, kapten: Silas, sersan: Angry AL, penjaga lentera: John, prajurit muda: Dipta, prajurit tua: Yohan (ElevenLabs, Eleven v4) |
| Musik, suasana, napas, lonceng | `suara.py` → `media/semalam.mp3` |
| Semua gerakan pemainnya, ditulis sendiri oleh `npm run scene` | `GERAKAN.md` |

Gudangnya berdiri di dalam benteng, titik nol panggung di (198.5, −105) map. Kamar Bunga di dalam rumah Jack, satu kilometer di
selatan. Satu ruang yang sama, jadi waktu dan jaraknya tetap benar.

```bash
npm run akting -- the_last_bloom tlb_02_semalam curi:6                                     # lembar gerak satu kejadian
npm run scene -- the_last_bloom/semalam --kamera                                           # tulis ulang scene beserta kameranya
npm run suara -- the_last_bloom/semalam projects/the_last_bloom/media/semalam.mp3          # campur ulang suaranya
npm test last-bloom                                                                        # aturan gerak, badan, tatapan, pegangan
```

Untuk scene 3: koinnya kembali ke jari kapten di jembatan pagi hari, botolnya masih di dada Jack.
