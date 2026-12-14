/** Jalur tanah. Garis tengah dipakai bersama oleh pemahat medan, patok dan jejak roda. */
import * as THREE from 'three';

export function lane(width: number, ...points: [number, number][]) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  curve.arcLengthDivisions = points.length * 28;
  const length = curve.getLength();
  const samples = curve.getSpacedPoints(Math.ceil(length / 0.6));
  const line = samples.map(({ x, z }, i) => {
    const a = samples[Math.max(0, i - 1)], b = samples[Math.min(samples.length - 1, i + 1)];
    const ds = a.distanceTo(b);
    return { x, z, dx: (a.z - b.z) / ds, dz: (b.x - a.x) / ds, s: length * i / (samples.length - 1) };
  });
  return { width, line, length };
}

export function addTrails(group: THREE.Group, map: THREE.Texture, paths: (ReturnType<typeof lane> & { overgrown?: boolean })[],
  height: (x: number, z: number) => number = () => 0) {
  const xyz: number[] = [], uv: number[] = [], rgba: number[] = [], idx: number[] = [];
  const cols = 12;
  paths.forEach(({ width, line, length, overgrown }, path) => {
    line.forEach(({ x, z, dx, dz, s }, row) => {
      for (let j = 0; j <= cols; j++) {
        const v = 2 * j / cols - 1;
        const ragged = Math.sin(s * 0.73 + x) + Math.sin(z * 2.87 + v * 5.4);
        const off = width * 0.5 * v * (1 + 0.065 * Math.sin(s / 4) + 0.077 * v ** 4 * ragged);
        const px = x + dx * off, pz = z + dz * off;
        const k = xyz.length / 3;
        xyz.push(px, height(px, pz) + 0.035 + (path % 6) * 0.003, pz);
        uv.push(s / 5.5, j / cols);
        const shade = 0.92 + 0.09 * Math.sin(x / 7 + z / 5) - v ** 4 * 0.24;
        const edge = Math.min(1, (1 - Math.abs(v)) * 3, s, length - s);
        if (overgrown) {
          // Jejak samar di rumput, tanpa garis roda terang di jalan sepi.
          const wear = .30 + .092 * Math.sin(s*.28 + v) + .041 * ragged;
          rgba.push(shade*.29, shade*.76, shade*.38, edge * wear * (1 - v*v));
        } else rgba.push(shade, shade, shade, edge * 0.99);
        if (j && row) idx.push(k - cols - 2, k, k - 1, k - cols - 2, k - cols - 1, k);
      }
    });
  });
  const geo = new THREE.BufferGeometry();
  geo.setIndex(idx);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4));
  geo.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ map, roughness: 1, vertexColors: true, transparent: true,
    side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  group.add(mesh);
}
