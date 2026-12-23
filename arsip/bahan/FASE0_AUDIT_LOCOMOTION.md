# FASE 0 — Laporan Audit Teknis Walk, Run, IK & Kesiapan Integrasi (`versi-max`)

Dokumen ini merangkum audit menyeluruh atas implementasi prosedural `locomotion.ts`, `rig.ts`, `view.ts`, `terrain.ts`, dan `studio/` sebelum penambahan sistem **Fall, Jump, Landing, Stumble, Ragdoll, Procedural Revive, dan Film Ragdoll Baker**.

---

## 1. Apa yang Sudah Sangat Bagus (Dipertahankan 100% — Jangan Diubah)

1. **Zero Foot-Sliding (`0.000 cm`) & Toe-Pivot Anatomis (`locomotion.ts:800-830, 909-918, 1187-1215`)**
   - `touchDown()` mengunci posisi pijakan kaki `leg.planted` di ruang dunia.
   - `evalStance()` mengangkat tumit (*heel-off*) murni memutar pada poros ujung jari kaki (`toe`), sehingga tidak ada pergeseran kaki di lantai.
   - `pivotStanceFoot()` memutar telapak di atas poros ujung jari kaki secara mulus (`≤ 12.5 rad/s`) ketika sudut badan melebihi batas putar sendi panggul (`27.5°`).
2. **Sinkronisasi Panjang Langkah, Duty Factor, & Transisi Walk ↔ Run (`locomotion.ts:75-92, 832-888`)**
   - Satu akumulator fase kontinu `psi` dipakai bersama untuk jalan dan lari (bebas *pop* atau lompatan fase).
   - Pada `v > V_WALK_MAX (~2.71 m/s)`, *duty factor* `beta < 0.5` secara matematis menghasilkan fase melayang (*micro-hop* parabola balistik) dengan *touchdown* dikunci hanya pada pembungkusan fase `wrapped` (mencegah pendaratan prematur saat mengerem dari sprint).
3. **Start, Stop, Hard-Brake, & Putar Balik 180° (`locomotion.ts:431-569, 748-792`)**
   - `startMoving()` memilih kaki sisi luar belokan agar tidak menyilang kaki tumpu.
   - `reversingWhileFast` + `hardBrake` membuat karakter mengerem dengan kaki menancap di depan dan badan condong ke belakang sebelum memutar balik arah (bebas *flip-flop* berkat pengunci histeresis `reversalActive`).
   - State `settling` merapikan kaki secara bergantian kembali ke bawah pinggul saat berhenti.
4. **Kausalitas Condong Badan, Ayunan Tangan Kontralateral, & Stabilitas IK (`rig.ts`, `mathx.ts`)**
   - Pengukuran harmonik (`scripts/measure-gait.ts`) menunjukkan selisih fase paha–lengan berlawanan hanya `1°–7°` pada rentang `1.4 – 7.5 m/s`.
   - `solveTwoBone()` memakai proyeksi ortogonal *Gram-Schmidt* berakar positif sehingga lutut dan siku **mustahil terbalik (*knee/elbow flip*)**, ditambah koridor anti-tabrak `minMidClear` saat *swing*.
   - `planArc()` mencuplik 5 titik tinggi medan sepanjang lintasan ayun agar kaki otomatis melewati bibir anak tangga tanpa menembus geometri.

---

## 2. Temuan Masalah & Kekurangan untuk Siklus Gerak Penuh (Urutan Prioritas)

