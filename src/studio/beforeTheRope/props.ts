/**
 * Before the Rope — properti yang dipakai lintas adegan (jam saku Billy, kotak makan Murphy,
 * kantong upah, apel, peti, batu). Satuan meter. Setiap properti yang disentuh aktor punya bagian
 * bergerak sendiri (engsel, pengait, jarum) supaya kontak dan aksi bisa dibuat tepat.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

type V3 = [number, number, number];

function rng(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}

function std(color: number | string, roughness = 0.6, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

function texture(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function mesh(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, pos: V3 = [0, 0, 0], name?: string) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.castShadow = m.receiveShadow = true;
  if (name) m.name = name;
  parent.add(m);
  return m;
}

function lathe(profile: Array<[number, number]>, segments = 48, phiStart = 0) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments, phiStart);
}

const GOLD = () => std(0xd2a04a, 0.26, 0.92);
const GOLD_DARK = () => std(0x9b6f2c, 0.42, 0.85);

// ─────────────────────────────────────────────────────────────────────────────
// Jam saku hunter: kotak emas Ø49 mm, pendant di posisi jam 3, engsel tutup di jam 9.
// Ruang lokal: muka jam menghadap +Y, angka 12 ke arah −Z, angka 3 ke arah +X (pendant).
// ─────────────────────────────────────────────────────────────────────────────
export const WATCH_R = 0.0245;

export interface PocketWatch {
  group: THREE.Group;
  /** Engsel tutup depan. open(0) tertutup, open(1) terbuka 165°. */
  open(k: number): void;
  setTime(hours: number, minutes: number, seconds: number): void;
  /** Titik cincin pendant (untuk rantai), dalam ruang lokal jam. */
  bow: THREE.Object3D;
  /** Permukaan kaca/tutup untuk kilau matahari. */
  glint: THREE.Object3D;
}

function dialTexture() {
  return texture(1024, 1024, (c, w) => {
    const r = w / 2;
    c.fillStyle = '#f7f1e3';
    c.fillRect(0, 0, w, w);
    const g = c.createRadialGradient(r, r, r * 0.2, r, r, r);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(176,160,128,0.35)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, w);
    c.translate(r, r);
    c.strokeStyle = '#1b1714';
    c.lineWidth = 3;
    c.beginPath(); c.arc(0, 0, r * 0.9, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(0, 0, r * 0.82, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 60; i++) {
      const a = i / 60 * Math.PI * 2;
      c.lineWidth = i % 5 ? 3 : 7;
      c.beginPath();
      c.moveTo(Math.sin(a) * r * 0.82, -Math.cos(a) * r * 0.82);
      c.lineTo(Math.sin(a) * r * 0.9, -Math.cos(a) * r * 0.9);
      c.stroke();
    }
    const roman = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    c.fillStyle = '#16120f';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold ' + r * 0.17 + 'px Georgia, serif';
    roman.forEach((s, i) => {
      if (i === 6) return; // tempat dial detik kecil
      const a = i / 12 * Math.PI * 2;
      c.save();
      c.translate(Math.sin(a) * r * 0.66, -Math.cos(a) * r * 0.66);
      c.rotate(a);
      c.fillText(s, 0, 0);
      c.restore();
    });
    // Dial detik kecil di posisi jam 6.
    c.lineWidth = 2.5;
    c.beginPath(); c.arc(0, r * 0.45, r * 0.19, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      c.beginPath();
      c.moveTo(Math.sin(a) * r * 0.15, r * 0.45 - Math.cos(a) * r * 0.15);
      c.lineTo(Math.sin(a) * r * 0.19, r * 0.45 - Math.cos(a) * r * 0.19);
      c.stroke();
    }
    c.font = 'italic ' + r * 0.075 + 'px Georgia, serif';
    c.fillText('Copper Valley Watch Co.', 0, -r * 0.34);
    c.font = r * 0.06 + 'px Georgia, serif';
    c.fillText('RAILROAD GRADE · 17 JEWELS', 0, -r * 0.25);
  });
}

