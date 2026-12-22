import * as T from 'three';
import { DIM } from '../dims';
import { smileCorner } from '../faceView';
import { shapeHead } from '../headShape';
import type { StickmanView } from '../view';

// Paired contours in the reference's pixel coordinates, measured from
// the centre seam. Each section rounds over from one contour to the other.
function contours() {
  const rows: [T.Vector2, T.Vector2][] = [];
  const curve = (v: number[]) => new T.CubicBezierCurve(
    new T.Vector2(v[0], v[1]), new T.Vector2(v[2], v[3]),
    new T.Vector2(v[4], v[5]), new T.Vector2(v[6], v[7]),
  );
  function span(n: number, upper: number[], lower: number[]) {
    const a = curve(upper), b = curve(lower);
    for (let j = rows.length ? 1 : 0; j <= n; j++) rows.push([a.getPoint(j / n), b.getPoint(j / n)]);
  }
  span(8, [0,54, 6,48, 12,46, 21,46], [0,81, 7,87, 14,91, 21,94]);
  span(16, [21,46, 45,46, 58,82, 79,82], [21,94, 40,103, 56,107, 75,104]);
  span(8, [79,82, 87,82, 93,77, 93,70], [75,104, 92,101, 104,93, 104,74]);
  span(8, [93,70, 93,63, 89,60, 84,60], [104,74, 104,62, 96,53, 87,53]);
  span(8, [84,60, 80,60, 76,65, 79,72], [87,53, 77,53, 69,63, 79,72]);
  return rows;
}

export function pacMustache(view: StickmanView) {
  const rows = contours();
  const half = rows.length - 1, sides = 16;
  const geo = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array((2 * half + 1) * sides * 3), 3);
  positions.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', positions);
  const indices: number[] = [];
  for (let i = 0; i < 2 * half; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + (j + 1) % sides;
      if (i > 0) indices.push(a, a + sides, b);
      if (i < 2 * half - 1) indices.push(b, a + sides, b + sides);
    }
  }
  geo.setIndex(indices);
  const hair = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0x35221a, roughness: .81 }));
  hair.name = 'Kumis koboi • operator PAC';
  hair.scale.setScalar(DIM.headR / 100);
  hair.userData.noChunk = true;
  view.headGroup.add(hair);

  const rest = smileCorner(0);
  const point = new T.Vector2();
  let last = -1;
  function pose(lift: number) {
    if (last === lift) return;
    last = lift;
    view.face.setCornerSmile(lift);
    const corner = smileCorner(lift);
    for (let i = -half; i <= half; i++) {
      const t = Math.abs(i) / half, side = i < 0 ? -1 : 1;
      const [a, b] = rows[Math.abs(i)];
      const thickness = Math.min(1, a.distanceTo(b) / 18);
      for (let j = 0; j < sides; j++) {
        const angle = 2 * Math.PI * j / sides;
        point.lerpVectors(a, b, .5 + .5 * Math.cos(angle));
        // Anchor the centre, pull the lower edge up with the lip, and keep
        // a little more clearance at the eyelid as the cheek compresses.
        const pull = i < 0 ? T.MathUtils.smoothstep(point.x, 0, 81) : 0;
        const rise = (rest.y - corner.y) * pull * (.5 + (point.y - 46) / 118);
        const x = side * (.266 * point.x + .15 * (rest.x - corner.x) * pull);
        const y = -(31 + .255 * (point.y - 105) - rise + 6);
        // Invert the face UV projection, then use the skull's own cheek and
        // jaw deformation. Only the tips lift clear of the skin.
        const depth = 1.2 + 1.56 * thickness * Math.sin(angle) + 1.95 * t ** 4;
        const k = 1 + depth / 100;
        positions.setXYZ((i + half) * sides + j, k * x, k * y, k * Math.sqrt(10000 - x*x - y*y));
      }
    }
    shapeHead(geo);
    positions.needsUpdate = true;
    geo.computeBoundingSphere();
  }
  pose(0);
  return pose;
}
