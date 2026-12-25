# Karst Timur · Wild West

Dari pasar Willow Bend, ikuti jalan ke timur melintasi jembatan kayu. Di seberang sungai, cari jejak hijau muda yang berbelok ke timur laut dan turun 58 meter. Mulut gua menghadap utara. Belok ke selatan untuk masuk.

![Jalur menuju mulut gua selebar 64 meter](entrance.jpg)

Di **Playtest**, buka **Locomotion, Physics Stunts & Teleport** → **Teleport Player to Spot**. Pilih **Karst Timur · Simpang Tiga** untuk langsung melihat percabangan. Ada 19 titik teleport di kawasan gua.

## Sebelum simpang

Dari **Mulut Gua**, lewati **Lorong Senja** dan **Aula Pilar**. Ikuti teras kering di tepi **Sungai Bawah Tanah**. Sesudah **Tebing Air Terjun**, lorong melebar menjadi **Simpang Tiga**. Di awal percabangan, lantai gua sudah sekitar 278 meter di bawah mulutnya.

![Sungai bawah tanah dan teras kering](river.jpg)

![Air terjun di patahan batu](fall.jpg)

## Simpang Tiga

Arah di bawah mengikuti pandangan dari pintu masuk ke selatan. Panjang tiap cabang dihitung dari garis tengah lorong di peta, mulai dari pemisah batu.

![Tiga lorong dari arah pintu masuk](simpang.jpg)

| Arah | Panjang | Titik teleport setelah simpang |
| --- | ---: | --- |
| Kanan | 770 m | Danau Pucat → Ruang Terdalam |
| Tengah | 740 m | Lorong Tengah → Danau Cermin |
| Kiri | 1.530 m | Lorong Berliku → Lengkung Timur → Pos Penjaga → Celah Sunyi |

**Kanan** mengikuti aliran lama. Lewati Danau Pucat dan celah kapur untuk mencapai Ruang Terdalam. Ujung buntu berada 510 meter di bawah mulut gua.

![Pilar batu di Danau Pucat](pool.jpg)

**Tengah** berakhir di Danau Cermin. Lebar air mencapai sekitar 100 meter di antara pilar kalsit. Titik teleport berada di tepian utara.

![Danau Cermin dari tepian kering](danau.jpg)

**Kiri** berkelok ke timur, melewati ruang tinggi dan celah sempit. Di Pos Penjaga, terpal menaungi ranjang, meja catatan, dan rak perbekalan. Lewati sisi kurungan untuk menuju Celah Sunyi.

![Pos penjaga dari jalan masuk](post.jpg)

![Buku catatan dan tempat tidur di bawah terpal](ledger.jpg)

![Kurungan kosong dengan gembok di pintu](cage.jpg)

## Tembus ke atas

Gua ini punya dua jalan ke permukaan, jadi orang bisa masuk dari sungai di dekat kota dan keluar di balik gunung.

| Bagian | Panjang | Tinggi | Titik teleport |
| --- | ---: | --- | --- |
| Birai di balik Air Terjun Redrock | 6 m | 6,6 m di bawah bibir sungai | Behind Redrock Falls |
| Lorong turun, lewat bawah sungai dan dasar lembah, sampai dinding barat gua di z 339 | 699 m | -7 sampai -270 m | East Karst · Falls Passage |
| Lorong naik dari dinding barat Pillar Hall di z 482, lewat bawah Granite Pass | 690 m | -315 sampai -39 m | East Karst · Long Climb |
| Sky Hole, lubang 40 m di hutan, dengan birai melingkar sampai ke bibir | 90 m | -39 sampai 0 m | Sky Hole · Bottom, Sky Hole · Rim |

![Tirai air dari birai di baliknya](falls-ledge.jpg)

![Dasar Sky Hole, dengan birai yang melingkar naik](sky-hole.jpg)

Dari jembatan, birainya tertutup bibir sungai. 250 meter di selatan Sky Hole ada rumah sendirian di hutan (**Forest Homestead**, x 150, z 1046).

Letaknya ditulis di `src/sim/karstLinks.ts`, gambarnya di `src/sim/karstLinksView.ts`. Bentuk umumnya, `CaveTube` dan `Sinkhole`, bisa dipakai peta lain. `npm test cave-links` menjaga tebal batu di atas lorong, sambungannya, dan
jalan kaki dari birai sampai ke rumah.