function engravingTexture() {
  return texture(1024, 1024, (c, w) => {
    const r = w / 2;
    const g = c.createRadialGradient(r * 0.8, r * 0.7, r * 0.1, r, r, r);
    g.addColorStop(0, '#f3d58e');
    g.addColorStop(0.6, '#d7a752');
    g.addColorStop(1, '#a4772f');
    c.fillStyle = g;
    c.fillRect(0, 0, w, w);
    // Bekas sikat halus.
    const rand = rng(4417);
    c.globalAlpha = 0.18;
    for (let i = 0; i < 900; i++) {
      c.strokeStyle = rand() < 0.5 ? '#fff4cf' : '#8a6326';
      c.lineWidth = 1;
      const y = rand() * w;
      c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + (rand() - 0.5) * 6); c.stroke();
    }
    c.globalAlpha = 1;
    c.translate(r, r);
    c.strokeStyle = 'rgba(92,60,20,0.8)';
    c.lineWidth = 4;
    c.beginPath(); c.arc(0, 0, r * 0.86, 0, Math.PI * 2); c.stroke();
    // Ukiran tangan: N pertama terbalik (И), N kedua benar. Goresan gelap + kilap di tepi.
    c.font = 'bold ' + r * 0.62 + 'px Georgia, "Times New Roman", serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const letter = (x: number, mirror: boolean) => {
      c.save();
      c.translate(x, r * 0.02);
      if (mirror) c.scale(-1, 1);
      c.fillStyle = 'rgba(255,236,180,0.55)';
      c.fillText('N', 3, 3);
      c.fillStyle = '#4a3110';
      c.fillText('N', 0, 0);
      c.restore();
    };
    letter(-r * 0.3, true);
    letter(r * 0.3, false);
  });
}

