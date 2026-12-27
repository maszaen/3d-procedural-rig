# Jembatan · scene 1

Jack di ujung papan dengan tali di lehernya. Yang tidak kelihatan oleh tentara: jarinya sedang membuka ikatan di balik punggung.
Naskahnya di [NASKAH.md](../NASKAH.md), mesinnya milik aplikasi: [akting](../../../../docs/akting-kartun.md).

| Shot | Berkas | Yang harus terbaca |
| --- | --- | --- |
| dorong | `a_dorong.ts` | Kamera dari atas, menyorot ke bawah, turun sekali jalan sampai ke papan. Sersan berdiri di ujung papan yang di dalam dari frame pertama sampai terakhir: ia pemberatnya. Prajurit muda disuruh mendorong, ragu, dan mendorong sekali. Jack melihat ke bawah, lalu mundur sendiri, tumit demi tumit, sampai di belakangnya tidak ada apa-apa lagi. "Berdiri di situ. Diam!" |
| jack | `a_jack.ts` | Muka Jack, talinya, botolnya. Kamera mengitarinya sampai ke jari di balik punggung, lalu naik ke pasukan yang menunggu |
| hormat | `b_hormat.ts` | Sersan memberi hormat, kakinya pindah ke peti, papannya terangkat. Ujung Jack turun, talinya menegang. Kapten mengangkat telapak, tambur berhenti, sersan menginjak papannya lagi |
| koin | `c_koin.ts` | Kapten mengeluarkan satu koin, menjentiknya, menunjukkannya: "Satu koin... buat satu botol?" |
| diam | `d_diam.ts` | Jack melihat koinnya, lalu botolnya, lalu kapten |
| jari | `e_jari.ts` | Jarinya bekerja lagi. Prajurit paling muda melongok ke bawah dan hampir melihatnya, angin mengangkat topinya dan ia sibuk menahannya. Kamera naik ke koin, siap dipotong ke scene 2 |

| Lainnya | Berkas |
| --- | --- |
| Ukuran papan, benda padat, pemain, tali, dan gerak satu tarikan jari | `panggung.ts` |
| Papan, peti, balok gantungan | `set.ts` |
| Koin di tangan kapten | `koin.ts` |
| Barisan prajurit, penabuh tambur, kuda, burung, bunyi langkah kapten | `latar.ts` |
| Ucapan dan bentuk mulutnya | `ucapan.json` → `media/jembatan-dialog.mp3`. Kapten: Silas, sersan: Angry AL (ElevenLabs, Eleven v4) |
| Musik, suasana, napas | `suara.py` → `media/jembatan.mp3` |
| Semua gerakan pemainnya, ditulis sendiri oleh `npm run scene` | `GERAKAN.md` |

```bash
npm run akting -- at_first_light afl_01_jembatan hormat:6                                    # lembar gerak satu shot
npm run scene -- at_first_light/jembatan --kamera                                            # tulis ulang scene beserta kameranya
npm run suara -- at_first_light/jembatan projects/at_first_light/media/jembatan.mp3          # campur ulang suaranya
npm test at-first-light                                                                          # aturan gerak, badan, tatapan, pegangan
```

Scene 9 kembali ke tempat ini: ikatannya masih kencang dan koinnya masih di udara. Jadi di sini talinya hanya boleh longgar sedikit
(`bonds.loose` paling tinggi 0.42, `bonds.slip` tetap 0).

## Pemeriksaan

2315 frame, 24 fps, 96,5 detik. Tiap shot dilihat dari awal sampai akhir sesudah perubahan terakhirnya, paling jarang tiap 18 frame, dan
bagian yang berubah juga di map aslinya.

| Shot | Frame | Yang ditemukan, lalu diperbaiki |
| --- | --- | --- |
| dorong | 0 sampai 1121 | Papannya pernah ditinggal tanpa pemberat. Prajurit di sebelah Jack terpotong tepi gambar |
| jack | 1122 sampai 1475 | Kapten dan prajurit muda bergeser setengah meter waktu ganti gambar |
| hormat | 1476 sampai 1718 | Prajurit muda bergeser 22 cm waktu ganti gambar. Sekarang ia melangkah sendiri, makin dekat ke pagar |
| koin | 1719 sampai 1924 | Sama, 35 cm |
| diam | 1925 sampai 2016 | Sama, 45 cm |
| jari | 2017 sampai 2314 | Sama, 29 cm |
