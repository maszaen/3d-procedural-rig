import * as THREE from 'three';

/** Tiga tingkat terang untuk material kartun: bayangan, tengah, terang. */
export function toonGradient(): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([168, 174, 186, 255, 228, 232, 240, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Cahaya yang tetap sampai ke sisi tokoh yang membelakangi lampu dan ke bagian yang terbayangi, 0..1. Diatur look (`charFill`):
 * 0 = hitungan fisikanya apa adanya, makin besar makin rata, seperti gambar untuk anak-anak.
 */
export const characterFill = { value: 0.42 };
const PARS = THREE.ShaderChunk.lights_physical_pars_fragment.replace('void RE_Direct_Physical', `uniform float charFill;
/** Bayangan benda lain untuk lampu yang sedang dihitung, lalu terang yang benar-benar sampai dan yang mungkin sampai. */
float charShadow = 1., charGot = 0., charFull = 0.;
void RE_Direct_Physical`).replace('vec3 irradiance = dotNL * directLight.color;', `float charLit = dotNL * charShadow, charSum = dot( directLight.color, vec3( .2126, .7152, .0722 ) );
	charShadow = 1.; charGot += charSum * charLit; charFull += charSum;
	vec3 irradiance = charLit * directLight.color;
	reflectedLight.directDiffuse += charFill * ( 1. - charLit ) * directLight.color * BRDF_Lambert( material.diffuseColor );`);
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= (\( directLight\.visible && receiveShadow \))/g, 'charShadow = $1');
/**
 * Bahan kepala, tangan, rambut, telinga, dan bulu kuda: shader fisika yang sama dengan bajunya, jadi terang, sisi gelap, dan
 * bayangan benda lain dihitung dari lampu sungguhan (mesh-nya harus `receiveShadow`).
 * Mata, alis, dan mulut tidak memakainya: warnanya tetap seperti digambar, supaya tatapannya tidak ikut memudar.
 *
 * `keep` = warna aslinya dijaga, untuk kulit dan rambut: kulit putih tetap terbaca kulit putih di bayangan, di lampu jingga, maupun di
 * cahaya bulan. Tanpa ini kulit yang menggelap terbaca cokelat. Nilainya = tambahan terang di sisi gelap.
 */
export function characterMaterial({ keep, ...o }: THREE.MeshStandardMaterialParameters & { keep?: number } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.88, ...o });
  if (keep !== undefined) m.defines = { ...m.defines, CHAR_KEEP: keep.toFixed(3) };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.charFill = characterFill;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', PARS)
      .replace('#include <lights_fragment_begin>', LIGHTS)
      .replace('#include <opaque_fragment>', `
      #ifdef CHAR_KEEP
        vec3 charWeigh = vec3( .2126, .7152, .0722 ), charOwn = max( diffuseColor.rgb, vec3( .0005 ) ), charLight = outgoingLight / charOwn;
        float charDark = charFull > 1e-4 ? 1. - charGot / charFull : 0.;
        charLight = mix( charLight, vec3( dot( charLight, charWeigh ) ), .6 );
        outgoingLight = mix( charOwn, vec3( dot( charOwn, charWeigh ) * 1.1 ), .2 * charDark ) * charLight * ( 1. + CHAR_KEEP * charDark );
      #endif
      #include <opaque_fragment>`);
  };
  return m;
}
