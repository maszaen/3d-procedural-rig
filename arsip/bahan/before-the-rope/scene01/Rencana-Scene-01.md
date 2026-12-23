# Before the Rope · Adegan 01 · Silver Cut — Rencana Produksi

Naskah: Draf 04.4, halaman 3–4. Kamis, 15 September 1887, pukul 10.40. Durasi 2:30, rasio 2,39:1, 24 fps.
Status: rencana saja. Belum ada yang dibangun. Patch contoh sudah dihapus dari `versi-max`.

---

## 0. Review patch contoh (sudah dihapus)

Frame yang diambil dari patch ada di `review-patch-a.jpg` (00:02–01:25) dan `review-patch-b.jpg` (01:27–02:27).

| Masalah | Bukti di frame | Akibat |
| --- | --- | --- |
| **41 shot dalam 150 detik** (rata-rata 3,6 detik). Hampir setiap kalimat naskah dibuat insert sendiri. | Semua | Penonton tidak pernah sempat "tinggal" di satu ruang, padahal naskah justru menulis take panjang: *"Kita masih di sana"*, *"Kita tetap di sisi kuda"*, *"tanpa putus"*, *"Masih dari situ"*. |
| Ekspresi tidak sesuai situasi. Wajah ganti setiap 2–4 detik, tubuh tetap `idle`. | f_43 Billy nyengir lebar di "Fair enough". f_70 dan f_76 Jack dan Thomas tertawa. f_59 Murphy senyum lebar. | Terasa kartun, bukan live-action yang tegang. |
| Lengan kaku dan menembus benda. | f_30.5 dan f_39 lengan lurus seperti tongkat. f_33 tangan menekan muka kuda. f_122 tangan menembus peti. f_131 lengan Murphy memanjang. f_142 lengan menutupi wajah Billy. | "Gerakan aneh". Lengan digerakkan dengan rotasi tempelan, bukan aksi utuh. |
| Pose Murphy terjepit patah. | f_95.5, f_109.5 | Tidak terbaca sebagai orang yang terpeleset. |
| Properti bermasalah. | f_85 ada dua jam bertumpuk. f_14 jam melayang di depan jari. f_64 kantong uang seperti telur, labelnya bertumpuk. f_109.5 kotak merah terlalu besar. f_127 ada garis tali aneh dari wajah Murphy. | Detail kunci (jam, kotak merah, kantong) yang dipakai lagi di adegan lain justru paling rusak. |
| Close-up yang memotong subjek atau tidak terbaca. | f_118 wajah Murphy terpotong separuh. f_39 dan f_142 kepala raksasa di foreground. | Melanggar aturan framing kamu. |
| Gerbong barang berharga tidak terbaca. | f_56 yang terlihat malah gerbong makan GRAND DINER. | Penonton tidak tahu di gerbong mana uangnya. |
| Kode dipadatkan (code-golf). Lima file berisi angka detik keras seperti `p(13.28,13.7,15.4,15.7)`. Ada kait per frame di `rigmoStage.ts`, `view.ts`, `trainModel.ts`. | — | Tidak bisa diedit di editor. Mengubah satu ketukan berarti memburu angka di lima file. |
| MP3 suara tidak ikut di patch. Dialognya dari Kokoro sementara. | — | Adegan bisu. |

Kesimpulan: logika naskahnya sudah bagus. Yang gagal adalah eksekusi. Jumlah potongan terlalu banyak, gerak tubuh tidak dianimasikan, properti rusak, dan kontinuitas untuk adegan lain tidak dijaga.

---

## 1. Apa yang harus didapat penonton

