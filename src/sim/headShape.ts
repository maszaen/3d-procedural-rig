import * as THREE from 'three';

/** Kontur yang sama untuk tengkorak, permukaan wajah, dan rambut pada jarak berbeda dari kulit. */
export function shapeHead(geometry: THREE.BufferGeometry) {
  const points = geometry.getAttribute('position');
  const direction = new THREE.Vector3();
  for (let i = 0; i < points.count; i++) {
    direction.fromBufferAttribute(points, i);
    const radius = direction.length();
    if (radius === 0) continue;
    const { x, y, z } = direction.divideScalar(radius);
    const jaw = THREE.MathUtils.smoothstep(-y, 0.05, 0.91);
    const back = THREE.MathUtils.smoothstep(-z, 0, 0.95);
    const nape = THREE.MathUtils.smoothstep(-y, -0.15, 0.8);
    const temple = Math.max(0, Math.abs(x) - 0.55);
    const forehead = Math.max(0, z - 0.65);

    // Ratakan pelipis. Rahang lebih sempit di bawah tulang pipi.
    const width = (Math.abs(x) - 0.61 * temple ** 2) * (1 - 0.13 * jaw);
    // Sebarkan volume belakang sampai ke tengkuk. Dorongan dagu berkurang ke arah belakang rahang.
    const height = y + 0.032 * back;
    const occiput = back * (0.06 + 0.016 * nape);
    const chin = 0.16 * jaw * (1 - 0.65 * back);
    const depth = z - 0.64 * forehead ** 2 - occiput - 0.05 * Math.max(0, y) + chin;
    points.setXYZ(i, Math.sign(x) * width * radius, height * radius, depth * radius);
  }
  geometry.computeVertexNormals();
}

/** Satu daun telinga dalam satuan radius kepala. Pasangannya dicerminkan pada sumbu X. */
export function makeEarGeometry() {
  const geometry = new THREE.SphereGeometry(1, 48, 36);
  const points = geometry.getAttribute('position');
  const colors = new Float32Array(points.count * 3);
  const skin = new THREE.Color(0xffdec3);
  const warm = new THREE.Color(0xb97c69);
  const color = new THREE.Color();
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
    const outside = THREE.MathUtils.smoothstep(x, 0.12, 0.72);
    const hollow = outside * Math.exp(-((y - 0.08) ** 2 / 0.26 + (z - 0.03) ** 2 / 0.30));
    // Satu lipatan terbuka di sisi atas-belakang cekungan.
    const rim = Math.hypot((z - 0.06) / 0.58, (y - 0.06) / 0.64);
    const crease = outside * Math.exp(-(((rim - 0.85) / 0.16) ** 2)) * THREE.MathUtils.smoothstep(y - z, -0.10, 0.34);
    points.setXYZ(i,
      0.838 + 0.148 * x + 0.042 * y - 0.057 * hollow - 0.011 * crease,
      -0.269 + 0.204 * y,
      0.072 + 0.143 * z * (1 + 0.15 * y) - 0.034 * y,
    );
    color.copy(skin).lerp(warm, 0.42 * hollow + 0.68 * crease);
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