### Prioritas P0 — Pemblokiran Tepi Jurang / Blok Tinggi (`Blocked at Ledge`)
- **Lokasi:** `locomotion.ts:648-659` (`updateDynamics`) dan `locomotion.ts:1222-1256` (`clampLanding`).
- **Penyebab:** Pengecekan memakai nilai mutlak `Math.abs(t.heightAt(nx, nz) - h0) <= GAIT.maxClimb` (`0.55 m`). Akibatnya, tebing turun / pinggir dek tinggi (`hNext - h0 < -0.55 m`) diperlakukan sama seperti dinding naik vertikal: kecepatan `(vx, vz)` dinolkan dan target kaki ditarik mundur.
- **Revisi:** Pisahkan batas **naik** (`dh > GAIT.maxClimb` → tetap diblokir sebagai dinding vertikal agar karakter tidak memanjat tembok) dari **turun** (`dh < -GAIT.maxClimb` → **tidak diblokir**; kaki & badan boleh melangkah melewati bibir tepian dan memicu transisi ke state `airborne / falling` ketika kehilangan tumpuan).

### Prioritas P0 — Kopling Ruang Lokal–Dunia pada `Pose` & Ketiadaan Pose Blending Universal
- **Lokasi:** `rig.ts:47-76`, `view.ts:246-280`, `studio/models.ts:216-223`.
- **Penyebab:** `Rig.pose` menyimpan koordinat `x, z` relatif terhadap `(loco.x, loco.z, loco.heading)` sedangkan `y` dalam ruang dunia, dan `StickmanView.apply()` selalu mengasumsikan `group.position = (loco.x, 0, loco.z)` tegak vertikal.
- **Dampak:** Saat karakter mengalami **Ragdoll**, **Parkour Roll**, **Baked Ragdoll Keyframes** di mode film, atau **Procedural Revive** dari posisi telungkup/telentang/miring, seluruh sendi dan orientasi `torsoQ` bergerak bebas di ruang 3D dunia.
- **Revisi:** Tambahkan representasi kanonik **`WorldPose`** (`src/sim/worldPose.ts`) beserta konverter dua arah (`captureWorldPose` ↔ `writeWorldPoseToRig`), interpolator mulus (`blendWorldPoses` memakai `lerp` posisi + `slerp` kuaternion + proyeksi panjang tulang agar tungkai tidak memendek saat *crossfade*), dan dukungan render langsung agar semua mesh kostum (`Wardrobe`) ikut bekerja otomatis tanpa duplikasi geometri.

### Prioritas P1 — Ketiadaan Handoff Fase & Momentum Masuk ke `Locomotion`
- **Lokasi:** `locomotion.ts:294-332`.
- **Penyebab:** `Locomotion` hanya memiliki `reset()` yang menghapus kecepatan `(vx = vz = 0)` dan memaksa kedua kaki berdiri rapat di posisi *idle*.
- **Revisi:** Tambahkan metode `handoffFromAirAndPose()` pada `Locomotion` yang menerima posisi `(x, z, y)`, kecepatan horizontal `(vx, vz)`, `heading`, serta posisi dunia kedua pergelangan kaki terakhir, lalu memilih fase langkah `psi` & kaki ayun berikutnya yang selaras sehingga transisi **Landing → Walk/Run** dan **Revive → Stand/Walk** berlangsung mulus tanpa *pop* maupun *foot-slide*.

### Prioritas P2 — Jalan Mundur & Strafe (`faceYaw !== null`) Mematikan Ayunan Tangan & Mengangkat Tumit Terbalik
- **Lokasi:** `rig.ts:228, 403` dan `locomotion.ts:1194-1197`.
- **Penyebab:**
  1. `fwdV = Math.max(0, L.forwardSpeed)` memotong kecepatan negatif menjadi `0`, sehingga saat jalan mundur (`faceYaw` terkunci ke depan) tangan dan puntiran bahu membeku kaku.
  2. `evalStance()` menghitung *heel-off* dari `-localZ` semata; saat melangkah mundur, kaki yang baru mendarat di belakang langsung terangkat tumitnya.
- **Revisi:** Gunakan proyeksi langkah searah gerak aktual untuk *heel-off* saat mundur, dan izinkan ayunan tangan proporsional (`0.65×`) saat berjalan mundur agar tetap hidup dan seimbang.
