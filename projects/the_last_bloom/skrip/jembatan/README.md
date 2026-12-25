# Jembatan · scene 1

Jack di ujung papan dengan tali di lehernya. Yang tidak kelihatan oleh tentara: jarinya sedang membuka ikatan di balik punggung.
Naskahnya di [NASKAH.md](../NASKAH.md), mesinnya milik aplikasi: [akting](../../../../docs/akting-kartun.md).

| Shot | Berkas | Yang harus terbaca |
| --- | --- | --- |
| jack | `a_jack.ts` | Muka Jack, talinya, botolnya. Kamera mengitarinya sampai ke jari di balik punggung, lalu naik ke pasukan yang menunggu |
| hormat | `b_hormat.ts` | Sersan memberi hormat, kakinya pindah ke peti, papannya terangkat. Ujung Jack turun, talinya menegang. Kapten mengangkat telapak, tambur berhenti, sersan menginjak papannya lagi |
| koin | `c_koin.ts` | Kapten mengeluarkan satu koin, menjentiknya, menunjukkannya: "Satu koin buat satu botol?" |
| diam | `d_diam.ts` | Jack melihat koinnya, lalu botolnya, lalu kapten |
| jari | `e_jari.ts` | Jarinya bekerja lagi. Prajurit paling muda melongok ke bawah dan hampir melihatnya, angin mengangkat topinya dan ia sibuk menahannya. Kamera naik ke koin, siap dipotong ke scene 2 |

| Lainnya | Berkas |
| --- | --- |
| Ukuran papan, benda padat, pemain, tali, dan gerak satu tarikan jari | `panggung.ts` |
| Papan, peti, balok gantungan | `set.ts` |
| Koin di tangan kapten | `koin.ts` |
| Barisan prajurit, penabuh tambur, kuda, burung, bunyi langkah kapten | `latar.ts` |
| Ucapan dan bentuk mulutnya | `ucapan.json` → `media/jembatan-dialog.mp3`. Kapten: Slamet (ElevenLabs, Eleven v4) |
| Musik, suasana, napas | `suara.py` → `media/jembatan.mp3` |

```bash
npm run akting -- the_last_bloom tlb_01_jembatan hormat:6                                    # lembar gerak satu shot
npm run scene -- the_last_bloom/jembatan --kamera                                            # tulis ulang scene beserta kameranya
npm run suara -- the_last_bloom/jembatan projects/the_last_bloom/media/jembatan.mp3          # campur ulang suaranya
npm test last-bloom                                                                          # aturan gerak, badan, tatapan, pegangan
```

Scene 9 kembali ke tempat ini: ikatannya masih kencang dan koinnya masih di udara. Jadi di sini talinya hanya boleh longgar sedikit
(`bonds.loose` paling tinggi 0.42, `bonds.slip` tetap 0).

## Pemeriksaan

Versi 1.9.0, 1193 frame, 24 fps, 49,7 detik. Render kerja 1280x720. Semua frame dilihat berurutan per shot di lembar bernomor, sesudah
perubahan terakhirnya.

| Shot | Frame | Yang ditemukan, lalu diperbaiki | Sisa |
| --- | --- | --- | --- |
| jack | 0 sampai 353 | Siku lengan bajunya bolong. Janggut sersan terbaca sebagai mulut tertawa. Botol dan kepala terpotong | tidak ada |
| hormat | 354 sampai 596 | Hormatnya tidak kelihatan dari belakang. Jack terlalu kecil waktu papannya terangkat, sekarang kamera mendekat ke mukanya | tidak ada |
| koin | 597 sampai 802 | Muka sersan terpotong di belakang kapten. Penabuh tambur tepat di belakang koinnya. Bintik hitam di koin (frame 765) | tidak ada |
| diam | 803 sampai 894 | Kepala dan botolnya terpotong | tidak ada |
| jari | 895 sampai 1192 | Tangan prajurit muda tertutup tiang waktu menahan topinya, dan topinya hampir tidak bergerak. Bintik hitam di koin (frame 1183 dan 1191) | tidak ada |
