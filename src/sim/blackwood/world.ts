import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CELL } from './marks';
import type { StickmanView } from '../view';
import { box, ease, flat, grain, group, lantern, mat, glow, oval, put, ring, rod, cord } from './props';

// Batch within the same rigid object only. Hinges, grip points and lights
// remain independent and no geometry is merged across map sectors.
function batchParts(parent: T.Group) {
  const batches = new Map<T.Material, T.Mesh[]>();
  for (const mesh of parent.children) {
    if (!(mesh instanceof T.Mesh) || Array.isArray(mesh.material)) continue;
    const batch = batches.get(mesh.material) ?? [];
    batch.push(mesh);
    batches.set(mesh.material, batch);
  }
  for (const [material, parts] of batches) {
    if (parts.length < 2) continue;
    const pieces = parts.map((part) => {
      part.updateMatrix();
      const g = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
      return g.applyMatrix4(part.matrix);
    });
    const geometry = mergeGeometries(pieces);
    for (const g of pieces) g.dispose();
    if (!geometry) continue;
    for (const part of parts) {
      parent.remove(part);
      part.geometry.dispose();
    }
    parent.add(new T.Mesh(geometry, material));
  }
}

function lockInsert(p: T.Group) {
  const iron = grain(0x514942),
    brass = mat(0xc89046, 46, 0xc5ad81),
    wood = grain(0x75422a, true);
  const gate = group(p, -0.92, 0, 0);
  for (let j = 0; j < 5; j++) box(gate, wood, [0.1 + j * 0.2, 1, 0], [0.194, 2.3, 0.083], 0.007);
  for (const y of [0.839, 1.161]) {
    box(gate, iron, [0.485, y, 0.054], [1.01, 0.064, 0.025], 0.008);
    for (let j = 0; j < 6; j++) oval(gate, iron, [0.077 + j * 0.167, y, 0.07], [0.013, 0.012, 0.008]);
  }
  box(gate, iron, [0.89, 1, 0.066], [0.182, 0.213, 0.044], 0.012);
  for (const x of [0.82, 0.96]) for (const y of [0.916, 1.084]) oval(gate, brass, [x, y, 0.09], [0.009, 0.009, 0.009]);
  ring(gate, brass, [0.92, 1, 0.093], 0.037, 0.004);
  oval(gate, flat(0x0c090a), [0.92, 1, 0.09], [0.015, 0.014, 0.005]);
  box(gate, flat(0x0c090a), [0.92, 0.98, 0.09], [0.014, 0.035, 0.006]);
  box(p, wood, [0.161, 1, 0], [0.149, 2.4, 0.155]);
  const key = group(gate, 0.92, 1, 0.09);
  ring(key, brass, [0, 0, 0.103], 0.029, 0.006).rotation.y = Math.PI / 2;
  rod(key, brass, [0, 0, -0.02], [0, 0, 0.083], 0.007);
  batchParts(gate);
  key.visible = false;
  return (t: number) => {
    key.visible = t >= 10;
    const shake = 0.013 * (1 - ease(11.5, 12.43, t));
    key.position.set(
      0.92 + shake * Math.sin(21 * t),
      1 + shake * Math.cos(31 * t),
      0.094 + 0.059 * (1 - ease(11, 12.74, t)),
    );
    key.rotation.z = 0.06 * Math.cos(21 * t) * (1 - ease(11.5, 12.43, t)) - 0.79 * ease(12.79, 13.31, t);
    gate.rotation.y = 1.49 * ease(13.52, 14.68, t);
  };
}

// Timber cell adjoining the existing iron cage at the watch post.
function cell(p: T.Group) {
  const wood = grain(0x98694b, true),
    beam = grain(0x54382b, true),
    iron = mat(0x463f39, 36);
  for (const x of [-1.58, -1.048, 1.58]) {
    box(p, beam, [x, 1.31, 0], [0.143, 2.69, 0.165], 0.011);
    for (const y of [0.13, 2.42]) box(p, iron, [x, y, 0], [0.161, 0.12, 0.177]);
  }
  for (let i = 0; i < 12; i++) {
    const x = -1.43 + i * 0.255;
    box(p, wood, [x, 1.21, -2.56], [0.244, 2.54, 0.095]);
    for (const side of [-1, 1]) box(p, wood, [side * 1.56, 1.21, (i + 0.5) * -0.214], [0.086, 2.5, 0.249]);
  }
  box(p, beam, [0, 2.438, 0], [3.45, 0.184, 0.192], 0.01);
  box(p, wood, [0, 2.536, -1.28], [3.22, 0.057, 2.64]);
  for (const x of [-1.36, -1.22, 0.357, 0.54, 0.73, 0.92, 1.11, 1.3, 1.45])
    rod(p, iron, [x, 0.01, 0], [x, 2.4, 0], 0.026);
  for (const y of [0.12, 0.77, 1.84, 2.26]) box(p, beam, [0.894, y, 0], [1.34, 0.11, 0.093], 0.007);
  rod(p, iron, [-1.27, 1.918, 0], [-1.27, 1.918, 0.264], 0.018);
  rod(p, iron, [-1.27, 1.917, 0.26], [-1.27, 1.96, 0.26], 0.015);
  const latch = group(p, 0, 0.17, 0);
  return lockInsert(latch);
}

