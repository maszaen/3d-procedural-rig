# Scene API (`src/studio/filmKit.ts`, SceneBuilder)

Daftar lengkap perintah, pose, ekspresi, efek, dan grafis ada di `docs/katalog.md`. Di sini cara memakainya.

```ts
import { SceneBuilder, type FilmSource } from '../../../studio/filmKit';

function build() {
  const b = new SceneBuilder('film_s01_nama', '01 · Judul', { lines: {} }); // { lines } = manifest rekaman dialog
  // Paling awal, karena memetakan waktu:
  b.slowmo(t0, t1, 0.25);                     // detik [t0,t1] diputar 0,25x, simulasi ikut melambat, sesudahnya bergeser
  b.bullet(t0, t1, 'noraH', 'riderH');        // peluru dari A (t0) mengenai B (t1); kamera bisa mengikuti aktor 'bullet'
  b.slideDoor('ranchBarnDoorL', t0, t1, dz);  // geser benda map bernama sejauh dz di sumbu z dunia
  b.actor('caleb', 'tlb_caleb', 'Caleb Hale', x, z, arah, 'idle', 'serious');
  b.horse('ranger', 'Ranger', 'appaloosaLeopard', x, z, arah, 'caleb');
  // ...
  return b.build(61, { aspect: '2.39:1', summary: 'Satu kalimat isi adegan.' });
}
export default { project: 'film', title: 'Judul Film', map: 'copper_valley', look: 'wpit07', build } satisfies FilmSource;
```
Adegan yang menyambung: ekspor posisi akhir dari scene pertama, dan mulai scene berikutnya dari situ.

## Kunci aktor
- `b.move(actor, t, x, z, heading, y?)` — tiba di (x,z) pada t. **Mulai bergerak dari frame key move sebelumnya** (pakai jangkar).
  Jarak/waktu menentukan jalan/lari.
- `b.act(actor, t, pose, expression, headYaw=0, left=0, right=0)` — pose: idle wave point listen cheer fold hips draw tip talk
  shrug handsUp hold handshake inspect lantern whisper shockBack badge sneak aim aimFwd.
  - `talk` tanpa VO → mulut bergerak prosedural (`face.mumble`). `sneak` → jongkok prosedural (pelvis −0.32, condong).
    `whisper` saat sedang jongkok tetap jongkok (isyarat diam).
  - `aim` (di pelana) → lengan kanan lurus ke belakang-kanan + kepala menoleh + revolver; `aimFwd` → bidik ke depan.
  - Ekspresi: neutral smile excited smirk sad shock surprise focus lookUp reading angry serious fear tense.
    (`focus` tampil sebagai senyum miring — hindari untuk tegang.)
- `b.say(actor, t, lineId)` → mengembalikan detik akhir ucapan (dipakai untuk menyusun shot-reverse). Teks dari manifest VO.
- `b.mount(actor, horse, t, 'standing'|'running'|'immediate')` — **pakai `standing`** setelah aktor berhenti di sisi sanggurdi
  (running mount membuat yaw kuda aneh/berputar). Aktor harus ≤ ~1.5 m dari sisi kiri kuda.
- `b.dismount(actor, horse, t, 'front_slide'|'rear_hop')` — butuh ±1.2 s; jangkar move sesudahnya.
- `b.ragdoll(actor, t, impulse, revive)`, `b.jump(actor, t, h)`, `b.sfx(t, efek, kuat, sumber?)`: `sumber` = id aktor atau kuda,
  jadi arah dan jaraknya mengikuti kamera. Derap kuda berbunyi sendiri menurut lajunya.

## Kunci kuda
- `b.ride(horse, t, x, z, speed, spur)` — target + kecepatan (gallop maks 7.6 m/s; 6.6/6.8/7.2 juga dipatuhi).
- Helper rute di file scene: `route(b, horse, t0, from, legs, lead=1.5, until)` — leg `[x, z, v, lead?]`; waypoint berikutnya
  dikirim `lead` detik sebelum perkiraan tiba (agar tak mengerem). `until` = berhenti mengirim (wajib bila ada rute baru menyusul!).
- `b.horseDo(horse, t, 'slidingStop', driftSign?)` — rem keras (decel ±11 m/s² dari 7.6 → ±3 m). `driftSign` ±1 = **drift**:
  arah luncur terkunci, badan berputar sampai 65° (badan kuda bisa jadi tameng). Lainnya: 'rear', 'jump', 'ragdoll'(nx,nz), 'stop'.

