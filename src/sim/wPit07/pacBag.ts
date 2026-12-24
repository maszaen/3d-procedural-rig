import * as T from 'three';
import { rng } from './kit';
import { painted } from './pacTailor';
import { FILM_FONT } from '../../graphics/font';

// Both hands pinch the same long seam. The opening is narrower than the base.
export const topRight = new T.Vector3(-.108, 0, 0);
export const bottomRight = new T.Vector3(-.154, -.407, 0);
// The opposite corner is free to drop, forming the low side of the mouth.
export const spout = new T.Vector3(.085, -.002, -.034);

function weave() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#eee6cc';
  ctx.fillRect(0, 0, 1024, 512);
  for (let x = 0; x < 1024; x += 4) {
    ctx.fillStyle = 'rgba(92,68,29,.065)';
    ctx.fillRect(x, 0, 1, 512);
    ctx.fillRect(0, x, 1024, 1);
  }
  for (const y of [32, 460]) {
    ctx.fillStyle = '#bf974c';
    ctx.fillRect(0, y, 1024, 12);
    ctx.fillStyle = '#686c5f';
    ctx.fillRect(0, y + 17, 1024, 3);
  }
  for (const x of [256, 768]) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#253938';
    ctx.font = `700 104px ${FILM_FONT}`;
    ctx.fillText('PAC', x, 235);
    ctx.fillRect(x - 111, 250, 222, 4);
    ctx.font = `700 15px ${FILM_FONT}`;
    ctx.fillText('POLY ALUMINIUM CHLORIDE', x, 283);
    ctx.font = `700 31px ${FILM_FONT}`;
    ctx.fillText('25 kg', x, 356);
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Open, woven sack. The seam at the base and the pinched lip are fixed to
// the grip points. The filled middle sags toward gravity as the bag turns.
export function makeSack() {
  const sack = new T.Group();
  sack.name = 'Karung PAC di tangan';
  const rows = 36, sides = 64;
  const fabric = new T.PlaneGeometry(1, 1, sides, rows);
  const pos = fabric.attributes.position as T.BufferAttribute;
  pos.setUsage(T.DynamicDrawUsage);
  const cloth = new T.Mesh(fabric, new T.MeshStandardMaterial({
    map: weave(), side: T.DoubleSide, roughness: .86,
  }));
  cloth.castShadow = cloth.receiveShadow = true;
  cloth.frustumCulled = false;
  sack.add(cloth);
  const seam = new T.MeshStandardMaterial({ color: 0xd7c6a2, roughness: .86 });
  const bottom = new T.Mesh(new T.CapsuleGeometry(.008, .302, 4, 8), seam);
  bottom.position.y = bottomRight.y;
  bottom.rotation.z = Math.PI / 2;
  sack.add(bottom);

  const opening: T.Vector3[] = [];
  const shape: number[][] = [];
  for (let i = 0; i <= rows; i++) {
    const v = i / rows, belly = Math.sin(v * Math.PI);
    const width = -T.MathUtils.lerp(topRight.x, bottomRight.x, v) + .052 * Math.pow(belly, .6);
    const thickness = .056 * (1-v) + .073 * Math.pow(belly, .66);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides - .25) * 2 * Math.PI;
      const s = Math.sin(a), c = Math.cos(a);
      const crease = .004 * Math.sin(a * 11 + v * 7) + .003 * Math.cos(a * 9 - v * 18)
        + .004 * Math.sin(a * 6 + 32 * v + 3 * s);
      const fold = (belly + .55 * (1-v) * c*c) * crease;
      const x = (width + fold) * Math.sign(s) * Math.pow(Math.abs(s), .76);
      const y = v * bottomRight.y + .008 * Math.sin(a * 5) * c * (1-v) + fold * .9;
      const z = c * (thickness + fold) * (1 - .21 * Math.pow(s, 8));
      shape.push([x, y, z, belly, v]);
      if (!i && j !== sides) opening.push(new T.Vector3(x, y, z));
    }
  }
  const roll = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(opening, true), 96, .005, 8, true), seam);
  sack.add(roll);
  const contents = new T.Group();
  sack.add(contents);
  const mound = new T.Mesh(new T.SphereGeometry(1, 32, 14),
    new T.MeshStandardMaterial({ color: 0xecc344, roughness: 1 }));
  mound.scale.set(.101, .028, .052);
  contents.add(mound);
  const granules = new T.InstancedMesh(new T.IcosahedronGeometry(.0038), mound.material, 220);
  const rnd = rng(124), grain = new T.Object3D();
  for (let i = 0; i < granules.count; i++) {
    const d = Math.sqrt(rnd()), a = rnd() * 2 * Math.PI;
    grain.position.set(.098 * d * Math.sin(a), .028 * Math.sqrt(1-d*d), .051 * d * Math.cos(a));
    grain.scale.setScalar(.35 + rnd() * .94);
    grain.updateMatrix();
    granules.setMatrixAt(i, grain.matrix);
  }
  contents.add(granules);
  function deform(tip: number, empty: number, t: number) {
    contents.position.set(.005 * tip, -.062 + .049 * tip, -.006 * tip);
    contents.rotation.x = .18 * tip;
    for (let i = 0; i < shape.length; i++) {
      const [x, y, z, w, v] = shape[i];
      const sag = w * tip;
      const wrinkle = empty * w * .009 * Math.sin(39 * v + x * 14 + .33 * Math.sin(5 * t));
      pos.setXYZ(i, x * (1 + empty * w * .034) + .012 * sag, y + wrinkle,
        z * (1 - .46 * empty * w) - sag * (.018 + .006 * Math.sin(t * 3 - v * 7)) + wrinkle);
    }
    pos.needsUpdate = true;
    fabric.computeVertexNormals();
  }
  deform(0, 0, 0);
  return { sack, deform };
}

