# Lolos · scene 3

Istri Jack meneriakkan satu nama, dan eksekusinya berantakan. Talinya putus karena kecelakaan, Jack melepas jeratnya di dalam air, dan arusnya membawa dia lewat bibir air terjun. Semuanya sungguhan: bayangannya baru mulai di scene 4.
Alasannya di [RENCANA-03-LOLOS.md](../RENCANA-03-LOLOS.md), ceritanya di [NASKAH.md](../NASKAH.md), mesinnya milik aplikasi: [akting](../../../../docs/akting-kartun.md).

| Bagian | Berkas | Yang harus terbaca |
| --- | --- | --- |
| 1 · Koin | `a_koin.ts` | Koin yang sama, langit yang sudah pagi. "Begitu jatuh, kau turun." Di balik punggungnya jari Jack bekerja lagi |
| 2 · Teriakan | `b_teriak.ts` | Istrinya di ujung barat, ditahan dua penjaga. *Ting.* "Bunga..." dan mulutnya dibekap |
| 3 · Berantakan | `c_kacau.ts` | Gigitan, letusan, kuda yang lepas, punggung kapten tertabrak, koinnya jatuh ke sungai. Tangan Jack keluar dari ikatannya. "TURUN!" |
| 4 · Mati | `d_mati.ts` | Satu gambar jauh yang tidak bergerak. Kapten menepuk debu topinya: "Potong talinya." |
| 5 · Pisau | `e_pisau.ts` | Prajurit muda memotong tanpa melihat ke badan itu. Di helai terakhir kameranya menyusuri talinya sampai ke mata Jack yang terbuka. Dia meronta, talinya putus sendiri |
| 6 · Jatuh | `f_jatuh.ts` | Lima belas meter dalam satu gambar. Di dalam air semua bunyi hilang, dan arusnya menggulingkan dia |
| 7 · Asap | `g_asap.ts` | Muncul, salvo, menukik, talinya terjepit di sela pohon, jeratnya dilepas, tepi yang tidak tercapai, dan lingkaran kosong yang naik sendiri |
| 8 · Air terjun | `h_arus.ts` | Gemuruh, berenang menjauh, batu terakhir, lewat bibirnya |

| Lainnya | Berkas |
| --- | --- |
| Tempat, pemain, sungai, dan arusnya | `panggung.ts` |
| Badan Jack sejak papannya hilang: satu simulasi dari tergantung sampai lewat bibir | `badan.ts` |
| Talinya, jeratnya, tangannya, dan semua air di sekitarnya | `badan2.ts` |
| Arus dan sentakannya, pohon yang tenggelam, batu dan ganggang di dasar | `arus.ts` |
| Batu di arus, buih, kabut, dan pijakan di bibir air terjun | `bibir.ts` |
| Papan yang jatuh, riak dan gelembung, barisan dan kudanya | `papan.ts`, `air.ts`, `latar.ts` |
| Ucapan dan bentuk mulutnya | `ucapan.json` → `media/lolos-dialog.mp3` (ElevenLabs, Eleven v4) |
| Musik, efek, suasana | `suara.py` → `media/lolos.mp3`, bunyi airnya `scripts/suara/air.py` |
| Semua gerakan pemainnya, ditulis sendiri oleh `npm run scene` | `GERAKAN.md` |

Badan Jack tidak dianimasikan pose demi pose di bagian 4 sampai 8. Yang ditulis tujuan ototnya (`Attitude`) dan jalurnya; berat, air, arus, dan talinya mengerjakan sisanya di `FreeBody`. Jamnya sendiri (`clock` di `badan.ts`): selagi gambarnya di
jembatan ia hampir berhenti, jadi yang di atas dan yang di bawah berjalan bersamaan, dan di antara dua gambar dia tidak pernah berpindah tempat.

Beberapa kalimat di `ucapan.json` sudah tidak diucapkan di sini. Rekamannya disimpan untuk scene 5: `k_dapat`, `k_koin`, `j_anak`, dan `i_bangun`.

```bash
npm run scene -- at_first_light/lolos --kamera                                         # tulis ulang scene beserta kameranya
npm run suara -- at_first_light/lolos projects/at_first_light/media/lolos.mp3          # campur ulang suaranya
npm test at-first-light -- --film=lolos                                                # aturan gerak, badan, tatapan, tali, dan air
```

## Pemeriksaan

31 Desember 2026, versi 1.16.0:

- Semua 5230 frame dirender (640 x 360) dan dilihat sesudah revisi terakhirnya: tiap 6 sampai 8 frame di bagian yang dibuat ulang (frame 2125 sampai akhir), tiap 12 frame sebelumnya.
- `npm test at-first-light` lolos: pijakan, badan dan benda padat, tatapan, pegangan tangan, siku, loncatan satu frame, ucapan, jatuh bebas, jerat yang tidak pernah lepas sebelum waktunya, dan
  tali yang menahan dia tepat sepanjang talinya. `npm test water`: arus, pohon di dasar, dan badan yang berenang.
- Suaranya -17,0 LUFS, puncak -1,4 dB.

Yang harus tetap terbaca kalau adegannya diubah:

- **Kenapa talinya dipotong.** Kapten mengira Jack sudah mati, dan menyuruh prajurit muda itu cepat.
- **Kenapa putusnya bukan salah prajurit itu.** Sampai helai terakhir dia tidak tahu. Pisaunya sudah tidak menyentuh talinya waktu putus.
- **Kenapa Jack masih hidup.** Kepalan kanannya di antara jerat dan lehernya, dan selalu kelihatan dari dekat.
- **Kenapa jeratnya dilepas.** Ujung talinya terjepit, dan arusnya menahan dia di lehernya sendiri.
- **Kenapa kapten menembaki jerat kosong.** Dari jembatan yang kelihatan cuma talinya yang menegang. Lingkarannya di bawah permukaan.
- **Kenapa dia tidak sampai ke tepi.** Tangannya sampai di batu itu. Arusnya lebih kuat.
