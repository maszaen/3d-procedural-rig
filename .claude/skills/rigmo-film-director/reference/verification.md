# Verifikasi tanpa render penuh

Semua di tab preview (`mcp__Claude_Browser__javascript_tool`). Tool JS punya **batas ±45 s per panggilan** — kerja berat dipecah.
Setelah mengubah modul: `location.reload()` lalu tunggu ±8–10 s (HMR tidak memperbarui pack). Tab bisa direset bila pengguna
mengklik/scrub timeline → cek `window.__tcur`/frame dan ulangi bila perlu.

## 1. Inisialisasi + perekam posisi (aman dari reset loop render)
```js
for(let i=0;i<60&&!window.rigmo?.stage;i++) await new Promise(r=>setTimeout(r,500));
const R=window.rigmo, st=R.stage;
R.session.loadBuiltinPack('wild_west'); R.session.setStudioMode('animate');
R.session.viewMode='viewfinder'; R.session.showOverlays=false; R.session.seek(0); st.beforeFrame(performance.now());
window.__H=id=>{const h=st.horseSlots.get(id); return [+h.loco.x.toFixed(1),+h.loco.z.toFixed(1),+h.loco.speed.toFixed(1)]};
window.__A=id=>{const l=(st.actorSlots?.get?.(id)||st.slots?.get?.(id)).loco; return [+l.x.toFixed(1),+l.z.toFixed(1)]};
window.__log={}; window.__tcur=0;
window.__run=(t1)=>{const t0=performance.now(); let t=Math.ceil((window.__tcur||0)+1);
  while(t<=t1 && performance.now()-t0<18000){ R.session.seek(t*24); st.advanceAllSlotsToFrame(t*24);
    window.__log[t]={N:__H('noraH'),J:__H('jackH'),R2:__H('rider2H'),n:__A('nora'),t:__A('toby')}; window.__tcur=t; t++; }
  return window.__tcur};
'ok'
```
Lalu panggil `__run(200)` berulang (tiap panggilan ±18 s kerja) sampai detik yang dibutuhkan, baca `__log`:
```js
Object.entries(__log).filter(([t])=>t>=90&&t<=120).map(([t,v])=>t+' J'+v.J+' R2'+v.R2).join('\n')
```
Yang dicari: kecepatan turun tanpa sebab (berhenti), dua kuda di posisi sama (tembus), mondar-mandir (tersangkut/rute buntu),
aktor tidak berpindah setelah turun kuda (lupa jangkar). Waktu = detik FILM (ingat +3.91 s slow-mo S01).

## 2. Garis pandang (LOS) terhadap solids
```js
const sol=st.engine.terrain.solids.filter(q=>q.y1>2.2&&(q.hu>0.3||q.hv>0.3));
window.__LOS=(ax,az,bx,bz,extra=[])=>{for(const q of sol.concat(extra)){const c=Math.cos(q.yaw),s=Math.sin(q.yaw);
  for(let u=0.01;u<0.995;u+=0.004){const x=ax+(bx-ax)*u-q.cx, z=az+(bz-az)*u-q.cz; const lx=x*c-z*s, lz=x*s+z*c;
  if(Math.abs(lx)<q.hu&&Math.abs(lz)<q.hv) return 'blocked';}} return 'VISIBLE'};
// kuda sebagai penghalang: {cx:h.x, cz:h.z, yaw:h.heading, hu:0.42, hv:1.25}
```

## 3. Snapshot kamera film (viewfinder)
```js
mcp__Claude_Browser__resize_window {width:1280,height:720}   // pane sering terlalu kecil
window.__go=async(t)=>{const f=Math.round(t*24); R.session.seek(f); st.advanceAllSlotsToFrame(f);
  window.__tcur=Math.floor(t); for(let i=0;i<4;i++) await new Promise(r=>requestAnimationFrame(r)); return R.session.exactFrame};
```
Majukan dulu dengan `__run`/`__adv` sampai dekat, lalu `browser_batch`: `__go(t)` + `computer zoom region [0,20,600,290] scale 0.5`.
Daftar cut aktual: `rigmo.session.project.cinematography.cuts.map(c=>(c.frame/24).toFixed(1)+' '+c.label)`.
Kembalikan viewport: `resize_window {preset:'desktop'}`.

## 4. Render peta / bebas kamera ke PNG (untuk desain map & laporan)
```js
const eng=rigmo.stage.engine, ren=eng.renderer, scene=eng.scene, THREE=await import('/node_modules/.vite/deps/three.js');
window.__shot=async(cam,W,H,name)=>{const old=new THREE.Vector2(); ren.getSize(old); const pr=ren.getPixelRatio();
  ren.setPixelRatio(1); ren.setSize(W,H,false); ren.setRenderTarget(null); ren.render(scene,cam);
  const url=ren.domElement.toDataURL('image/png'); ren.setPixelRatio(pr); ren.setSize(old.x,old.y,false);
  const blob=await (await fetch(url)).blob();
  return (await fetch(`/__rigmo_render/file?job=mapref&name=${name}`,{method:'POST',body:blob})).status};   // name: snap_*.png
window.__persp=(eye,tgt,fov=60)=>{const c=new THREE.PerspectiveCamera(fov,16/9,0.05,1500); c.position.set(...eye); c.lookAt(...tgt); c.updateProjectionMatrix(); return c};
window.__ortho=(x0,x1,z0,z1,y=300)=>{const c=new THREE.OrthographicCamera(-(x1-x0)/2,(x1-x0)/2,(z1-z0)/2,-(z1-z0)/2,1,y+50);
  c.position.set((x0+x1)/2,y,(z0+z1)/2); c.up.set(0,0,-1); c.lookAt((x0+x1)/2,0,(z0+z1)/2); c.updateProjectionMatrix(); return c};
```
File tersimpan di `renders/mapref/` → baca dengan Read, kirim ke pengguna dengan SendUserFile. Ortho atas: atas gambar = −z.
`renders/` & `logs/` di-.gitignore (jangan commit video/render).

## 5. Ekstrak papan nama & lantai pijak dari pembangun peta
Patch `Kit.prototype.sign/walk` (import `/src/sim/kit.ts`), jalankan `buildTown(new Kit(new Terrain(), false))`, kumpulkan teks +
`this.toWorld(x,z)`. Berguna untuk memetakan bangunan baru ke skill `map-explainer`.