// Two cupped gloves, including the opposing thumb and the curled pads that
// close round the two seams. All grip geometry is in sack coordinates.
export function glove(sack: T.Group, left: boolean) {
  const hand = new T.Group();
  hand.name = left ? 'Genggaman kiri • kanan atas' : 'Genggaman kanan • kanan bawah';
  const end = left ? 1 : -1;
  hand.position.copy(left ? topRight : bottomRight);
  hand.rotation.z = left ? -.39 : .39;
  sack.add(hand);
  const grip = painted(256,128,c => {
    c.fillStyle='#33414b'; c.fillRect(0,0,256,128);
    c.fillStyle='#1f2c34';
    for(let y=0;y<16;y++)for(let x=0;x<32;x++){
      c.beginPath(); c.arc(x*8+4*(y%2),y*8,2.75,0,Math.PI*2); c.fill();
    }
  });
  const rubber = new T.MeshStandardMaterial({ map:grip, bumpMap:grip, bumpScale:.0002, roughness:.69 });
  const fabric = new T.MeshStandardMaterial({ color:0x586c76, bumpMap:grip, bumpScale:.00016, roughness:.86 });
  const ball = new T.SphereGeometry(1, 14, 10);
  function pad(x: number, y: number, z: number, w: number, h: number, d: number, m = rubber) {
    const part = new T.Mesh(ball, m);
    part.position.set(-x, end * y, z);
    part.scale.set(w, h, d);
    part.castShadow = true;
    hand.add(part);
    return part;
  }
  pad(.008, 0, -.012, .04, .044, .032, fabric);
  pad(-.019, -.011, -.024, .017, .04, .016).rotation.z = .7 * end;
  for (let i = 0; i < 4; i++) {
    const y = .024 - .016 * i, length = .029 - .002 * Math.abs(i - 1);
    pad(.022, y, .009, .018, .0105, .024, fabric);
    pad(-.001, y, .028, length, .0098, .011).rotation.y = .19;
  }
}
