# Master Plan v2: **Rigmo Max** — *AI-Powered 3D Studio* (`Blender UI × AE Camera Timeline`)

> **Revisi Inti Berdasarkan Arahan Terbaru:**
> 1. **Map Disatukan Langsung di Dalam File `.rigmo` (Tetap Ringan!):** Karena dunia 3D kita dibangun dari *Procedural Architectural Kit* (`Kit` + `Terrain`), definisi Map utuh hanya berukuran **~20–80 KB teks JSON** (bukan file mesh `.glb` puluhan MB). Jadi **1 file `.rigmo` benar-benar mandiri menyimpan Map + seluruh `Project List`-nya** tanpa perlu *hardcode* map baru di kode aplikasi untuk tiap episode.
> 2. **Filosofi Produk *AI-Powered*:** **AI** yang men-*develop* Map, karakter, *blocking* jalan/lari, *stunt/ragdoll*, pose, dan dialog (serta bisa diminta revisi kapan saja). **User memegang 100% *Full Manual Control* khusus di Kamera & Sinematografi** (termasuk *preset* transisi lengkap + *Custom Bezier Curve Editor*).
> 3. **UI Persis Blender 4.x:** Menghapus semua panel *rigging* manual / slider FK-IK karakter yang tidak perlu bagi *user*, sehingga seluruh layar bersih, tajam, persis tata letak **Blender** dengan *flow* pengeditan kamera sehalus **After Effects**.

---

## 1. Menjawab Soal Map & File **`.rigmo`**: Kenapa Bisa Disatukan & Tetap Ringan?

Di mesin kita (`src/sim/kit.ts` & `src/sim/terrain.ts`), panggung 3D **bukan** kumpulan tekstur dan model 3D berat, melainkan **komposisi primitif arsitektural deterministik** (kotak lantai, dinding berlubang pintu/jendela, ruangan interior, tangga, tanjakan, bukit/batu, jalan, pohon/perabot, lampu, dan *hazard* bergerak).

Artinya, kita **tidak perlu** meng-*hardcode* map tiap kali bikin lokasi baru untuk *series*! Kita bangun **Declarative Procedural Map Builder** yang membaca blok `"map"` langsung dari file `.rigmo`:
- **Benar-benar `1 File .rigmo = 1 Map + Banyak Project`:** Misalnya `minimarket.rigmo` berisi bangunan minimarket, parkiran, jalan raya, lampu malam, beserta `Scene 1`, `Scene 2`, dan `Scene 3`.
- **Ukuran Tetap Super Ringan (`Config-Scale`, ~20–80 KB):** Murni JSON deklaratif, instan di-*export/import*, dan sangat cepat dibaca/ditulis ulang oleh AI saat kamu minta revisi panggung atau adegan.
- **Mendukung Preset Bawaan (`arena` / `town`) maupun Map Custom 100% Buatan AI (`empty` + `elements[]`).**
- **Pemisahan Aman `aiStage` vs `cinematography`:** Saat kamu menyuruh AI merevisi gerakan karakter di suatu *scene*, semua kamera dan kurva transisi yang sudah kamu poles manual tidak akan tertimpa.

---

## 2. Pembagian Peran: **AI Showrunner** vs **User Cinematographer**

- **AI (Map + Cast + Koreografi Adegan):** Membangun Map di `.rigmo`, mengatur karakter, jalan/lari, lompat, *baked ragdoll* 24fps, pose/IK, dialog, dan SFX. Di Timeline, aksi AI tampil sebagai **AI Scene Beats Reference Strip** (*read-only*) agar kamu tahu persis *frame* terjadinya aksi/dialog saat mengatur *cut* & gerakan kamera.
- **User (100% Full Manual Camera Control):**
  - Bebas membuat banyak **Entitas Kamera 3D** (`Cam 01`, `Cam 02`, dst.), menggesernya di `Free View` lewat **XYZ Gizmo 3D**, atau membidik langsung dari dalam lensa (`Viewfinder 0` + `Lock Camera to View` + `Ctrl+Alt+0`).
  - Mode bidik pintar: `Free Aim`, `Target Point 3D`, `Track Actor` (*look-at lock* ke kepala/dada karakter), dan `Follow Actor` (*chase/tracking cam* dengan offset & *damping*).
  - Keyframe penuh semua parameter sinematografi: `Eye`, `Target`, `Focal Length (mm) / FOV`, `Dutch Roll`, `Bokeh DoF (Rack Focus)`, `Handheld Shake`, `Motion Blur`, `Exposure EV`.
  - **Transisi & Kurva Easing Lengkap:** `Hold (Cut)`, `Linear`, `Sine`, `Cubic`, `Quart`, `Expo`, `Back/Overshoot` (`In / Out / In-Out`) **+ Interactive `Custom Cubic-Bezier` Curve Editor** (drag gagang kurva 2D ala After Effects / Blender Graph Editor + simpan preset transisi favorit).

---

## 3. Tahapan Eksekusi (*Implementation Roadmap*)

1. **Fase 1 — Engine Map Deklaratif & Format `.rigmo` (`src/studio/rigmoFormat.ts` + `src/sim/customMap.ts`)**
2. **Fase 2 — Entitas Kamera 3D Fisik, Gizmo 3D & Viewfinder Blender (`src/studio/cameraEntity.ts` + `engine.ts`)**
3. **Fase 3 — Mesin Interpolasi Kamera, Smart Actor Tracking & Custom Bezier Transitions (`src/studio/cameraRigTimeline.ts`)**
4. **Fase 4 — Redesain Total UI Persis Blender 4.x × AE Camera Timeline (`src/App.tsx` + `src/studio/ui/*`)**
5. **Fase 5 — Sampel `.rigmo` Multi-Scene Siap Pakai & Verifikasi Menyeluruh (43/43 Physics Tests + Live Visual QA)**
