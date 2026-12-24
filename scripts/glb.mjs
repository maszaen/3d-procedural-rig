/** Mengemas model hasil skrip jadi satu GLB ringan: posisi 16 bit, arah dan warna 8 bit. Dipakai `trees/bake.mjs` dan `rocks/bake.mjs`. */
export class Glb {
  constructor(maker) {
    this.maker = maker;
    this.at = 0;
    Object.assign(this, { chunks: [], views: [], accessors: [], nodes: [], meshes: [] });
  }
  store(array, target) {
    const b = Buffer.from(array.buffer, array.byteOffset, array.byteLength), pad = (4 - (b.length % 4)) % 4;
    this.chunks.push(b, Buffer.alloc(pad));
    this.views.push({ buffer: 0, byteOffset: this.at, byteLength: b.length, target });
    this.at += b.length + pad;
    return this.views.length - 1;
  }
  /** Tambah satu model. `scale` = angka terbesar di posisinya. Titik disusun bersisian (stride 4 byte) seperti yang diminta glTF. */
  add(name, m, scale) {
    const n = m.position.length / 3, pos = new Int16Array(n * 4), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), lo = [32767, 32767, 32767], hi = [-32767, -32767, -32767];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const v = Math.round((m.position[i * 3 + k] / scale) * 32767);
      pos[i * 4 + k] = v;
      lo[k] = Math.min(lo[k], v);
      hi[k] = Math.max(hi[k], v);
      nor[i * 4 + k] = Math.round(m.normal[i * 3 + k] * 127);
    }
    for (let i = 0; i < n * 4; i++) col[i] = Math.round(m.color[i] * 255);
    const view = (array, extra, stride) => {
      const bufferView = this.store(array, 34962);
      if (stride) this.views[bufferView].byteStride = stride;
      return this.accessors.push({ bufferView, count: n, ...extra }) - 1;
    };
    const attributes = {
      POSITION: view(pos, { componentType: 5122, normalized: true, type: 'VEC3', min: lo, max: hi }, 8),
      NORMAL: view(nor, { componentType: 5120, normalized: true, type: 'VEC3' }, 4),
      ...(m.uv ? { TEXCOORD_0: view(new Float32Array(m.uv), { componentType: 5126, type: 'VEC2' }) } : {}),
      COLOR_0: view(col, { componentType: 5121, normalized: true, type: 'VEC4' }),
    };
    const big = n > 65535, index = big ? new Uint32Array(m.index) : new Uint16Array(m.index), bufferView = this.store(index, 34963);
    this.meshes.push({ name, primitives: [{ attributes, indices: this.accessors.push({ bufferView, componentType: big ? 5125 : 5123, count: index.length, type: 'SCALAR' }) - 1 }] });
    this.nodes.push({ name, mesh: this.meshes.length - 1, scale: [scale, scale, scale] });
  }
  bytes() {
    const { nodes, meshes, accessors, views } = this, json = Buffer.from(JSON.stringify({ asset: { version: '2.0', generator: `Rigmo ${this.maker}` }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, accessors, bufferViews: views, buffers: [{ byteLength: this.at }] }));
    const pad = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]), bin = Buffer.concat(this.chunks), head = Buffer.alloc(12), h1 = Buffer.alloc(8), h2 = Buffer.alloc(8);
    head.write('glTF');
    head.writeUInt32LE(2, 4);
    head.writeUInt32LE(12 + 8 + pad.length + 8 + bin.length, 8);
    h1.writeUInt32LE(pad.length, 0);
    h1.write('JSON', 4);
    h2.writeUInt32LE(bin.length, 0);
    h2.write('BIN\0', 4);
    return Buffer.concat([head, h1, pad, h2, bin]);
  }
}