1. Billy menjaga kuda untuk perampokan karena utang bank ("Bank wants it by month's end").
2. Cole yang memimpin. Billy hanya pemegang kuda, jauh dari gerbong.
3. Thomas dan Jack bersahabat (kerah, kancing). Ini yang membuat pengkhianatan di akhir film menyakitkan.
4. Jam saku dengan ukiran **И N** dilihat oleh Murphy.
5. Saat letusan, Billy **sedang di depan mata Murphy** dengan jam di tangan. Inilah alibinya nanti.
6. Billy punya jalan kabur, tapi memilih kembali menolong Murphy.
7. Jack (tidak terlihat wajahnya) menuduh Billy.

Peta nada: tegang dan sunyi. Satu-satunya momen ringan adalah apel ("You're getting half"). Letusan menjadi kejutan, dan penutupnya sedih (mata Murphy terpejam, bunyi borgol).

---

## 2. Kontinuitas yang ditanam untuk adegan lain

| Ditanam di Adegan 01 | Dipakai lagi di |
| --- | --- |
| Kotak makan merah jatuh ke batu: pengait bengkok, sudut penyok. Di balik tutupnya ada slip upah **MURPHY — WEST CREW**. Tutupnya berdebu. | Adegan 5 (Nora menguji pengait), adegan malam di Silver Cut (Murphy menggambar И N di debu tutup), sidang. |
| Kaki Murphy terperosok di tepi dek, pergelangan kaki cedera. Ia pingsan di akhir adegan. | Adegan 5: "pergelangan kaki dibalut", "Aku sadar waktu mereka membawanya pergi". |
| Bingkai dari sisi kotak merah (shot 6 dan 11). | Adegan malam: *"Kamera kembali ke sisi kotak merah seperti pagi perampokan."* Posisi kamera harus dicatat persis. |
| Billy tersentak dengan jam masih di tangan (shot 11). | Kesaksian Murphy: "I saw him flinch at the shot. Still had the watch in his hand." |
| Enam kantong dengan nama regu di atas jahitan. | Final: kantong menggelinding ke sepatu Murphy. |
| Kancing kerah Thomas disimpan di sakunya. | Kilas balik final: "Kancing jatuh." |
| Kuda belang lepas ke ujung selatan dek. | Kilas balik: Cole kabur dengan dua tas dan kuda belang. |
| Tangan Billy terulur dari bawah ke seragam yang terpotong di dada (shot 16). | Final: *"Kali ini kita tetap di atas dan melihat siapa yang menggenggam pergelangan itu."* Shot 16 harus bisa dibalik dari atas dengan posisi tubuh yang sama. |

---

## 3. Geografi dan blocking

![Denah blocking](denah-s01.jpg)

Semua koordinat dalam meter. Atas = utara (−z), kanan = timur (+x).

- **Dek muat Silver Cut**: x 77,2–83,2, z −139…−121, tinggi 0,42 m. Rel di x 85,2 (timur dek). Deret 5 peti di x 80, z −122…−126 (ujung selatan). Papan SILVER CUT dan dua tiangnya di x 79, z −134,5 dan −137,5 (ujung utara).
- **Gerbong barang berharga** berhenti sejajar deret peti (pusat z ≈ −124), pintu geser di sisi barat menghadap dek. Kereta ke arah utara. Lokomotif berhenti di utara dek, melewati belakang papan nama.
- **Murphy** di tepi barat dek dekat tiang papan (78,0; −136,6). Kotak merah di tepi dek (77,4; −136,2). Batu di tanah tepat di bawahnya (76,8; −136,4).
- **Tiga kuda dan Billy** di lapangan barat, sekitar 10 m dari tepi dek: Billy di (67,6; −134,6), menghadap timur. Jarak Billy–Murphy ±11 m: cukup dekat untuk melihat Billy tersentak, cukup jauh sehingga Billy jelas bukan bagian dari kejadian di gerbong.
- **Cole** berjalan dari kuda ke ujung selatan dek (79; −121). Lintasan kosong di antara mereka adalah "jalur kosong" di naskah.
- **Jalur kabur Billy** ke barat menuju jalan gerobak tambang (x ≈ 58), lalu berbalik. Ada pohon besar di sekitar (64; −136,5) yang harus dihindari oleh kuda dan kamera.
- **Matahari**: di peta datang dari tenggara, elevasi ±56°, cocok untuk pukul 10.40 bulan September. Kilau dari jam Billy yang dimiringkan ke timur mengenai mata kuda di depannya **dan** Murphy di belakang kuda itu. Satu geometri, jadi logika "kilau di mata kuda" dan "kilau yang dilihat Murphy" konsisten. Kilau akan dibuat dari pantulan matahari sungguhan pada tutup jam, bukan efek tempelan.

