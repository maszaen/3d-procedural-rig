/** Batu gua untuk semua lorong: bahan bercahaya sendiri (tanpa lampu global), warna kapur, dan pahatan stalaktit. */
import * as THREE from 'three';
import { caveLampShader, caveLight, settleCave } from './caveLight';
import { lampShader } from './watchPost';
import { mulberry32 } from './mathx';

const { abs, sin, cos, PI } = Math;

// Pencahayaan lokal mengikuti jarak ke kamera. Cahaya siang hanya masuk
// sampai tikungan pertama. Di kedalaman, aliran air memberi warna pantulan.
// Di film lampunya lampu film (caveLight.ts).
export function rockMaterial(map: THREE.Texture, lamp: THREE.Vector4, own = false, smooth = false) {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, map, side: THREE.DoubleSide, fog: false });
  mat.onBeforeCompile = shader => {
    shader.uniforms.handLamp = { value: lamp };
    Object.assign(shader.uniforms, caveLight);
    shader.vertexShader = (own ? 'attribute float day; varying float caveDay;\n' : '') + (smooth ? 'varying vec3 caveN;\n' : '') + 'varying vec3 caveP;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n caveP = position;' + (own ? ' caveDay = day;' : '') + (smooth ? ' caveN = normal;' : ''));
    shader.fragmentShader = lampShader + caveLampShader + (own ? 'varying float caveDay;\n' : '') + (smooth ? 'varying vec3 caveN;\n' : '') + 'uniform vec4 handLamp; varying vec3 caveP;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 n = cross(dFdx(caveP),dFdy(caveP));
      float nl = dot(n,n);
      // Segitiga yang terpotong tepat di tepi gambar tidak punya arah: anggap menghadap ke atas.
      n = nl > 0. && nl < 1e20 ? n / sqrt(nl) : vec3(0.,1.,0.);${smooth ? `
      // Batu yang dipahat halus: lengkungnya dari titik-titiknya, bukan dari segitiganya.
      vec3 curved = normalize(caveN); n = normalize(mix(curved * (dot(curved, n) < 0. ? -1. : 1.), n, .1));` : ''}
      vec3 view = cameraPosition - caveP;
      float d = length(view);
      float daylight = ${own ? 'caveDay' : '1. - smoothstep(177., 253., caveP.z)'};
      float lambert = max(0., dot(n, normalize(vec3(-.46,.74,-.54))));
      float facing = abs(dot(n, normalize(view)));
      float warm = (0.16 + .84 * facing) / (1. + d*d*.0048);
      float grain = sin(caveP.x*.27 + caveP.z*.13) + .31*sin(caveP.z*.87 + caveP.x*.31);
      float layer = caveP.y + caveP.x*.12 + grain;
      float strata = .93 + .049*sin(layer*4.) + .035*sin(layer*13.) - .14*pow(.5+.5*cos(layer*2.3),12.);
      float bounce = .48 + .52 * smoothstep(-.82,.85, sin(caveP.z*.12 + caveP.x*.042));
      vec3 fill = vec3(.15,.25,.35)*(.24+1.05*lambert)*bounce;
      fill += vec3(.027,.115,.127) * smoothstep(.32,.95, -n.y) * bounce;
      // Dim the explorer's camera light before applying local contact shadows.
      if(handLamp.w>0.) warm*=.09;
      warm*=caveMood.x; fill*=caveMood.y;
      vec3 light = fill + vec3(.83,.61,.34)*warm;
      if(caveP.z>2028.) light = (light + lamplight(caveP,n))*postShadow(caveP);
      // A single moving practical and moisture lobe, evaluated only on nearby
      // limestone. No extra texture fetch or screen-space reflection pass.
      vec3 glint=vec3(0.);
      if(handLamp.w>0.){
        vec3 l=handLamp.xyz-caveP;
        float d2=dot(l,l);
        if(d2<121.){
          vec3 L=normalize(l), V=normalize(view);
          if(dot(n,V)<0.) n=-n;
          float wet=smoothstep(.47,.94,.68+grain*.16+.13*sin(11.*layer));
          vec3 energy=vec3(1.,.49,.152)*handLamp.w*(1.-smoothstep(72.,121.,d2))/(.52+d2);
          float facingLamp=max(dot(n,L),0.);
          light+=energy*(.33+3.15*facingLamp);
          float spec=pow(max(dot(n,normalize(L+V)),0.),mix(9.,46.,wet));
          float fresnel=.05+.95*pow(1.-clamp(dot(n,V),0.,1.),4.);
          glint=energy*spec*wet*(.12+fresnel)+vec3(.014,.039,.055)*fresnel*wet;
          diffuseColor.rgb*=1.-.17*wet;
        }
      }
      vec3 shine, facingEye = dot(n, view) < 0. ? -n : n;
      light += caveLamps(caveP, facingEye, normalize(view), smoothstep(.47,.94,.68+grain*.16+.13*sin(11.*layer)), shine); glint += shine;
      light += daylight * caveMood.z * (.16 + .73*lambert) * vec3(1.,.93,.79);
      float air = mix(.013,.003,daylight);
      float haze = 1.-exp(-max(d-12.,0.)*air);
      diffuseColor.rgb = mix(diffuseColor.rgb * light * strata + glint, vec3(.005,.014,.023), haze);
    `);
  };
  mat.customProgramCacheKey = () => (own ? 'cave-own-day' : 'cave') + (smooth ? '-smooth' : '');
  mat.onBeforeRender = settleCave;
  return mat;
}

export function limestone(x: number, y: number, z: number, k: number, wet = 0) {
  const seam = .5 + .29 * sin(y * .83 + x / 5) + .19 * cos(z / 5 - x / 8 + y / 3);
  const tint = .87 + .09 * sin(x * 1.37 - z * .62) + .06 * cos(z * 1.33 + y * .8);
  const b = k * tint;
  return [x, y, z, (x + y * .44) / 5, (z - .74 * y) / 5,
    b * (.36 + .21 * seam - .18 * wet), b * (.32 + .15 * seam + .15 * wet),
    b * (.29 + .065 * seam + .19 * wet)];
}

/** Pemahat stalaktit, pilar, stalagmit, dan runtuhan. Semuanya jadi satu geometri. `day` = terang siang di sebuah titik. */
export function sculptor(seedling: number, day?: (x: number, y: number, z: number) => number) {
  const random = mulberry32(seedling);
  const pos: number[] = [], col: number[] = [], uv: number[] = [], indices: number[] = [], lit: number[] = [];
  // Profil berjumbai di pangkal, jalur endapan kalsit memanjang ke ujung.
  function formation(x: number, y: number, z: number, radius: number, length: number,
    kind: 'column' | 'stalactite' | 'mound' | 'talus', keep = true, fine = 1) {
    const column = kind === 'column', rubble = kind === 'talus';
    const wide = column ? 15 : rubble ? 7 : 8, tall = column ? 16 : rubble ? 4 : 6;
    const seed = random() * PI * 2, shade = .52 + random() * .66;
    const start = pos.length / 3;
    // Benjolannya diundi per titik kasar. Yang dipahat lebih halus (`fine`) meluruskannya, jadi bentuknya batu yang sama.
    const bumps = Array.from({ length: tall + 1 }, () => Array.from({ length: wide }, () => random()));
    const ribAt = (a: number, t: number, more: number) => .91 + .23 * sin(a*5+t+seed) + .083 * sin(a*11+seed) + more*.11;
    /** Nilai di sudut-sudut kasarnya, dilengkungkan di antaranya. */
    const between = (row: number, j: number, get: (r: number, k: number) => number) => {
      const y = row / fine, x = j / fine, r0 = Math.min(tall, Math.floor(y)), i = Math.floor(x), u = x - i, v = y - r0, cr = (p: number, q: number, s: number, w: number, k: number) => q + .5*k*(s-p + k*(2*p-5*q+4*s-w + k*(3*(q-s)+w-p)));
      const line = (r: number) => { const c = Math.max(0, Math.min(tall, r)); return cr(get(c, (i+wide-1)%wide), get(c, i%wide), get(c, (i+1)%wide), get(c, (i+2)%wide), u); };
      return cr(line(r0-1), line(r0), line(r0+1), line(r0+2), v);
    };
    const sides = wide * fine, rings = tall * fine;
    for (let row = 0; row <= rings; row++) {
      const t = row / rings;
      const shape = column ? .56 + .94 * Math.pow(abs(2*t-1), 3) + .14 * sin(t*13+seed) + .075 * cos(t*35+seed)
        : rubble ? Math.pow(sin(PI*t), .44) : Math.pow(1-t, kind === 'mound' ? .61 : 1.55);
      for (let j = 0; j < sides; j++) {
        const a = 2 * PI * j / sides + seed;
        const own = (r: number, k: number) => ribAt(2 * PI * k / wide + seed, r / tall, bumps[r][k]);
        // Pahatan halusnya: kerutan tetes di stalaktit, benjolan kecil di runtuhan.
        const grit = fine === 1 ? 0 : rubble ? .05*sin(a*3+t*9+seed)*sin(t*7+a*2) + .035*sin(a*8+t*17+seed*3) + .02*sin(a*19-t*31) : .034*sin(t*tall*7+2.2*sin(a*3+seed)+seed) + .022*sin(a*13+t*4+seed) + .016*sin(a*23+t*19);
        const rib = fine === 1 ? ribAt(a, t, bumps[row][j]) : between(row, j, own) + grit;
        const r = shape * radius * rib;
        const px = x + r * cos(a) + .32 * radius * t * cos(seed) + (column ? .23 * radius * sin(8*t+seed) : 0);
        const pz = z + r * sin(a) * (rubble ? .79 : 1) + .23 * radius * t * sin(seed);
        const py = y + length*t + r * .16 * sin(2*a + row / fine);
        if (!keep) continue;
        const p = limestone(px, py, pz, shade * (rubble ? .63 : .94 + .18 * (fine === 1 ? sin(a * 5) : between(row, j, (_, k) => sin((2 * PI * k / wide + seed) * 5)) + .5 * grit)));
        pos.push(px,py,pz);
        if (day) lit.push(day(px,py,pz));
        uv.push(p[3],p[4]);
        col.push(p[5],p[6],p[7]);
        if (row) {
          const v = start + row*sides + j, w = start + row*sides + (j+1)%sides;
          indices.push(v-sides,v,w,w,w-sides,v-sides);
        }
      }
    }
  }
  return {
    random, formation,
    geometry() {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      if (day) geo.setAttribute('day', new THREE.Float32BufferAttribute(lit, 1));
      geo.setIndex(indices);
      return geo;
    },
  };
}
