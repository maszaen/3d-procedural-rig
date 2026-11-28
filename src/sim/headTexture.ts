import * as THREE from 'three';

/** Warna dasar kepala. Koordinat berupa bujur/lintang, sambungan tekstur di belakang. */
export function makeHeadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const g = canvas.getContext('2d')!;
  const scale = canvas.width / 360;
  g.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);

  const skin = g.createLinearGradient(0, -65, 0, 90);
  skin.addColorStop(0, '#ffe9d0');
  skin.addColorStop(0.62, '#ffe1c6');
  skin.addColorStop(1, '#f2c1aa');
  g.fillStyle = skin;
  g.fillRect(-180, -90, 360, 180);
  for (const cheek of [-42, 42]) {
    g.save();
    g.translate(cheek, 19);
    g.scale(1.6, 1);
    const blush = g.createRadialGradient(0, 0, 0, 0, 0, 27);
    blush.addColorStop(0, 'rgba(236, 148, 130, 0.23)');
    blush.addColorStop(1, 'rgba(236, 148, 130, 0)');
    g.fillStyle = blush;
    g.fillRect(-27, -27, 54, 54);
    g.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}
