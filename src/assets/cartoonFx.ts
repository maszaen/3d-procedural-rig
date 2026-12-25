/** Efek gaya kartun: kilau bintang di benda, sinar di balik benda ajaib, dan lingkaran penutup film bisu. */
import * as T from 'three';
import { smoothstep } from '../sim/mathx';
import { Toy, toon } from './toy';

/** Bintang kilau empat sudut, menghadap +z. */
export function glint() {
  const s = new T.Shape();
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 4 === 0 ? 1 : i % 2 === 0 ? 0.3 : 0.17; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const o = new Toy().shape(toon(0xfffbe0, { glow: 1 }), s, 0.02).done(false);
  o.traverse((c) => { if (c instanceof T.Mesh) c.material = new T.MeshBasicMaterial({ color: 0xfffdf0, toneMapped: false }); });
  return o;
}
/** Kilau yang muncul, berputar, dan hilang dalam sebelas frame. `age` = frame sejak mulai, `eye` = letak kamera, `size` = besarnya (m). */
export function twinkle(o: T.Object3D, at: T.Vector3, age: number, size: number, eye: T.Vector3) {
  o.visible = age >= 0 && age < 11;
  if (!o.visible) return;
  const d = eye.clone().sub(at).normalize();
  o.position.copy(at).addScaledVector(d, 0.09);
  o.lookAt(o.position.clone().add(d));
  o.rotateZ(age * 0.14);
  o.scale.setScalar(Math.max(1e-3, size * Math.sin((age / 11) * Math.PI)));
}

/** Sinar keemasan di belakang benda ajaib, selalu menghadap kamera. Putar lewat `material.rotation`. */
export function rays() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.translate(256, 256);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, w = 0.11, r = i % 2 ? 252 : 200, q = g.createRadialGradient(0, 0, 20, 0, 0, r);
    q.addColorStop(0, 'rgba(255,240,170,0.95)');
    q.addColorStop(1, 'rgba(255,214,90,0)');
    g.fillStyle = q;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - w) * r, Math.sin(a - w) * r); g.lineTo(Math.cos(a + w) * r, Math.sin(a + w) * r); g.fill();
  }
  const q = g.createRadialGradient(0, 0, 0, 0, 0, 130);
  q.addColorStop(0, 'rgba(255,236,170,0.42)');
  q.addColorStop(0.4, 'rgba(255,226,130,0.3)');
  q.addColorStop(1, 'rgba(255,220,110,0)');
  g.fillStyle = q;
  g.fillRect(-256, -256, 512, 512);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
}

/** Jari-jari lingkaran penutup pada waktu `t`: menutup ke bendanya dari `from` sampai `hold`, menunggu, lalu hitam semua dari `shut` sampai `black`. */
export function irisAt(t: number, { from, hold, shut, black }: { from: number; hold: number; shut: number; black: number }) {
  if (t < from) return 1;
  if (t < shut) return 0.15 - 0.12 * smoothstep(from, hold, t) + 0.0012 * Math.sin((t - hold) * 0.8);
  return 0.03 * (1 - smoothstep(shut, black, t));
}
/**
 * Lingkaran penutup film bisu: layar hitam dengan lubang yang mengecil ke `focus`. Digambar sejauh titik itu, supaya tepinya
 * setajam bendanya dan kabut di kejauhan tidak membayang di hitamnya. `set(jari-jari)`: 0,4 ke atas = terbuka, 0 = hitam semua.
 */
export function irisOut(focus: T.Vector3) {
  const D = 0.2, m = new T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>(new T.RingGeometry(1, 4000, 72, 1), new T.MeshBasicMaterial({ color: 0x000000, toneMapped: false, side: T.DoubleSide, depthFunc: T.AlwaysDepth, depthWrite: true, transparent: true, fog: false }));
  const p = new T.Vector3(), at = new T.Matrix4(), s = new T.Vector3(), q = new T.Quaternion(), open: T.BufferGeometry = m.geometry, shut: T.BufferGeometry = new T.CircleGeometry(3, 24);
  let r = 1;
  m.visible = false;
  m.frustumCulled = false;
  m.renderOrder = 999;
  m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
  m.onBeforeRender = (_r, _s, cam) => {
    p.copy(focus).applyMatrix4(cam.matrixWorldInverse);
    const k = (r * -p.z) / D;
    m.matrixWorld.multiplyMatrices(cam.matrixWorld, at.compose(p, q, s.set(k, k, 1)));
  };
  return { m, set(radius: number) { m.visible = radius < 0.4; const closed = radius < 8e-4; m.geometry = closed ? shut : open; r = closed ? 1 : radius; } };
}