---

## 4. Daftar shot: 17 shot, bukan 41

Prinsip:

- **Satu shot per informasi baru, bukan per kalimat naskah.** Insert hanya untuk informasi yang tidak terbaca dari jauh: jarum jam yang tidak bergerak, ukiran И N.
- **Take panjang di bagian tenang, potongan di bagian kacau.** Babak pertama hening dan sabar seperti pembukaan stasiun di *Once Upon a Time in the West*. Setelah letusan, kamera untuk pertama kalinya bergerak handheld.
- Rata-rata ±8,5 detik per shot. Take terpanjang 16 detik.
- Bingkai dari sisi Murphy dipakai tiga kali dengan posisi identik (shot 6, 11, dan adegan malam).
- Alasan lengkap (minimal 10 baris) untuk tiap shot ditulis **sebelum** shot itu dibangun, satu per satu. Di bawah ini ringkasannya.

| # | Waktu | Durasi | Nama | Ukuran, posisi, gerak | Kenapa |
| --- | --- | --- | --- | --- | --- |
| 1 | 00:00–00:16 | 16 s | **Besi bergetar** | Steadicam satu take, 24→40 mm. Mulai rendah di tepi selatan dek menghadap utara, rel di kanan. Kerikil di tutup peti bergetar oleh dengung rel. Kamera menyusuri deret peti. Di ujung peti, kamera menoleh ke kiri mengikuti pekerja yang melintas, lewat sisi papan, lalu turun dari dek. Tiga kuda terlihat dan telinganya berputar ke arah rel. Kamera turun bersama kepala kuda belang sampai Billy muncul di sela dua leher (MS). Billy membuka jam, menutupnya, lalu mengusap tangan di celana. | Naskah menulisnya sebagai satu gerakan. Dalam satu take, penonton mendapat rel–peti–papan–kuda beserta jaraknya, dan jarak inilah yang menentukan kesaksian dan jalur kabur nanti. Referensi: pembukaan *Hell or High Water* (take panjang yang memperkenalkan lokasi sebelum aksi). |
| 2 | 00:16–00:21 | 5 s | **Belum sepuluh empat puluh satu** | Insert dari atas bahu Billy, 85 mm. Jam dibuka lagi. Jarum detik berdetak, jarum menit diam. Bunyi detak terdengar. | Satu-satunya cara membaca "waktu tidak berjalan". Insert pertama dan sengaja berdiri sendiri. |
| 3 | 00:21–00:33 | 12 s | **Jalur kosong** | Hampir statis (geser pelan 0,3 m/s) dari belakang kuda di sisi barat. 50 mm, fokus dalam f/11. Billy di foreground kanan, Cole berjalan menjauh ke ujung selatan dek. Cole menoleh: dialog Cole, lalu jawaban Billy. Tiga jari Cole di kejauhan dan tiga jari Billy dekat lensa berada dalam satu bingkai. Moncong kuda belang masuk dari samping dan menyingkirkan tangan itu. | Subjeknya adalah jarak di antara mereka. Tanpa shot-reverse: satu bingkai fokus dalam memperlihatkan hubungan dan rencana sekaligus. |
| 4 | 00:33–00:44 | 11 s | **Separuh** | MS two-shot Billy dan kuda belang dari samping. 50→65 mm, dorong pelan. Apel dari saku rompi, "You're getting half", apel direnggut. Kamera turun ke telapak tangan yang basah selama bunyi kunyahan, tanpa potong. "...Fair enough." Wajah datar dengan helaan napas kecil, bukan senyum lebar. | Satu-satunya momen ringan. Billy menawar dengan kuda seperti ia menawar dengan Cole. Ini memanusiakan Billy sebelum kejahatan terjadi. |
| 5 | 00:44–00:53 | 9 s | **Peluit** | Potong keras pada bunyi peluit. Wide dari lapangan barat (61,5; −127), tinggi 2,2 m, 35 mm, pan lambat. Kereta masuk dari kanan (selatan), melintas di belakang papan, mengerem, lalu berhenti. Gerbong barang berharga diam tepat di seberang peti. Murphy masuk di ujung utara dan menaruh kotak merah di kaki tiang. | Satu bingkai memuat seluruh susunan: kuda, dek, gerbong uang, dan saksi. Penonton tahu di mana uangnya dan di mana Murphy berdiri. |
| 6 | 00:53–01:01 | 8 s | **Dari sisi Murphy** | Di atas bahu kanan Murphy, dari ujung utara dek, tinggi 1,9 m, 65 mm. Billy dan kuda 11 m jauhnya, di sela kepala kuda. Kilau jam menyambar. Murphy mengangkat kotak untuk menyapa, Billy menunduk. Kotak kembali ke tepi dek. Pekerja menaruh peti di dekat kaki Murphy. **Posisi kamera dikunci.** | Ini bingkai kesaksian yang dipakai sidang dan adegan malam. Kotak di tepi dan peti di dekat kaki adalah sebab yang terlihat untuk jatuhnya Murphy nanti. |
| 7 | 01:01–01:16 | 15 s | **Enam kantong** | INT. gerbong, satu take, kamera tangan yang tenang, 35 mm. Tangan Thomas menghitung enam kantong (nama regu di atas jahitan). Kamera mengikuti tangannya ke papan tugas: CHIEF GUARD — JACK MORGAN, GUARD — THOMAS MILLER. Jack menyelip masuk di lorong sempit, kamera mundur menjadi two-shot. Kerah dibetulkan, kancing lepas, mereka saling pandang, Thomas menyimpan kancing. | Naskah meminta keduanya tetap dalam satu bingkai, karena persahabatan itulah intinya. Cahaya dari celah pintu dan lampu gantung. |
| 8 | 01:16–01:22 | 6 s | **Dua ketukan, satu lagi** | Potong pada ketukan. MCU Thomas, 85 mm. Bahu Jack baru hilang dari tepi bingkai. Seberkas siang menyapu wajah Thomas saat pintu bergeser. Ia mundur. Bayangan topi Cole memotong cahaya. Pintu setengah tertutup. Tangan pembuka tidak pernah terlihat. | Ketegangan dibangun dengan menahan informasi. Cahayanya termotivasi dari pintu. |
| 9 | 01:22–01:26 | 4 s | **Kilau di mata kuda** | MCU Billy dari sisi kuda di timur, 65 mm. Titik kilau melintas di mata kuda cokelat, kuda mengedip dan menggeleng, Billy memiringkan jam. | Menghubungkan kilau, kuda, dan Murphy (geometri matahari yang sama). |
| 10 | 01:26–01:28 | 2 s | **И N** | Insert makro 100 mm bagian dalam tutup jam. Satu huruf terbalik, satu benar. | Petunjuk utama film. Harus terbaca, dan singkat ("sekilas"). |
| 11 | 01:28–01:33 | 5 s | **Letusan** | Setup yang **sama persis** dengan shot 6, kamera diam. Letusan teredam dari gerbong (luar bingkai, selatan). Billy tersentak dengan jam di tangan. Kuda meronta. Jam disumpal ke rompi dalam keadaan terbuka. Kuda belang lepas ke selatan. | Bingkai ini adalah kesaksian Murphy. Tidak ada potongan reaksi, karena saksi tidak berkedip. |
| 12 | 01:33–01:38 | 5 s | **Tali yang lepas** | Handheld setinggi Billy, 28 mm, bergerak bersamanya saat ia menerjang tali. "No... Nobody was supposed to get hurt." | Kamera bergerak liar untuk pertama kalinya: rencana sudah pecah. Naskah: *"Baru sekarang kita terseret."* |
| 13 | 01:38–01:44 | 6 s | **Peti** | Rendah setinggi papan dek (0,5 m) di ujung utara, 35 mm. Pekerja berlari dan menyenggol peti. Kaki Murphy terperosok di tepi (pergelangan terpelintir). Peti terguling menjepit ujung bajunya. Tubuhnya tertahan miring, wajah nyaris ke tanah. Kotak merah menghantam batu: pengait bengkok, sudut penyok. | Setiap sebab harus terlihat di layar, sekaligus menanam bukti kotak penyok untuk adegan 5. |
| 14 | 01:44–01:56 | 12 s | **Jalan keluar** | Billy sudah di pelana. Kamera ikut di kuda, di belakang bahu kanannya, 28 mm. Tanah kosong di barat memenuhi layar. Bunyi kain robek terdengar dari belakang. Billy menoleh, kuda berputar 180° dan kamera ikut berputar tanpa putus. Jalan keluar tersapu dari bingkai. Kotak merah muncul dulu, lalu tangan Murphy yang meraba tanah. Billy turun sebelum kuda berhenti. | Pilihan moral Billy dalam satu gerakan yang tidak terputus. Berbalik itu diperlihatkan, bukan diucapkan. |
| 15 | 01:56–02:12 | 16 s | **Jam di kerah** | Rendah setinggi bahu Murphy, 35 mm, lalu melengkung pelan ke atas bahu Billy. Jam meluncur dari rompi ke kerah Murphy, Murphy meringis. Billy mengangkat sudut peti, jahitan robek, keduanya jatuh terduduk. Kamera terus melengkung: Murphy mengeluarkan jam dengan tutup terbuka, mata berhenti di ukiran (1,5 detik), lalu mengembalikannya. Billy menutup jam dan menyimpannya. | Satu take menjaga keduanya tetap terhubung secara fisik. Lengkungan kamera berakhir di mata Murphy yang membaca ukiran, dan ingatan saksi tertanam di sana. |
| 16 | 02:12–02:20 | 8 s | **Tangan berseragam** | Dari tanah di samping Billy, sudut rendah 0,5 m, 35 mm. Sepatu berlari di dek. Seragam pertama terpotong di dada (identitas disembunyikan). Billy mengulurkan tangan dan pergelangannya ditangkap. Lencana berkilat di tepi bingkai, para pekerja membungkuk. SUARA: "This is him. He killed Thomas." | Final membalik shot ini dari atas. Posisi tubuh dan tangan dicatat agar bisa diulang persis. |
| 17 | 02:20–02:25 | 5 s | **Mata Murphy** | Dua pekerja menahan Billy. Dari belakang bahunya, 85 mm, kamera menembus celah tubuh, lalu rack focus ke Murphy yang matanya sudah terpejam. Klik borgol memotong ke hitam. | Akhir yang sedih: satu-satunya saksi tidak sadar. |
| — | 02:25–02:30 | 5 s | Judul | BEFORE THE ROPE di atas hitam. | — |