## Kamera (`b.shot(tStart, spec)`, berlaku sampai shot berikutnya)
```ts
b.shot(T_ALARM + 10.4, {
  label: 'Nama shot', focal: 30, aperture: 5.6,      // aperture = f-stop SUNGGUHAN (DOF fisik)
  focalTo?: 85,                                       // zoom linear sepanjang shot
  focalKeys?: [[t, mm], ...],                         // zoom berkunci (sineInOut)
  autoZoom?: { frameHeight: 4.0, min: 35, max: 200 }, // F1-style: subjek selalu setinggi frameHeight
  focusKeys?: [[t, jarak], ...],                      // rack focus manual
  shake?, shakeFreq?, jolts?: [[t, besar, hz]], exposureKeys?: [[t, ev]], roll?,
  keys: [ { at, mode:'point', eye, target } | { at, mode:'look', actor, eye, bone?, smooth? }
        | { at, mode:'follow', actor, offset /*dunia*/, bone?, smooth? } ],
});
```
- Key berbeda mode di-blend mulus (pos tiap key di-resolve lalu di-lerp) → satu shot bisa: follow Nora → follow 'bullet' →
  look kuda dari jauh sambil `focalKeys` ke 135 mm (adegan tembak slow-mo S01).
- `bone`: 'head' | 'chest' (1.22 m × skala) | 'pelvis'. Untuk aktor jongkok pakai `'chest'` (kepala terlalu rendah).
  Aktor virtual `'bullet'` sudah dikompensasi.
- `smooth` > 0 butuh frame kontinu; untuk close-up statis pakai `smooth: 0`.
- Waktu shot **relatif jangkar** (`T_ALARM + x`, `TS_SCR`, `T_TOBY_END`, `T_NORA_END`), jangan detik absolut.
- `b.build(panjang, { aspect, summary, mood? })`. `mood` = musik penanda tempo, hanya bila scene belum punya musik.

## Grafis dan suara
```ts
b.graphic(2, 5, 'judul', { judul: 'Copper Valley', ket: '1887' });       // di atas gambar
b.graphic(8, 12, 'pin', { judul: 'Gerbong emas', ke: 'world:NamaBenda' }); // menempel ke benda atau id aktor
b.graphic(0, 60, 'caption');                                              // caption per kata dari semua dialog
b.insertGraphic(0, 3, 'layar', { judul: 'The Last Bloom' });              // layar penuh yang disisipkan
b.music(0, 60, 'showdown', 0.5); b.ambience(0, 60, 'wind_grass');         // id dari daftar Rekaman
b.mix(0, 61, '/audio/film/scene.mp3');                                    // satu file jadi, suara lain diam
```
Isian tiap grafis ada di `src/graphics/clips.ts`. Yang tampil dan terdengar di Studio sama dengan hasil render.

## Pola sinematik yang disukai pengguna
- Establishing bergerak pelan (naik/turun + tilt), bukan statis.
- Rack focus telefoto dari balik objek latar depan (teras, kuda tertambat) ke hero yang lewat.
- Aksi jauh → telefoto 85–135 mm. Tembakan → satu kamera: aim → ikuti peluru slow-mo → mundur + zoom telefoto ke korban.
- Kejar-kejaran: tracking samping rendah, crane tinggi, ultrawide depan kuda, kamera F1 di tengah jembatan.
- Sembunyi/dialog: insert pengenalan tokoh, shot-reverse close-up, extreme close-up mata, POV lewat celah/bahu, statis dari sisi pengejar.
- Akhir: close-up hero lalu `exposureKeys` ke −9 (hitam).

## Akting rinci
- `b.line(actor, t, text, cps=15)`: dialog teks tanpa rekaman. Panjangnya `SceneBuilder.talkSec` (±15 huruf per detik,
  jeda "..." 0,45 dtk, ? dan ! 0,15 dtk). Mengembalikan detik selesai.
- `b.act(actor, t, pose, ekspresi, kepala, kiri, kanan, { seat?, prop?, pitch? })`:
  `seat` = tinggi dudukan (m di atas tanah aktor), panggul turun dan mundur 0,2 m (peti `seatCrate` 0,5, `groundBench` 0,48);
  `prop` = 'apple' | 'coin' | 'brush' di tangan kanan; `pitch` = tunduk kepala (−40 = topi menutup muka).
  Kunci berikutnya harus membawa seat dan prop yang sama.
- Pose kegiatan: `eat` (gigit tiap ±7 dtk), `coin`, `brush` (menyikat kuda), `hoof` (jongkok memegang kaki depan kuda
  terdekat), `feed` (tangan ke mulut kuda terdekat, kepalanya terjulur), `doze`.
- Simulasi berat: ±0,5 dtk hitungan per detik scene.
