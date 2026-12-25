# Akting kartun

Mesin untuk film anak: gerak yang dilebihkan, regang dan gepeng, wajah yang sering ganti, dengan atau tanpa dialog. Pemerannya sama
dengan semua film (`StickmanView`, kostum dari `src/studio/cast.ts`), yang berbeda hanya cara menggerakkannya. Contoh
lengkap: `projects/jack_benny/skrip/kunci/`.

| Bagian | Berkas |
| --- | --- |
| `Show`: deret adegan, kamera, tempo, tanda waktu | `src/sim/acting/show.ts` |
| `Human`: pose, wajah, tatapan, bicara, tangan menempel, langkah kaki, topi | `src/sim/acting/human.ts` |
| `Hen`: ayam, cara menulisnya sama. `gape` = paruh kartun yang menganga lebar | `src/sim/acting/hen.ts` |
| `FACES`: semua wajah, namanya `rasa.nomor` | `src/sim/acting/faces.ts` |
| `Channel`: cara satu nilai bergerak | `src/sim/acting/curve.ts` |
| Percikan, benda slapstick, pasar, huruf judul | `burst.ts`, `slapstick.ts`, `fair.ts`, `letters.ts` di `src/assets` |

## Menulis satu shot

Ada dua jam. Akting ditulis dalam **frame akting**, `f(12)` = frame ke-12 adegan itu, jadi panjang satu adegan bisa digeser
dan semua sesudahnya ikut. Gambar dan suara berjalan dalam **frame film** (24 per detik). `new Show(1.4)` berarti satu frame
akting lamanya 1,4 frame film. `show.film(t)` dan `show.script(T)` menerjemahkan bolak-balik.

```ts
show.shot('raih', 94, { cam: [{ f: 0, eye: [2, 1.9, 5], at: [0, 1.6, 0], mm: 35, via: 'out' }, { f: 94, eye: [1.4, 1.8, 4], at: [0.4, 1.6, 0], mm: 40 }] }, (f) => {
  jack.pose(f(-0.5), { x: 0, z: 0, yaw: 90, hip: 0.9 }, 1, 'cut').look(f(-0.5), 'licik.1', 1, {}, 'cut').gaze(f(-0.5), kunci, 0.6, 0.1);
  jack.pose(f(4), { hip: 0.8, bend: -12, R: [0.1, 0.1, -0.5] }, 4).look(f(4), 'ngeden.1');   // ancang-ancang
  jack.pose(f(9), { hip: 0.96, bend: 30, sq: 0.1 }, 3, 'pop').pin('R', f(9), f(60), kunci); // jangkau, tangan menempel
  jack.look(f(14), 'ngeden.3').look(f(20), 'ngeden.2').kick(f(20), 'hr', 8);                // satu rasa, tiga wajah
});
```

| Cara bergerak | Rasa |
| --- | --- |
| `snap` (bawaan) | Cepat, lewat sedikit, tenang |
| `pop`, `flop` | Lewat banyak, bergoyang lama |
| `slam` | Makin kencang lalu berhenti mendadak: benturan |
| `wind` | Mundur dulu baru maju |
| `soft`, `line`, `cut` | Halus, rata, langsung |

`kick` menambah satu hentakan, `layer` menambah rumus, `tremble` membuat gemetar, `hop` melompat, `fidget` gelisah kecil
selagi menunggu, `talk` menggerakkan mulut menurut bentuk hurufnya.

## Tempo dan kamera panjang

| Pilihan adegan | Gunanya |
| --- | --- |
| `join: true` | Menyambung ke adegan sebelumnya tanpa potongan. Kamera berputar atau zoom ke kejadian berikutnya |
| `wait: [[31, 1.2]]` | Menahan pose di frame akting 31 selama 1,2 detik film, supaya kejadiannya sempat dimengerti |
| `tempo: [[35, 41, 4]]` | Gerak lambat 4 kali di antara dua frame itu |
| `pace: 1.8` | Seluruh adegan memakai laju sendiri |
| `cam` | Kunci `{ f, eye, at, mm, via }`. Yang tidak ditulis sama dengan sebelumnya. `add` = frame akting sesudah `f`, untuk kunci di dalam `wait` |

`eye` dan `at` boleh berupa fungsi dari `t`: kameranya mengikuti benda atau kepala. `calm(titik, 4)` membuatnya tenang.
`npm run scene ... --kamera` menulis semuanya sebagai kunci Studio biasa, satu kamera per gambar panjang.

`human.surface = (x, z, on) => tinggi` memberi pijakan. Telapak, ujung sepatu, dan tangan tidak pernah turun di bawahnya, juga
di tengah jatuh, duduk, atau berguling.

## Yang sering salah

- Pose pembuka sesudah potongan ditulis di `f(-0.5)` dengan `'cut'`. Kalau di `f(-1)`, frame terakhir shot sebelumnya ikut melompat.
  Tangan, kepala, langkah, topi, dan lompatan yang masih bergerak berhenti di potongan itu.
- `layer` yang selesai bersama shot berakhir di `f(panjang) - 0.1`.
- Sasaran `gaze` tidak boleh dihitung dari badan tokoh yang sama, misalnya benda yang ia pegang. Pakai titik tetap.
- Noda dan benjol ditaruh di rambut atau dahi supaya mata dan mulut tetap terbaca.
- Tokoh yang tidak main diparkir di x 60. Film set menyembunyikannya.

## Aturan mata

Kelopak atas selalu tergambar. Rasa dibedakan lewat tinggi dan miring kelopak, kelopak bawah, alis, arah lirik, dan mulut.
Mata melotot hanya ada di keluarga `syok`, untuk kejadian yang benar-benar mengagetkan, paling lama sepuluh frame.
`npm test jack-benny` memeriksanya.

## Memeriksa

```bash
npm run akting -- <project> <scene> 100-220:5 400-460:1   # lembar frame film di panggung kosong, 0,15 detik per frame
npm run akting -- <project> <scene> raih:12 sundul:9        # per nama adegan
npm run akting -- <project> <scene> 100-220 --mata=x,y,z,tx,ty,tz,mm/x,y,z,tx,ty,tz,mm   # dari satu atau beberapa kamera sendiri
npm run akting -- <project> <scene> --daftar              # nama dan letak semua adegan
npm run akting -- <project> <scene> --cek                 # muka yang terpotong atau tertutup, per shot
npm run akting -- --wajah                                 # semua wajah
```

Film set-nya memanggil `registerStage` sesudah `registerFilmSet`, dengan id yang sama. Panggung kosong hanya untuk gerak,
wajah, dan framing. Cahaya, latar, dan keramaian tetap dilihat di map sungguhan dengan `npm run film`. Aksi cepat dilihat
semua framenya, sisanya paling jarang tiap 12 frame (0,5 detik).