Total gambar 145 detik ditambah judul 5 detik, jadi 150 detik.

---

## 5. Akting dan gerak

Saat ini engine hanya punya 30 pose statis: `idle`, `inspect`, `feed`, `eat`, `squat`, `shockBack`, `badge`, `doorPull`, `handsUp`, dan lainnya. Hampir semua aksi naskah harus **dianimasikan baru** sebagai gerak seluruh tubuh: langkah, berat badan, dua tangan, awal dan akhir yang alami. Tidak boleh lagi rotasi lengan tempelan seperti di patch.

| Tokoh | Aksi | Status |
| --- | --- | --- |
| Billy | Buka dan tutup jam saku (ibu jari menekan mahkota), usap tangan di celana, isyarat tiga jari, ambil apel dan sodorkan telapak datar, tersentak (`shockBack` sebagai dasar), sumpal jam ke rompi, terjang tali, naik kuda, kuda berputar 180°, turun dari kuda yang masih bergerak (`front_slide`), berlutut, angkat sudut peti (dua tangan, terasa berat), jatuh terduduk, ulurkan tangan ke atas, ditahan dua orang. | Mount dan dismount sudah ada. Sisanya **baru**. |
| Murphy | Jalan membawa kotak, taruh kotak, angkat kotak menyapa, terpeleset dan terjepit (pose dengan kontak tepat ke dek, tanah, dan peti), meringis, ambil jam dari kerah, baca, kembalikan, pingsan. | **Baru** |
| Cole | Jalan, menoleh, bicara dengan suara ditahan, tiga jari, tiga ketukan di pintu. Bayangan topi di shot 8. | Jalan sudah ada, sisanya **baru**. |
| Thomas | Menghitung kantong, menerima kerah dibetulkan, menyimpan kancing, mundur dari cahaya. | **Baru** |
| Jack | Menyelip di lorong, membetulkan kerah dengan dua tangan, keluar bingkai. Kaki berlari, tangan menangkap pergelangan, lencana. | **Baru** |
| Pekerja | Melintas sambil memikul, menaruh peti, berlari di dek, menyenggol peti, menahan Billy. | **Baru** |
| Kuda | Telinga berputar ke bunyi, kuda belang menunduk dan merenggut apel lalu mengunyah, meronta, kuda belang lepas tanpa penunggang ke selatan, kuda cokelat berputar 180° dengan penunggang. | `rear` dan ride sudah ada. Renggut apel, kunyah, dan putar di tempat dicek/dibuat. |

