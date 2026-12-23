# Membangun peta (distrik, interior, lereng)

Peta `town` dibangun di `src/sim/town.ts → buildTown(kit)` yang memanggil distrik: `districts.ts` (plaza, sekolah, stasiun,
sungai kecil, peternakan + kandang, gua, tambang, kemah), `frontier.ts` (jembatan besar, ngarai, benteng), `pinecrest.ts`
(kota pegunungan), `desert.ts`, `bayou.ts`, `belleRive.ts`.

**Base map terkunci.** Mengubah bentuk `town` membuat `npm test maps` gagal, karena project yang memakainya ikut berubah.
- Perubahan untuk satu film: `elements` di map project (`clear`, lalu bangunan, benda, atau kendaraan). Daftarnya di katalog.
- Tempat baru yang besar: dunia dasar baru di `src/sim/worlds.ts` yang memanggil `buildTown(kit)` lalu distriknya sendiri,
  dan entri baru di `src/maps/catalog.ts`. Base map lama tetap utuh.
- Memperbaiki kesalahan di base map: entri dengan `version` naik, minta izin dulu.

## Kit (frame lokal: `kit.setFrame(x, z, yaw)`, `kit.withLocal(lx, lz, ry, fn)`; y SELALU absolut)
- `toWorld(lx,lz)`: `x = fx + lx·cos + lz·sin`, `z = fz − lx·sin + lz·cos`. Muka bangunan = +z lokal.
- Geometri (digabung per material, tak bisa digerakkan): `box(mat,x,y0,z,w,h,d,ry)` (dasar di y0), `boxC(mat,x,y,z,w,h,d,rx,ry,rz)`
  (pusat), `cyl(mat,x,y0,z,r,h,seg,rTop)`, `cylC(mat,x,y,z,r,h,rx,ry,rz,seg)` (rz=π/2 → sumbu x; rx=π/2 → sumbu z),
  `cone`, `blob(mat,x,y,z,r,sy,detail)`, `poly`, `gable(wall,roof,cx,cz,w,d,y0,rise,ov,ridgeAlongZ)`, `roofSpan`, `win`, `door`,
  `sign(text,x,yc,z,w,h,'wood'|'gold')`, `poster(kind,...)`.
- Objek yang harus bergerak di film: `kit.namedBox(name, colorHex, x,y0,z,w,h,d)` → mesh terpisah, digeser via FX `slideDoor`.
- Fisika: `solid(lx,lz,w,d,ry=0,h=0,yRange?)` — **di lereng WAJIB `yRange:[F-1, F+tinggi]`** (default 0…2.7 → terkubur bukit).
  `walk(mat,lx,lz,w,d,h,tag)` = lantai pijak setinggi h ABSOLUT (kotak visual dari y=0). `slab(...)` lantai melayang (loteng).
  `hill(lx,lz,rx,rz,h,ph)` kubah (profil (1−ρ²)², kemiringan maks ≈ 0.77·h/r). `groundAt(lx,lz)` tinggi tanah.
- Material (MatKey): wallCream/White/Red/Green/Blue/Tan/Gray/Mustard, brick, stone, trim, trimDark, door, roof, roofTin, roofDark,
  deck, deckDark, glass, post, metal, leaf, leafPine, trunk, rock, rockDark, plaster, wallpaper, floor, floorDark, cloth, rug,
  goodsRed/Yellow/Blue, brass, paper, fireRed, void, hay, crop, soil, gravel, rail, water, redRock, redRockDark.
- Props (`props.ts`): lamp(kit,x,z,y0), barrel(kit,x,y0,z), crate(kit,x,y0,z,s), hitchRail, trough, wagon(kit,x,z,yaw), fence,
  tree(kit,x,z,s,pine,r). Interior perabot: `interiors.ts` (table, chair, shelf, bed, stove, bucket, saddle racks di districts...).

## Interior yang bisa dimasuki (`shell`, interiors.ts)
```ts
shell(kit, { id, w, d, F, wallH, wall, lining, floor, front:{z:-0.1,t:0.2,h,openings:[{x,w,y0,h}]}, back?, left?, right? },
      (r) => furnish(r),            // r = {x0,x1,zF,zB,F} lokal; z=0 muka depan, negatif ke dalam
      () => exterior());            // atap, trim, papan nama
```
Bukaan dinding samping (`left/right`) memakai `x` = koordinat z. Contoh lengkap: `barn()` di districts.ts (kandang 4 bilik,
loteng `slab`, tangga, ruang pelana, pintu geser bernama `ranchBarnDoorL/R`).
**Kuda/aktor di dalam ruangan tidak boleh tumpang-tindih solid perabot** (lihat pitfalls: ledakan kolisi).

## Jalan
- `ROADS` (town.ts) = persegi DATAR sejajar sumbu di y≈0 → hanya untuk tanah datar. Tambah lewat ekspor distrik
  (mis. `PINECREST_ROADS`) yang di-spread ke `ROADS`.
- Jalan di lereng/berkelok: `drape(kit, pts, width, mat)` di pinecrest.ts (pita kotak pendek miring mengikuti `groundAt`).
- Sungai kecil (`buildCreek`) adalah SOLID menerus dengan celah hanya di `gaps` → jembatan baru WAJIB menambah celah
  (contoh `CREEK.northBridgeZ`). Tanpa itu nav memutar lewat jembatan lain.

## Daftar wajib saat menambah distrik
1. Fungsi `buildX(kit)` sendiri, dipanggil dari dunia dasar yang baru. `reserved.push(...X_CLEAR)` agar pohon acak menghindar.
2. `navBounds` dan `teleports` ditulis di entri `src/maps/catalog.ts`.
3. Gunung latar (cone di radius 330–410) yang menimpa area baru → geser/lewati (lihat filter sektor di town.ts).
4. Render ortho atas + 2–3 perspektif, periksa tumpang-tindih (ladang/props lama yang frame-nya salah!), lalu
   **perbarui skill `map-explainer`** (koordinat, gambar).
5. Gaya bangunan distrik baru harus BERBEDA dari kota utama (pengguna menolak "town center lagi").
