// Tiruan kecil halaman untuk uji di Node: kanvas menerima semua gambar tanpa menggambar apa pun.
const blank = () => new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'width' || k === 'height' ? 64 : k === 'data' ? new Uint8ClampedArray(64 * 64 * 4) : k === 'then' ? undefined : k in t ? t[k] : blank()),
  set: () => true,
  apply: () => blank(),
  construct: () => blank(),
});
globalThis.document ??= { createElement: blank, createElementNS: blank, fonts: { ready: Promise.resolve(), load: async () => [], add() {} }, addEventListener() {}, body: blank() };
globalThis.Image ??= class { addEventListener() {} };
globalThis.Path2D ??= class { moveTo() {} lineTo() {} bezierCurveTo() {} quadraticCurveTo() {} arc() {} ellipse() {} closePath() {} addPath() {} rect() {} };
globalThis.FontFace ??= class { load() { return Promise.resolve(this); } };
// Kanvas kosong tidak punya tekstur: peringatan three.js tentang itu tidak ada artinya di sini.
const warn = console.warn;
console.warn = (...a) => (String(a[0]).startsWith('THREE.Material: parameter') ? undefined : warn(...a));
