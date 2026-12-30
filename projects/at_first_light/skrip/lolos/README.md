# Lolos · scene 3

Koin kapten masih di udara waktu istri Jack meneriakkan satu nama. Semua yang terjadi sesudahnya dibangun supaya terasa sungguhan: sakit,
ada harganya, dan tidak pernah lebih pelan atau lebih indah dari dua scene sebelumnya.
Rencananya di [RENCANA-03-LOLOS.md](../RENCANA-03-LOLOS.md), mesinnya milik aplikasi: [akting](../../../../docs/akting-kartun.md).

| Bagian | Berkas | Yang harus terbaca |
| --- | --- | --- |
| 1 · Koin | `a_koin.ts` | Koin yang sama, langit yang sudah pagi. "Begitu jatuh, kau turun." Di balik punggungnya jari Jack bekerja lagi |
| 2 · Teriakan | `b_teriak.ts` | Istrinya di ujung barat, ditahan dua penjaga. *Ting.* "Bunga..." dan mulutnya dibekap |
| 3 · Berantakan | `c_kacau.ts` | Gigitan, letusan, kuda yang lepas, punggung kapten tertabrak, koinnya jatuh ke sungai. Tangan Jack keluar dari ikatannya. "TURUN!" |
| 4 · Mati | `d_mati.ts` | Satu gambar jauh yang tidak bergerak. Kapten menepuk debu topinya: "Potong talinya." |
| 5 · Pisau | `e_pisau.ts` | Prajurit muda melihat kepalan di dalam jerat itu, melihat botolnya, lalu mulai memotong. Tiga urat |
| 6 · Jatuh | `f_jatuh.ts` | Lima belas meter dalam satu gambar. Di dalam air semua bunyi hilang |
| 7 · Asap | `g_asap.ts` | Muncul, salvo, asap mereka sendiri menutup sungainya, dan ujung tali yang membocorkan dia |
| 8 · Bibir | `h_arus.ts`, `i_kapten.ts` | Gemuruh, melawan arus, tali yang tersangkut menahannya di bibir. Kapten turun memungut talinya. "Anak saya... nungguin." |
| 9 · Hilang | `j_hilang.ts` | Lingkaran kosong, topi prajurit muda di dadanya, istrinya di pagar, dan satu tangan di balik air terjun |

| Lainnya | Berkas |
| --- | --- |
| Tempat, pemain, sungai, dan arusnya | `panggung.ts` |
| Badan Jack sejak papannya hilang: satu simulasi dari tergantung sampai lewat bibir, dan talinya | `badan.ts`, `badan2.ts`, `badan3.ts` |
| Batu di arus, buih, kabut, dan pijakan di bibir air terjun | `bibir.ts` |
| Papan yang jatuh, riak dan gelembung, barisan dan kudanya | `papan.ts`, `air.ts`, `latar.ts` |
| Ucapan dan bentuk mulutnya | `ucapan.json` → `media/lolos-dialog.mp3` (ElevenLabs, Eleven v4) |
| Musik, efek, suasana | `suara.py` → `media/lolos.mp3`, bunyi airnya `scripts/suara/air.py` |
| Semua gerakan pemainnya, ditulis sendiri oleh `npm run scene` | `GERAKAN.md` |

Badan Jack tidak dianimasikan pose demi pose di bagian 4 sampai 8. Yang ditulis tujuan ototnya (`Attitude`); berat, air, arus, dan talinya
mengerjakan sisanya di `FreeBody`, jadi di antara dua gambar dia tidak pernah berpindah tempat.

```bash
npm run scene -- at_first_light/lolos --kamera                                         # tulis ulang scene beserta kameranya
npm run suara -- at_first_light/lolos projects/at_first_light/media/lolos.mp3          # campur ulang suaranya
npm test at-first-light -- --adegan=lolos                                              # aturan gerak, badan, tatapan, tali, dan air
```