function ledger(players: T.Group) {
  const book = group(players),
    gilt = mat(0xefbe62, 39, 0xac7639),
    leather = grain(0x763317, true);
  box(book, mat(0xd6b784), [0, 0, 0], [0.21, 0.273, 0.039]);
  for (const z of [-0.024, 0.024]) {
    box(book, leather, [0, 0, z], [0.227, 0.291, 0.009], 0.005);
    for (const x of [-0.099, 0.099])
      for (const y of [-0.13, 0.13]) box(book, gilt, [x, y, z], [0.027, 0.028, 0.014], 0.002);
  }
  box(book, leather, [-0.106, 0, 0], [0.021, 0.292, 0.056], 0.01);
  for (const y of [-0.109, -0.081, 0.081, 0.109]) box(book, gilt, [-0.106, y, 0], [0.023, 0.007, 0.059]);
  box(book, gilt, [0, 0.049, 0.029], [0.135, 0.053, 0.002]);
  box(book, mat(0x331c19), [0, 0.049, 0.031], [0.128, 0.045, 0.002]);
  const label = document.createElement('canvas');
  label.width = 512;
  label.height = 128;
  const ctx = label.getContext('2d')!;
  ctx.fillStyle = '#f5c973';
  ctx.font = 'bold 89px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('LEDGER', 256, 96);
  put(
    book,
    new T.Mesh(
      new T.PlaneGeometry(0.115, 0.03),
      new T.MeshBasicMaterial({ map: new T.CanvasTexture(label), transparent: true }),
    ),
    0,
    0.049,
    0.033,
  );
  batchParts(book);
  return book;
}

