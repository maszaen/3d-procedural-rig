# Semalam · scene 2

Dipotong langsung dari koin di jari kapten ke koin yang sama, sehari sebelumnya, di jari Jack. Kenapa ia mencuri, bagaimana ia
ketahuan, dan bagaimana ia tertangkap. Naskahnya di [NASKAH.md](../NASKAH.md), mesinnya milik aplikasi:
[akting](../../../../docs/akting-kartun.md).

| Shot | Berkas | Yang harus terbaca |
| --- | --- | --- |
| koin | `a_koin.ts` | Sore di gudang obat benteng. Jack meletakkan koinnya dan mendorongnya dengan satu jari: "Satu botol, Kapten. Anak saya sakit." Kapten menyelesaikan tulisannya dulu: "Obat ini punya tentara. Nggak dijual.", lalu menjentik koinnya balik. Jack digiring keluar, matanya di botol yang masih berayun |
| bunga | `b_bunga.ts` | Botol yang sama, kosong. Istrinya mengetuk tetes terakhir ke sendok. Bunga batuk. Jack pulang dan membuka telapaknya: cuma koin itu. "Mereka nggak mau jual?" Ia menggeleng. "Ayah... Dingin." Ia menarik selimutnya: "Tunggu Ayah, ya." Pintunya terbuka, satu kelopak gugur di samping botol-botol kosong |
| gudang | `c_gudang.ts` | Tengah malam. Sersan mendengkur dengan bot di atas meja. Papan berderit, lentera penjaga menengok ke dalam, Jack bersembunyi tepat di bawah bot itu. Ia mengambil satu botol dan meninggalkan koinnya. Kaki sersan meluncur, koinnya jatuh, paku yang kosong kelihatan: "Maling!" Lonceng |
| lari | `d_lari.ts` | Jack lari di jembatan, satu tangan memegang botol. Lentera di belakang, lalu lentera di depan. Ia mengerem |
| kepung | `e_kepung.ts` | "Berhenti!" Senapan di depan, lentera di belakang. Kapten datang pelan: "Koinmu... ketinggalan." Jack menutup botolnya dengan dua tangan. Gambar terakhirnya sama dengan gambar terakhir scene 1 |

| Lainnya | Berkas |
| --- | --- |
| Tempat, benda padat, pemain, dan lampu | `panggung.ts` |
| Koin: dicubit, di telapak, jatuh | `koin.ts` |
| Gudang: botol yang berayun, pintu, kursi, lonceng, pena | `gudang.ts` |
| Kamar: selimut, tirai, api, bunga yang gugur | `kamar.ts` |
| Pengejar, penjaga jembatan, kuda kapten, cahaya lentera | `latar.ts` |
| Ucapan dan bentuk mulutnya | `ucapan.json` → `media/semalam-dialog.mp3`. Jack: Filip, istrinya: Diva, Bunga: Shamalia, kapten: Slamet, sersan: Kurnia, penjaga: Dipta (ElevenLabs, Eleven v4) |
| Musik, suasana, napas, lonceng | `suara.py` → `media/semalam.mp3` |

Gudangnya berdiri di dalam benteng, titik nol panggung di (198.5, −105) map. Kamar Bunga di dalam rumah Jack, satu kilometer di
selatan. Satu ruang yang sama, jadi waktu dan jaraknya tetap benar.

```bash
npm run akting -- the_last_bloom tlb_02_semalam gudang:6                                   # lembar gerak satu shot
npm run scene -- the_last_bloom/semalam --kamera                                           # tulis ulang scene beserta kameranya
npm run suara -- the_last_bloom/semalam projects/the_last_bloom/media/semalam.mp3          # campur ulang suaranya
npm test last-bloom                                                                        # aturan gerak, badan, tatapan, pegangan
```

Untuk scene 3: koinnya kembali ke jari kapten di jembatan pagi hari, botolnya masih di dada Jack.