Ekspresi wajah: ditahan dan berubah hanya pada ketukan cerita. Billy: cemas → lega kecil (apel) → kaget → takut → fokus menolong → bingung. Tidak ada senyum lebar dari siapa pun di adegan ini.

---

## 6. Aset yang harus dibuat

Semua aset dibuat sesuai standar kualitas produksi: tidak ada kotak polos, kontak permukaan tepat, dan bisa berfungsi.

1. **Gerbong barang berharga** sebagai jenis gerbong baru di `trainModel`, bukan tempelan di atas gerbong datar. Pintu geser di sisi barat. Lorong dalam sempit (≤ 0,9 m) agar Jack harus menyelip. Rak kantong, papan tugas, lampu gantung, brankas, celah cahaya.
2. **Jam saku**: satu objek yang menempel pada tulang tangan, tutup berengsel, ukiran И N, rantai, kaca yang memantulkan matahari sungguhan.
3. **Kotak makan merah**: ukuran nyata (±25 × 15 × 12 cm), dua keadaan (utuh, dan penyok dengan pengait bengkok), slip upah MURPHY — WEST CREW di balik tutup, permukaan tutup berdebu.
4. **Enam kantong kanvas** dengan stensil nama regu di atas jahitan (WEST, NORTH, EAST, MILL, SOUTH, TRACK).
5. **Papan tugas**, kancing kerah, apel, borgol, lencana Jack.
6. **Ujung baju Murphy** yang bisa terjepit lalu robek (potongan kain terpisah).
7. **Dressing dek**: peti lepas di dekat Murphy, batu di bawah tepi dek, kerikil di tutup peti (bergetar di shot 1), serta tanah dan jejak roda gerobak di lapangan barat.

