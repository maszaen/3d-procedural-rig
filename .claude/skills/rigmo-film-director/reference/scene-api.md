# Scene API (filmKit.ts · SceneBuilder)

```ts
const b = new SceneBuilder('ww01_s01', 'Judul', manifest as unknown as VoiceManifest);
// (opsional, PALING AWAL) slow-mo & FX yang memetakan waktu:
b.slowmo(t0, t1, rate);              // detik skrip [t0,t1] diputar laju `rate` (simulasi ikut melambat); geser semua waktu sesudahnya
b.bullet(t0, t1, 'noraH', 'riderH'); // peluru dari kuda/aktor A (t0) mengenai B (t1); kamera bisa mengikuti aktor 'bullet'
b.slideDoor('ranchBarnDoorL', t0, t1, dz); // geser mesh bernama di peta sejauh dz (sumbu z dunia)
```
Helper episode (`ww_ep01/cast.ts`): `cast(b, id, {x,z,heading,y?,pose,expression})`, `horse(b, id, {x,z,heading}, rider?)`,
`continueFrom(b, PREV_END)`; daftar `EP01_CAST`, `EP01_HORSES` (+ kuda kandang `BARN_STALL_HORSES`). Tiap scene mengekspor `Sxx_END`
(posisi akhir) → scene berikut mulai dari situ (kontinuitas "objek yang sama").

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
- `b.ragdoll(actor, t, impulse, revive)`, `b.jump(actor, t, h)`, `b.sfx(t, sound, gain)` (sound: click bell whistle tap
  trainWhistle horseWhinny impact doorSlam thunder chime gunshot punch — derap kuda otomatis dari mesin audio).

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
- `b.build(T_ALARM + 94.0, { aspect: '2.39:1', mood: 'chase', summary })`.

## Pola sinematik yang disukai pengguna
- Establishing bergerak pelan (naik/turun + tilt), bukan statis.
- Rack focus telefoto dari balik objek latar depan (teras, kuda tertambat) ke hero yang lewat.
- Aksi jauh → telefoto 85–135 mm. Tembakan → satu kamera: aim → ikuti peluru slow-mo → mundur + zoom telefoto ke korban.
- Kejar-kejaran: tracking samping rendah, crane tinggi, ultrawide depan kuda, kamera F1 di tengah jembatan.
- Sembunyi/dialog: insert pengenalan tokoh, shot-reverse close-up, extreme close-up mata, POV lewat celah/bahu, statis dari sisi pengejar.
- Akhir: close-up hero lalu `exposureKeys` ke −9 (hitam).

## Tambahan (series DEAD EYE, `src/studio/de_ep01/`, pack `dead_eye`)
- `b.line(actor, t, text, cps=15)` — dialog subtitle TANPA audio; durasi = `SceneBuilder.talkSec` (±15 huruf/s + jeda "..." 0.45 s,
  ?/! 0.15 s). Disimpan sebagai `Line.dur` (dipakai mulut, subtitle, timeline). Mengembalikan detik selesai.
- `b.act(actor, t, pose, expr, head, left, right, { seat?, prop?, pitch? })`:
  `seat` = tinggi dudukan (m di atas tanah aktor) → panggul turun & mundur 0.2 m, kaki di depan (peti `seatCrate` 0.5, `groundBench` 0.48);
  `prop` = 'apple' | 'coin' | 'brush' di tangan kanan; `pitch` = tunduk kepala (− = menunduk; −40 = topi menutup muka).
  Semua key berikutnya harus membawa seat/prop yang sama (scene memakai helper state `S[id]`).
- Pose baru: `eat` (gigit tiap ±7 s, mengunyah), `coin` (lempar-tangkap), `brush` (menyikat kuda), `hoof` (jongkok pegang kaki
  depan kuda terdekat), `feed` (tangan ke mulut kuda terdekat; kuda menjulurkan kepala lewat `HorseLocomotion.reach`), `doze`
  (tangan bertaut di perut, kaki selonjor bila duduk).
- Properti peta baru (`MapElement` prop): `hitch` (size = panjang), `trough`, `groundBench`, `seatCrate`, `sack`.
- Look baru: `de_cole`, `de_benny` (tanpa sepatu), `de_abe`, `de_walt` (Wardrobe di `models.ts`).
- Pack `dead_eye` memperluas nav sampai x 1135 (Port Belle Rive). Simulasi berat: ±0.5 s komputasi per detik scene.
- Kamera pack ini MILIK USER — scene hanya punya satu kamera placeholder.