function guillocheTexture() {
  return texture(512, 512, (c, w) => {
    const r = w / 2;
    c.fillStyle = '#d4a24a';
    c.fillRect(0, 0, w, w);
    c.translate(r, r);
    c.strokeStyle = 'rgba(120,80,25,0.55)';
    c.lineWidth = 1.2;
    for (let k = 0; k < 36; k++) {
      c.beginPath();
      for (let i = 0; i <= 200; i++) {
        const a = i / 200 * Math.PI * 2;
        const rr = r * (0.3 + k * 0.018) + 4 * Math.sin(a * 24);
        c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      c.stroke();
    }
    c.fillStyle = '#e6be6a';
    c.beginPath(); c.arc(0, 0, r * 0.26, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(110,72,20,0.7)';
    c.lineWidth = 3;
    c.stroke();
  });
}

export function pocketWatch(): PocketWatch {
  const R = WATCH_R;
  const group = new THREE.Group();
  group.name = 'Billy · pocket watch';
  const gold = GOLD(), dark = GOLD_DARK();
  // Badan + punggung kotak (cembung), bibir bezel.
  mesh(group, lathe([[0, -0.0068], [0.008, -0.0066], [0.016, -0.006], [0.021, -0.0048], [0.0238, -0.003],
    [0.0249, -0.0012], [0.025, 0.0016], [0.0244, 0.0031], [0.0232, 0.0038], [0.0222, 0.0038], [0.022, 0.0031]], 64), gold);
  mesh(group, new THREE.TorusGeometry(0.0243, 0.0006, 8, 64).rotateX(Math.PI / 2), dark, [0, 0.0003, 0]);
  // Muka enamel, jarum, kaca.
  const dial = mesh(group, new THREE.CircleGeometry(R * 0.89, 64).rotateX(-Math.PI / 2),
    std(0xffffff, 0.35, 0, { map: dialTexture() }), [0, 0.0031, 0]);
  dial.castShadow = false;
  const hand = (len: number, width: number, y: number, color = 0x0d0c10) => {
    const pivot = new THREE.Group();
    pivot.position.y = y;
    const g = new THREE.BoxGeometry(width, 0.0003, len + 0.003);
    g.translate(0, 0, -len / 2 + 0.0015);
    mesh(pivot, g, std(color, 0.4, 0.5));
    return pivot;
  };
  const hourHand = hand(0.0105, 0.0011, 0.0034), minuteHand = hand(0.0168, 0.0008, 0.0037);
  const secondHand = hand(0.0042, 0.0003, 0.0034, 0x0d0c10);
  secondHand.position.z = R * 0.89 * 0.45;
  group.add(hourHand, minuteHand, secondHand);
  mesh(group, new THREE.CylinderGeometry(0.0009, 0.0009, 0.001, 16), gold, [0, 0.0039, 0]);
  // Kaca kubah rendah: naik ±1 mm dari tepi bezel (y 0.0038) agar tutup tetap bisa mengatup.
  const dome = 0.277, theta = 0.085;
  const glass = mesh(group, new THREE.SphereGeometry(dome, 64, 6, 0, Math.PI * 2, 0, theta),
    std(0xffffff, 0.04, 0, { transparent: true, opacity: 0.12, depthWrite: false }), [0, 0.0038 - dome * Math.cos(theta), 0]);
  glass.castShadow = false;
  glass.name = 'Watch crystal';
  // Pendant di jam 3: leher, mahkota bergerigi, cincin busur untuk rantai.
  mesh(group, new THREE.CylinderGeometry(0.0034, 0.004, 0.0045, 24).rotateZ(-Math.PI / 2), gold, [R + 0.0018, 0, 0]);
  const crown = mesh(group, new THREE.CylinderGeometry(0.0043, 0.0043, 0.0042, 28).rotateZ(-Math.PI / 2), dark, [R + 0.0062, 0, 0]);
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * Math.PI * 2;
    mesh(crown, new THREE.BoxGeometry(0.0042, 0.0005, 0.0005), gold, [0, Math.cos(a) * 0.0044, Math.sin(a) * 0.0044]).rotation.x = a;
  }
  const bow = new THREE.Group();
  bow.position.set(R + 0.0158, 0, 0);
  group.add(bow);
  mesh(group, new THREE.TorusGeometry(0.0075, 0.0011, 10, 40, Math.PI * 1.55).rotateX(Math.PI / 2).rotateY(Math.PI * 0.72), gold, [R + 0.0098, 0, 0]);
  // Tutup depan: kubah tipis berukir mesin di luar, ukiran И N di dalam.
  const hinge = new THREE.Group();
  hinge.position.set(-R, 0.004, 0);
  group.add(hinge);
  const lid = new THREE.Group();
  lid.position.x = R;
  hinge.add(lid);
  mesh(lid, lathe([[0.022, 0], [0.0245, 0.0004], [0.0249, 0.0016], [0.0236, 0.0032], [0.018, 0.0046], [0.009, 0.0053], [0, 0.0055]], 64), gold);
  const outer = mesh(lid, new THREE.CircleGeometry(0.0172, 48).rotateX(-Math.PI / 2), std(0xffffff, 0.3, 0.85, { map: guillocheTexture() }), [0, 0.00565, 0]);
  outer.castShadow = false;
  const engraved = std(0xffffff, 0.32, 0.8, { map: engravingTexture() });
  const inside = mesh(lid, new THREE.CircleGeometry(0.0228, 64).rotateX(Math.PI / 2), engraved, [0, 0.0009, 0], 'Watch lid engraving');
  inside.castShadow = false;
  // Saat tutup terbuka ke kiri dan muka jam tegak bagi pemegangnya, ukiran harus terbaca "И N".
  engraved.map!.center.set(0.5, 0.5);
  engraved.map!.rotation = Math.PI;
  for (const z of [-0.004, 0, 0.004]) mesh(hinge, new THREE.CylinderGeometry(0.0011, 0.0011, 0.0036, 12).rotateX(Math.PI / 2), dark, [0, -0.0004, z]);
  mesh(lid, new THREE.BoxGeometry(0.0022, 0.0014, 0.0034), dark, [2 * R + 0.0006, 0.0006, 0]);

  return {
    group, bow, glint: glass,
    open(k) {
      const e = Math.min(1, Math.max(0, k));
      hinge.rotation.z = e * 2.88;
    },
    setTime(h, m, s) {
      hourHand.rotation.y = -((h % 12) + m / 60) / 12 * Math.PI * 2;
      minuteHand.rotation.y = -(m + s / 60) / 60 * Math.PI * 2;
      secondHand.rotation.y = -Math.floor(s) / 60 * Math.PI * 2;
    },
  };
}

/** Rantai jam: mata rantai oval bergantian, digelar di sepanjang kurva melengkung antara dua titik. */
export function watchChain(links = 34) {
  const group = new THREE.Group();
  group.name = 'Billy · watch chain';
  const gold = GOLD();
  const geo = new THREE.TorusGeometry(0.0034, 0.0007, 6, 14);
  geo.scale(1.35, 1, 1);
  const items = Array.from({ length: links }, () => mesh(group, geo, gold));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3(), mid = new THREE.Vector3();
  const axisX = new THREE.Vector3(1, 0, 0), dir = new THREE.Vector3(), twist = new THREE.Quaternion();
  return {
    group,
    /** Gelar rantai dari `from` ke `to` (ruang induk), melengkung turun sebesar `sag` meter. */
    lay(from: THREE.Vector3, to: THREE.Vector3, sag = 0.03) {
      a.copy(from); b.copy(to);
      mid.copy(a).lerp(b, 0.5).y -= sag;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      items.forEach((m, i) => {
        curve.getPoint(i / (links - 1), p);
        curve.getPoint(Math.min(1, (i + 0.5) / (links - 1)), q);
        dir.copy(q).sub(p);
        if (dir.lengthSq() < 1e-10) dir.set(1, 0, 0);
        dir.normalize();
        m.position.copy(p);
        // Sumbu panjang mata rantai (X) searah rantai; mata berselang diputar 90° pada sumbu itu.
        m.quaternion.setFromUnitVectors(axisX, dir);
        if (i % 2) m.quaternion.premultiply(twist.setFromAxisAngle(dir, Math.PI / 2));
      });
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Kotak makan timah Murphy: 26 × 12 × 16 cm, enamel merah aus, tutup berengsel di belakang,
// gagang kawat, pengait depan. Di balik tutup: slip upah MURPHY — WEST CREW.
// Ruang lokal: alas di y = 0, depan (pengait) ke +Z.
// ─────────────────────────────────────────────────────────────────────────────
export interface LunchPail {
  group: THREE.Group;
  open(k: number): void;
  /** 0 utuh, 1 sudut depan-kiri penyok dan pengait bengkok (sesudah menghantam batu). */
  damage(k: number): void;
  handle: THREE.Object3D;
  lidTop: THREE.Object3D;
}

function enamelTexture(seed: number) {
  return texture(512, 512, (c, w, h) => {
    c.fillStyle = '#a51f1b';
    c.fillRect(0, 0, w, h);
    const rand = rng(seed);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = `rgba(${90 + rand() * 60},${10 + rand() * 20},${10 + rand() * 15},${rand() * 0.18})`;
      c.fillRect(rand() * w, rand() * h, 2 + rand() * 6, 1 + rand() * 3);
    }
    // Cat terkelupas memperlihatkan timah dan karat di tepi.
    for (let i = 0; i < 70; i++) {
      const x = rand() * w, y = rand() < 0.6 ? (rand() < 0.5 ? rand() * 30 : h - rand() * 30) : rand() * h;
      const s = 3 + rand() * 12;
      c.fillStyle = rand() < 0.5 ? 'rgba(150,150,140,0.9)' : 'rgba(110,62,30,0.85)';
      c.beginPath();
      for (let k = 0; k < 7; k++) {
        const a = k / 7 * Math.PI * 2, rr = s * (0.6 + rand() * 0.6);
        c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7);
      }
      c.fill();
    }
  });
}

function slipTexture() {
  return texture(768, 448, (c, w, h) => {
    c.fillStyle = '#efe4c8';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#7b6a4c';
    c.lineWidth = 4;
    c.strokeRect(14, 14, w - 28, h - 28);
    c.fillStyle = '#2c2417';
    c.textAlign = 'center';
    c.font = 'bold 44px Georgia, serif';
    c.fillText('COPPER VALLEY R.R.  ·  WAGES', w / 2, 82);
    c.font = '30px Georgia, serif';
    c.fillText('Silver Cut Loading — Month of August, 1887', w / 2, 132);
    c.textAlign = 'left';
    c.font = 'bold 56px Georgia, serif';
    c.fillText('MURPHY', 60, 236);
    c.font = '40px Georgia, serif';
    c.fillText('WEST CREW', 60, 300);
    c.font = 'italic 34px Georgia, serif';
    c.fillText('26 days  @  $1.75', 60, 370);
    c.textAlign = 'right';
    c.font = 'bold 48px Georgia, serif';
    c.fillText('$45.50', w - 60, 370);
    c.strokeStyle = 'rgba(60,40,20,0.35)';
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(w * 0.55, 236); c.lineTo(w - 60, 240); c.stroke();
  });
}

export function lunchPail(): LunchPail {
  const W = 0.26, H = 0.1, D = 0.16, t = 0.0025;
  const group = new THREE.Group();
  group.name = 'Murphy · lunch pail';
  const enamel = std(0xffffff, 0.48, 0.2, { map: enamelTexture(911) });
  const tin = std(0xa6a8a2, 0.35, 0.8);
  const inner = std(0xb9b7ae, 0.5, 0.6);
  // Badan terbuka: alas + empat dinding (bisa dipenyokkan per verteks).
  const body = new THREE.Group();
  group.add(body);
  const walls: THREE.Mesh[] = [];
  const wall = (w: number, h: number, d: number, pos: V3) => {
    const m = mesh(body, new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.45), enamel, pos);
    walls.push(m);
    return m;
  };
  wall(W, t, D, [0, t / 2, 0]);
  for (const s of [-1, 1]) {
    wall(W, H, t, [0, H / 2, s * (D / 2 - t / 2)]);
    wall(t, H, D, [s * (W / 2 - t / 2), H / 2, 0]);
  }
  mesh(body, new THREE.BoxGeometry(W - 2 * t, 0.001, D - 2 * t), inner, [0, t + 0.0005, 0]);
  // Bibir gulung di tepi atas dan alas.
  for (const y of [H, 0.002]) {
    for (const s of [-1, 1]) {
      walls.push(mesh(body, new THREE.CylinderGeometry(0.0022, 0.0022, W, 10, 8).rotateZ(Math.PI / 2), tin, [0, y, s * D / 2]));
      walls.push(mesh(body, new THREE.CylinderGeometry(0.0022, 0.0022, D, 10, 6).rotateX(Math.PI / 2), tin, [s * W / 2, y, 0]));
    }
  }
  // Isi: bungkusan kain dan cangkir timah.
  mesh(body, new RoundedBoxGeometry(0.15, 0.06, 0.11, 3, 0.02), std(0xd9cfb4, 0.9), [-0.04, 0.034, 0]);
  mesh(body, new THREE.CylinderGeometry(0.03, 0.026, 0.07, 24, 1, true), tin, [0.08, 0.038, 0.01]);
  // Tutup berengsel di sisi belakang (−Z).
  const hinge = new THREE.Group();
  hinge.position.set(0, H + 0.002, -D / 2);
  group.add(hinge);
  const lid = mesh(hinge, new RoundedBoxGeometry(W + 0.006, 0.016, D + 0.006, 3, 0.006), enamel, [0, 0.006, D / 2]);
  lid.name = 'Lunch pail lid';
  const lidTop = new THREE.Group();
  lidTop.position.set(0, 0.0141, D / 2);
  hinge.add(lidTop);
  const slip = mesh(hinge, new THREE.PlaneGeometry(0.2, 0.116).rotateX(Math.PI / 2), std(0xffffff, 0.9, 0, { map: slipTexture(), side: THREE.DoubleSide }), [0, -0.0025, D / 2 + 0.004], 'Murphy pay slip');
  slip.castShadow = false;
  for (const x of [-0.08, 0, 0.08]) mesh(group, new THREE.CylinderGeometry(0.003, 0.003, 0.03, 10).rotateZ(Math.PI / 2), tin, [x, H + 0.002, -D / 2 - 0.002]);
  // Pengait: lidah berengsel di bibir tutup menjepit kancing di dinding depan.
  const hasp = new THREE.Group();
  hasp.position.set(0, 0.002, D + 0.004);
  hinge.add(hasp);
  const tongue = mesh(hasp, new THREE.BoxGeometry(0.03, 0.032, 0.002), tin, [0, -0.016, 0]);
  mesh(hasp, new THREE.CylinderGeometry(0.0025, 0.0025, 0.032, 10).rotateZ(Math.PI / 2), tin, [0, 0, 0]);
  mesh(tongue, new THREE.TorusGeometry(0.006, 0.0014, 8, 20), tin, [0, -0.006, 0.001]);
  mesh(body, new THREE.CylinderGeometry(0.0042, 0.0042, 0.006, 16).rotateX(Math.PI / 2), tin, [0, H - 0.024, D / 2 + 0.003]);
  // Gagang kawat lipat di atas tutup: dua telinga timah, busur rebah di permukaan tutup.
  const handle = new THREE.Group();
  handle.position.set(0, 0.0165, D / 2);
  hinge.add(handle);
  for (const s of [-1, 1]) mesh(hinge, new RoundedBoxGeometry(0.014, 0.006, 0.012, 2, 0.002), tin, [s * 0.05, 0.016, D / 2]);
  mesh(handle, new THREE.TorusGeometry(0.05, 0.0022, 8, 32, Math.PI), tin);
  handle.rotation.x = -Math.PI / 2 + 0.05;
  // Penyok: dorong verteks di sekitar sudut depan-kiri-bawah ke dalam.
  const corner = new THREE.Vector3(-W / 2, 0.01, D / 2), centre = new THREE.Vector3(0, H / 2, 0);
  const base = walls.map(m => (m.geometry.attributes.position.array as Float32Array).slice());
  const v = new THREE.Vector3(), push = corner.clone().sub(centre).normalize();
  let dented = -1;
  return {
    group, handle, lidTop,
    open(k) { hinge.rotation.x = -Math.min(1, Math.max(0, k)) * 1.95; },
    damage(k) {
      const e = Math.min(1, Math.max(0, k));
      if (Math.abs(e - dented) < 1e-3) return;
      dented = e;
      walls.forEach((m, i) => {
        const pos = m.geometry.attributes.position, src = base[i];
        for (let j = 0; j < pos.count; j++) {
          v.set(src[j * 3], src[j * 3 + 1], src[j * 3 + 2]).add(m.position);
          const f = Math.max(0, 1 - v.distanceTo(corner) / 0.07);
          v.addScaledVector(push, -0.014 * e * f * f).sub(m.position);
          pos.setXYZ(j, v.x, v.y, v.z);
        }
        pos.needsUpdate = true;
        m.geometry.computeVertexNormals();
      });
      hasp.rotation.set(0.5 * e, 0, 0.35 * e);
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Kantong upah kanvas, nama regu distensil di atas jahitan melintang, leher diikat tali bersegel timah.
// Alas di y = 0, muka stensil ke +Z.
// ─────────────────────────────────────────────────────────────────────────────
export const CREWS = ['WEST', 'NORTH', 'EAST', 'MILL', 'SOUTH', 'TRACK'] as const;

function canvasBagTexture(crew: string, seed: number) {
  return texture(1024, 512, (c, w, h) => {
    c.fillStyle = '#c5ad80';
    c.fillRect(0, 0, w, h);
    const rand = rng(seed);
    c.globalAlpha = 0.2;
    for (let y = 0; y < h; y += 3) { c.fillStyle = rand() < 0.5 ? '#a98e60' : '#d8c49c'; c.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 3) { c.fillStyle = rand() < 0.5 ? '#a98e60' : '#d8c49c'; c.fillRect(x, 0, 1, h); }
    c.globalAlpha = 1;
    for (let i = 0; i < 40; i++) {
      c.fillStyle = `rgba(90,70,40,${rand() * 0.12})`;
      c.beginPath(); c.ellipse(rand() * w, rand() * h, 20 + rand() * 60, 10 + rand() * 30, rand() * 3, 0, Math.PI * 2); c.fill();
    }
    // Jahitan melintang (v ≈ 0.28) dan stensil nama regu tepat di atasnya, di muka depan (u = 0.5).
    const seamY = h * (1 - 0.28);
    c.strokeStyle = '#6d5532';
    c.lineWidth = 5;
    c.setLineDash([14, 10]);
    c.beginPath(); c.moveTo(0, seamY); c.lineTo(w, seamY); c.stroke();
    c.setLineDash([]);
    c.fillStyle = 'rgba(40,30,22,0.88)';
    c.textAlign = 'center';
    c.font = 'bold 74px "Courier New", monospace';
    c.fillText(crew + ' CREW', w / 2, seamY - 34);
    c.font = 'bold 40px "Courier New", monospace';
    c.fillText('C.V.R.R.  PAY', w / 2, seamY - 112);
  });
}

export function payBag(crew: string, seed = 1) {
  const group = new THREE.Group();
  group.name = 'Pay bag · ' + crew;
  const rand = rng(seed * 7919);
  const geo = lathe([[0, 0], [0.05, 0.003], [0.085, 0.016], [0.1, 0.045], [0.106, 0.09], [0.102, 0.14], [0.088, 0.185],
    [0.06, 0.218], [0.032, 0.236], [0.021, 0.246], [0.024, 0.258], [0.033, 0.274], [0.036, 0.29], [0.024, 0.298], [0, 0.3]], 40, Math.PI);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const a = Math.atan2(v.x, v.z), wob = 1 + 0.035 * Math.sin(a * 5 + seed) * Math.sin(v.y * 40) + (rand() - 0.5) * 0.01;
    pos.setXYZ(i, v.x * wob, v.y, v.z * wob * 0.74);
  }
  geo.computeVertexNormals();
  mesh(group, geo, std(0xffffff, 0.95, 0, { map: canvasBagTexture(crew, seed) }));
  const cord = std(0x6b4b2a, 0.9);
  mesh(group, new THREE.TorusGeometry(0.023, 0.003, 8, 24).rotateX(Math.PI / 2), cord, [0, 0.248, 0]);
  const tail = new THREE.CatmullRomCurve3([new THREE.Vector3(0.02, 0.248, 0.006), new THREE.Vector3(0.04, 0.23, 0.02), new THREE.Vector3(0.046, 0.19, 0.03)]);
  mesh(group, new THREE.TubeGeometry(tail, 10, 0.0022, 6), cord);
  mesh(group, new THREE.CylinderGeometry(0.009, 0.009, 0.004, 18).rotateX(Math.PI / 2), std(0x7d8084, 0.45, 0.7), [0.047, 0.183, 0.032]);
  return group;
}

// ─────────────────────────────────────────────────────────────────────────────
// Apel merah: profil berlekuk, tangkai, guratan kuning, bintik lentisel.
// ─────────────────────────────────────────────────────────────────────────────
export function apple() {
  const group = new THREE.Group();
  group.name = 'Billy · apple';
  const map = texture(512, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#7b1d15'); g.addColorStop(0.5, '#b52a1c'); g.addColorStop(1, '#c9a23a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const rand = rng(77);
    for (let i = 0; i < 160; i++) {
      c.strokeStyle = `rgba(230,180,70,${rand() * 0.25})`;
      c.lineWidth = 2 + rand() * 4;
      const x = rand() * w;
      c.beginPath(); c.moveTo(x, h); c.lineTo(x + (rand() - 0.5) * 20, h * (0.2 + rand() * 0.5)); c.stroke();
    }
    for (let i = 0; i < 400; i++) { c.fillStyle = 'rgba(255,230,170,0.5)'; c.fillRect(rand() * w, rand() * h, 2, 2); }
  });
  const outline = new THREE.CatmullRomCurve3([[0.004, 0.003], [0.02, 0.0], [0.033, 0.012], [0.039, 0.03], [0.037, 0.048],
    [0.028, 0.062], [0.012, 0.064], [0.004, 0.058]].map(([r, y]) => new THREE.Vector3(r, y, 0)));
  mesh(group, lathe(outline.getPoints(28).map(p => [p.x, p.y] as [number, number]), 56), std(0xffffff, 0.38, 0, { map }));
  mesh(group, new THREE.CylinderGeometry(0.0014, 0.002, 0.017, 8), std(0x4b3420, 0.8), [0.001, 0.066, 0]).rotation.z = 0.25;
  return group;
}

// ─────────────────────────────────────────────────────────────────────────────
// Peti kayu yang bisa diangkat/terguling: 62 × 46 × 48 cm, papan berjarak, balok sudut, pegangan tali.
// Alas di y = 0, stensil ke +Z.
// ─────────────────────────────────────────────────────────────────────────────
export function crate(seed = 3) {
  const W = 0.62, H = 0.46, D = 0.48;
  const group = new THREE.Group();
  group.name = 'Loading crate';
  const rand = rng(seed);
  const board = (c: number) => std(new THREE.Color(0xb48a57).multiplyScalar(0.85 + c * 0.25).getHex(), 0.85);
  const stencil = texture(512, 256, (c, w, h) => {
    c.fillStyle = '#b48a57'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(30,22,16,0.85)'; c.textAlign = 'center';
    c.font = 'bold 64px "Courier New", monospace'; c.fillText('C.V.R.R.', w / 2, 96);
    c.font = 'bold 40px "Courier New", monospace'; c.fillText('SILVER CUT', w / 2, 160);
    c.font = 'bold 30px "Courier New", monospace'; c.fillText('THIS SIDE UP', w / 2, 214);
  });
  // Empat dinding: papan horizontal bercelah.
  for (const [axis, len, off] of [['z', W, D / 2], ['z', W, -D / 2], ['x', D, W / 2], ['x', D, -W / 2]] as const) {
    for (let i = 0; i < 4; i++) {
      const y = 0.03 + i * 0.112 + 0.05;
      const geo = axis === 'z' ? new THREE.BoxGeometry(len, 0.1, 0.018) : new THREE.BoxGeometry(0.018, 0.1, len);
      const p: V3 = axis === 'z' ? [0, y, off] : [off, y, 0];
      const front = axis === 'z' && off > 0 && i >= 1 && i <= 2;
      mesh(group, geo, front && i === 2 ? std(0xffffff, 0.85, 0, { map: stencil }) : board(rand()), p);
    }
  }
  mesh(group, new THREE.BoxGeometry(W - 0.02, 0.018, D - 0.02), board(0.4), [0, 0.012, 0]);
  for (let i = 0; i < 5; i++) mesh(group, new THREE.BoxGeometry(W + 0.03, 0.02, D / 5 - 0.008), board(rand()), [0, H + 0.01, -D / 2 + D / 10 + i * D / 5]);
  const batten = std(0x7d5a34, 0.85);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(group, new THREE.BoxGeometry(0.05, H, 0.05), batten, [sx * (W / 2 + 0.005), H / 2, sz * (D / 2 + 0.005)]);
  for (const sz of [-1, 1]) mesh(group, new THREE.BoxGeometry(W + 0.04, 0.05, 0.025), batten, [0, H - 0.04, sz * (D / 2 + 0.015)]);
  const rope = std(0x8a7350, 0.95);
  for (const sx of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(sx * (W / 2 + 0.012), 0.33, -0.09), new THREE.Vector3(sx * (W / 2 + 0.04), 0.3, 0),
      new THREE.Vector3(sx * (W / 2 + 0.012), 0.33, 0.09)]);
    mesh(group, new THREE.TubeGeometry(curve, 12, 0.008, 8), rope);
  }
  return { group, W, H, D };
}

/** Batu setengah terbenam (tempat kotak makan menghantam). */
export function stone(seed = 5) {
  const geo = new THREE.IcosahedronGeometry(1, 3);
  const rand = rng(seed), pos = geo.attributes.position, v = new THREE.Vector3();
  const bumps = Array.from({ length: 6 }, () => new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize());
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    let r = 1;
    for (const b of bumps) r += 0.12 * Math.max(0, v.dot(b)) ** 3;
    r -= 0.18 * Math.max(0, v.y - 0.55);
    pos.setXYZ(i, v.x * r * 0.2, v.y * r * 0.12, v.z * r * 0.16);
  }
  geo.computeVertexNormals();
  const map = texture(256, 256, (c, w, h) => {
    c.fillStyle = '#8a8478'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) { c.fillStyle = `rgba(${rand() < 0.5 ? 60 : 170},${rand() < 0.5 ? 58 : 165},${rand() < 0.5 ? 52 : 150},${rand() * 0.3})`; c.fillRect(rand() * w, rand() * h, 3, 3); }
  });
  const group = new THREE.Group();
  group.name = 'Silver Cut · stone';
  mesh(group, geo, std(0xffffff, 0.92, 0, { map }), [0, 0.03, 0]);
  return group;
}
