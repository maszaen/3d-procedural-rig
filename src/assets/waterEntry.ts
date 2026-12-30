import * as T from 'three';
import { mulberry32, smoothstep } from '../sim/mathx';

/** Masuk air dengan kaki. Waktu absolut dalam detik, posisi dan kecepatan dalam satuan SI. */
export function waterEntry(at: T.Vector3, velocity: T.Vector3, seed = 31) {
  const group = new T.Group(),
    rand = mulberry32(seed);
  group.name = 'Water entry';
  group.position.copy(at);
  const v = Math.max(0, -velocity.y),
    tau = 2 * Math.PI;
  const drift = velocity.clone().setY(0);
  const normal = new T.Vector3(0, 1, 0);
  // Lembaran tipis yang terangkat dari kawah, menipis dan terurai di ujung.
  function ring(columns: number, rows: number, order: number) {
    const data = new T.BufferGeometry(),
      pos = new T.BufferAttribute(new Float32Array(3 * columns * (rows + 1)), 3);
    const color = new T.BufferAttribute(new Float32Array(4 * columns * (rows + 1)), 4);
    data.setAttribute('position', pos);
    data.setAttribute('color', color);
    const idx: number[] = [];
    for (let i = 0; i < columns; i++)
      for (let j = 0; j < rows; j++) {
        const a = i * (rows + 1) + j,
          b = ((i + 1) % columns) * (rows + 1) + j;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    data.setIndex(idx);
    const material = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true, transparent: true, depthWrite: false });
    material.forceSinglePass = true;
    const mesh = new T.Mesh(data, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    group.add(mesh);
    const point = (i: number, j: number, r: number, y: number, tint: T.Color, alpha: number, offset: number) => {
      const a = (i * tau) / columns,
        k = i * (rows + 1) + j;
      pos.setXYZ(k, r * Math.cos(a) + drift.x * offset, y, r * Math.sin(a) + drift.z * offset);
      color.setXYZW(k, tint.r, tint.g, tint.b, Math.max(0, Math.min(1, alpha)));
    };
    return (fn: (a: number, i: number, set: typeof point) => void) => {
      for (let i = 0; i < columns; i++) fn((tau * i) / columns, i, point);
      pos.needsUpdate = color.needsUpdate = true;
    };
  }
  const deep = new T.Color(0x145365),
    light = new T.Color(0x91d5dd),
    white = new T.Color(0xf1ffff),
    tint = new T.Color();
  const sheets = [ring(192, 10, 4), ring(192, 10, 5)];
  const waves = [ring(160, 8, 1), ring(160, 8, 2), ring(160, 8, 3)];
  const jets = Array.from({ length: 25 }, () => ({ a: rand() * tau, width: 0.025 + 0.15 * rand(), h: rand() ** 2 }));
  // Tetesan yang lebih kecil lebih cepat kehilangan laju. Arah sumbu panjang mengikuti kecepatan.
  const drops = Array.from({ length: 1150 }, (_, i) => {
    const a = rand() * tau,
      s = Math.sin(a),
      c = Math.cos(a);
    const delay = rand() ** 1.6 * 0.235 + (i % 3 === 0 ? 0.044 : 0),
      fine = i % 4 !== 0;
    const size = fine ? 0.002 + rand() ** 2 * 0.006 : 0.006 + 0.009 * rand() ** 2;
    const up = v * (0.14 + 0.5 * rand() ** 2) * (0.83 + 0.17 * Math.sin(11 * a + 1.5));
    const speed = v * (0.079 + 0.285 * rand() ** 1.5);
    const radial = 0.086 + delay * 1.22;
    const start = new T.Vector3(c * radial, 0.015, s * radial).addScaledVector(drift, delay * 0.57);
    const launch = new T.Vector3(c * speed, up, s * speed).addScaledVector(drift, 0.13 + 0.38 * rand());
    return { delay, size, start, launch, k: 0.15 + 0.004 / size, brightness: rand() };
  });
  const spray = new T.InstancedMesh(
    new T.SphereGeometry(1, 5, 4),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.83, depthWrite: false }),
    drops.length
  );
  spray.renderOrder = 6;
  spray.frustumCulled = false;
  spray.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(spray);
  const pose = new T.Object3D(),
    speed = new T.Vector3();
  function update(t: number) {
    group.visible = t > 0 && t < 1.8;
    if (!group.visible) return;
    const fade = 1 - smoothstep(0.55, 1.8, t);
    waves.forEach((draw, k) =>
      draw((a, i, set) => {
        const u = Math.max(0, t - 0.075 * k),
          radius = 0.09 + (2.75 - 0.36 * k) * u + 0.009 * Math.sin(21 * a + 3 * t) + 0.014 * Math.sin(7 * a);
        const width = 0.036 + 0.063 * Math.sqrt(u);
        for (let j = 0; j <= 8; j++) {
          const w = (j - 4) / 4,
            crest = Math.exp(-13 * w * w);
          const glint = 0.5 + 0.27 * Math.sin(16 * a + k) + 0.16 * Math.sin(35 * a - t * 13) + 0.07 * Math.cos(63 * a);
          const alpha = (1 - w * w) * (0.45 + 0.53 * glint) * smoothstep(0, 0.06, u) * fade;
          set(
            i,
            j,
            radius + w * width,
            0.006 + crest * 0.036 * Math.exp(-u * 2),
            tint.copy(deep).lerp(white, crest * (0.32 + 0.61 * glint)),
            alpha,
            u * 0.16
          );
        }
      })
    );
    sheets.forEach((draw, k) =>
      draw((a, i, set) => {
        const u = Math.max(0, t - k * 0.092),
          r = 0.104 + u * (1.5 - k * 0.41);
        const crest = jets.reduce((sum, jet) => sum + jet.h * Math.exp((Math.cos(a - jet.a) - 1) / jet.width ** 2), 0);
        const noise =
          0.54 + 0.19 * Math.sin(9 * a + 1) + 0.11 * Math.cos(19 * a - 6 * u) + 0.12 * Math.sin(45 * a) + 0.05 * Math.cos(73 * a + 9 * u);
        const vy = v * (0.09 + 0.16 * noise + 0.18 * Math.min(1.35, crest) + 0.025 * k);
        const h = Math.max(0, u * (vy - 4.905 * u));
        const envelope = smoothstep(0, 0.024, u) * (1 - smoothstep(0.29, 0.64, u));
        for (let j = 0; j <= 10; j++) {
          const y = j / 10,
            wave = 0.5 + 0.5 * Math.sin(23 * a + y * 6 + 14 * u);
          const rad = r * (0.44 + y * 0.64 + 0.11 * noise + 0.074 * Math.sin(13 * a + y * 2)) + 0.018 * Math.cos(62 * a);
          const alpha = envelope * (0.34 + 0.49 * noise + 0.12 * wave) * (1 - y ** 5) * (0.38 + 0.62 * smoothstep(0, 0.11, h));
          tint
            .copy(deep)
            .lerp(light, 0.36 + 0.39 * noise)
            .lerp(white, 0.17 + 0.68 * y ** 3 + 0.12 * wave);
          set(i, j, rad, 0.009 + h * y * (0.96 + 0.04 * wave), tint, alpha, t * 0.44);
        }
      })
    );
    let count = 0;
    for (const d of drops) {
      const u = t - d.delay;
      if (u <= 0) continue;
      // Solusi analitik untuk dv/dt = -k v - g.
      const e = Math.exp(-d.k * u),
        distance = (1 - e) / d.k;
      pose.position.copy(d.start).addScaledVector(d.launch, distance);
      pose.position.y -= (9.81 * (u - distance)) / d.k;
      if (pose.position.y < 0) continue;
      speed.copy(d.launch).multiplyScalar(e);
      speed.y -= 9.81 * distance;
      const size = d.size * Math.min(1, u * 95) * fade;
      pose.scale.set(size, size + speed.length() * 0.004, size);
      pose.quaternion.setFromUnitVectors(normal, speed.normalize());
      pose.updateMatrix();
      spray.setMatrixAt(count, pose.matrix);
      spray.setColorAt(count++, tint.copy(light).lerp(white, d.brightness));
    }
    spray.count = count;
    spray.instanceMatrix.needsUpdate = true;
    if (spray.instanceColor) spray.instanceColor.needsUpdate = true;
  }
  update(0);
  return { group, update };
}