// Direction-only sky. One draw on the bridge, no skybox texture or shadow pass.
function nightSky(p: T.Group) {
  const m = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 d;
    void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 d;
    float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
    void main(){
      vec3 v=normalize(d);
      float elev=max(0.,v.y);
      vec3 color=mix(vec3(.058,.103,.168),vec3(.003,.007,.022),smoothstep(0.,.41,elev));
      vec2 sky=v.zy/max(.17,abs(v.x))*338.;
      float star=hash(floor(sky));
      float spot=length(fract(sky)-.5);
      color+=smoothstep(.984,1.,star)*(1.-smoothstep(.025,.38,spot))*.52;
      float dist=distance(v,normalize(vec3(-1.,.192,.38)));
      color+=vec3(.61,.77,1.)*(.068*exp(-dist*9.)+1.7*(1.-smoothstep(.026,.028,dist)));
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  return put(p, new T.Mesh(new T.SphereGeometry(1170, 32, 16), m), 205, 0, 238);
}
type Slots = ReadonlyMap<string, { view: StickmanView }>;

// Set dressing in the town root. The only moving people are normal Rigmo stage slots.
// Follow the *evaluated* hands, including during cached playback and backwards seeks.
export function dressWatchPost(root: T.Group) {
  const room = group(root, CELL.x, CELL.y, CELL.z);
  room.name = 'Karst Timur · Blackwood timber cell';
  room.rotation.y = Math.PI;
  const unlock = cell(room);
  batchParts(room);
  // Playtest gets the physical cell. Only the film allocates its close-up
  // props, extra lights and sky. They are disposed with the town scene.
  let animate: ReturnType<typeof filmProps> | undefined;
  return (t: number, slots?: Slots) => {
    if (slots) animate ??= filmProps(root, unlock);
    animate?.(t, slots);
  };
}

function filmProps(root: T.Group, unlock: (time: number) => void) {
  const props = group(root),
    sky = nightSky(props);
  props.name = 'Blackwood · film props';
  const lamp = lantern(props),
    book = ledger(props),
    ribbon = group(props),
    red = mat(0xd71d2a, 23);
  const coach = root.getObjectByName('Copper Valley No. 27 · coach');
  const light = group(coach ?? props, 1.47, 3.115, 0);
  box(light, flat(0xffda82), [0, 0, 0], [0.022, 0.63, 0.84]);
  glow(light, [0.15, 0, 0], 7);
  const beam = put(props, new T.PointLight(0x9cbafe, 1, 7, 2));
  const tail = ring(ribbon, red, [0, 0, 0], 0.045, 0.011);
  tail.rotation.y = Math.PI / 2;
  for (const sign of [-1, 1])
    cord(
      ribbon,
      red,
      0.011,
      [0, 0.018, 0.044],
      [0.048 * sign, 0.05, 0.04],
      [0, 0.02, 0.044],
      [0.048 * sign, -0.112, 0.07],
    );
  const pool = root.userData.karstLamp as T.Vector4;
  const orientation = new T.Quaternion(),
    offset = new T.Vector3();
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  let active = false;
  props.visible = light.visible = false;
  return (t: number, slots?: Slots) => {
    const s = slots?.get('samuel')?.view,
      l = slots?.get('lizzie')?.view;
    if (!s || !l) {
      if (active) {
        props.visible = light.visible = active = false;
        unlock(0);
        pool.w = 0;
      }
      return;
    }
    props.visible = active = true;
    sky.visible = t < 10;
    light.visible = !!coach && sky.visible;
    const mine = t >= 10 && t < 43;
    unlock(t);
    book.visible = t >= 24.7;
    ribbon.visible = mine;
    lamp.o.visible = t >= 10;
    const hair = l.headGroup.getObjectByName('Whitmore hair');
    if (hair)
      hair.rotation.x =
        0.037 * Math.cos(t * 4) + 0.31 * ease(30.8, 31.65, t) + 0.08 * Math.sin(t * 13) * ease(41, 42, t);
    const flame = 0.95 + 0.054 * Math.sin(11 * t) + 0.039 * Math.cos(31 * t);
    lamp.light.intensity = (mine ? 2.85 : 4.1) * flame;
    lamp.halo.material.opacity = 0.8 * flame;
    beam.intensity = mine ? 2.4 : t >= 43 ? 2 : 0;
    beam.position.set(CELL.x - 0.58, CELL.y + 2.22, CELL.z + 0.68);
    if (t >= 43) {
      l.hands[1].getWorldPosition(lamp.o.position);
      lamp.o.rotation.set(
        0.36 * Math.sin(t * 9),
        0,
        0.47 * Math.cos(t * 8) - 0.97 * (ease(49.3, 50, t) - ease(51.7, 52.5, t)),
      );
      l.torsoCyl.getWorldPosition(beam.position).add(c.set(1.1, 1.2, 1.2));
    } else {
      lamp.o.position.set(CELL.x + 1.27, CELL.y + 1.914, CELL.z - 0.25);
      lamp.o.rotation.set(0, Math.PI, 0);
    }
    lamp.light.getWorldPosition(a);
    pool.set(a.x, a.y, a.z, t >= 10 ? flame : 0);
    if (book.visible) {
      s.hands[1].getWorldPosition(a);
      l.hands[1].getWorldPosition(b);
      book.position.copy(a).lerp(b, ease(26.51, 28.33, t));
      book.position.y += 0.034;
      book.position.x += -0.081 + 0.163 * ease(26.51, 28.33, t);
      book.rotation.set(0.11, Math.PI - 0.43 + 0.73 * ease(26, 29, t), 0.161 - 0.32 * ease(27, 29, t));
      if (t >= 40.84) {
        const tuck = ease(40.84, 41.26, t);
        l.torsoCyl.getWorldQuaternion(orientation);
        offset.set(0, -0.034, 0.148).applyQuaternion(orientation);
        l.torsoCyl.getWorldPosition(c);
        book.position.lerp(c.add(offset), tuck);
        book.quaternion.slerp(orientation, tuck);
      }
    }
    if (mine) {
      a.set(0, -0.115, -0.201);
      l.headGroup.localToWorld(a);
      l.hands[0].getWorldPosition(b);
      s.hands[1].getWorldPosition(c);
      s.elbows[1].getWorldPosition(ribbon.position);
      c.lerp(ribbon.position, 0.32);
      ribbon.position
        .copy(a)
        .lerp(b, ease(30.37, 30.73, t))
        .lerp(c, ease(32.14, 33.14, t));
      ribbon.rotation.set(0, Math.PI, 0.17 * Math.sin(t * 4) * (1 - ease(32, 33, t)));
    }
  };
}