Struktur kode: data tiap ketukan (waktu dan posisi) diberi nama dan disimpan di satu file yang bisa dibaca. Aktor dan kuda memakai key adegan biasa supaya bisa diedit di editor. Tidak ada kait per frame di file inti kecuali satu kait resmi untuk properti adegan. Tidak ada kode yang dipadatkan.

---

## 7. Suara

Tanpa musik sampai judul, sama seperti pembukaan *Once Upon a Time in the West*: hanya suara diegetik.

Dengung rel, getar peti, angin, dengus kuda, klik dan detak jam, peluit, decit rem dan benturan sambungan gerbong, kunyahan apel, tiga ketukan, pintu geser, letusan teredam dari dalam gerbong, kuda panik dan derap, benturan peti, kotak timah menghantam batu, kain robek, sepatu di papan, klik borgol. Semua efek suara rekaman nyata dengan volume menurut jarak.

Dialog (6 baris): naskah bertag ElevenLabs v3 saya tulis, kamu yang generate, lalu saya potong dan sinkronkan.

---

## 8. Urutan kerja dan titik persetujuan

1. **Keputusan dari kamu** (bagian 9).
2. **Set dan properti**: gerbong, jam, kotak, kantong, dressing dek. Kirim screenshot untuk kamu setujui.
3. **Blocking tanpa kamera**: lintasan semua aktor, kuda, dan kereta sesuai denah. Dicek dari atas dan samping.
4. **Animasi aksi per ketukan**: frame tiap aksi dikirim untuk dicek (kontak tangan, kaki, tidak tembus).
5. **Kamera satu per satu**: alasan minimal 10 baris ditulis sebelum dibangun, lalu dicek per frame. Kamu yang menyetujui tiap shot sebelum lanjut ke shot berikutnya.
6. **Suara dan VO.**
7. **Render penuh** di headless, tanpa menyentuh preview atau file kamera kamu.

---

## 9. Keputusan yang perlu dari kamu

1. **Kamera**: aku bangun 17 shot ini satu per satu dengan persetujuanmu, atau aku hanya menyiapkan blocking dan aksi, lalu kamu membuat kameranya sendiri?
2. **Jumlah shot**: 17 shot cukup, atau ada bagian yang mau dibuat lebih panjang atau lebih rapat?
3. **VO**: tetap ElevenLabs yang kamu generate dari naskah bertag?

---

## Referensi

- *Once Upon a Time in the West* (1968), pembukaan di stasiun: lebih dari sepuluh menit menunggu kereta, take panjang, minim potongan, tanpa musik, ketegangan dari bunyi lingkungan. [No Film School](https://nofilmschool.com/once-upon-a-time-west-opening-scene), [Philip Brophy](https://philipbrophy.com/projects/mediaarts/modernsoundtrack1/10.html), [Moviegoings](https://moviegoings.com/2011/11/11/enjoying-the-scenery-waiting-for-the-train-once-upon-a-time-in-the-west/)
- *Hell or High Water* (2016), take panjang pembuka sebelum perampokan bank di bawah matahari siang yang keras. [Slashfilm](https://www.slashfilm.com/hell-or-high-water-anatomy-of-a-scene), [Studio Daily](https://studiodaily.com/2016/11/cinematographer-giles-nuttgens-bsc-on-hell-or-high-water)
- *The Assassination of Jesse James* (2007), perampokan kereta oleh Roger Deakins dengan sumber cahaya minim yang termotivasi (acuan cahaya di dalam gerbong, shot 7–8). [BFI](https://www.bfi.org.uk/sight-and-sound/roger-deakins-ten-shots), [Wikipedia](https://en.wikipedia.com/wiki/The_Assassination_of_Jesse_James_by_the_Coward_Robert_Ford)
- *3:10 to Yuma* (2007), perampokan kereta kuda yang disaksikan Dan Evans dan anak-anaknya: perampokan dilihat dari sudut pandang saksi. [PopMatters](https://popmatters.com/310-to-yuma1-2496212982.html)
