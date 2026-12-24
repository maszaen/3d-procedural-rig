/** Ikon garis kecil untuk grafis film, digambar di kotak 24 × 24. Tambahkan yang baru di sini supaya semua grafis bisa memakainya. */
export const ICONS = {
  lokasi: { label: 'Location', path: 'M12 20.6s-6.2-5.4-6.2-10.2a6.2 6.2 0 0 1 12.4 0c0 4.8-6.2 10.2-6.2 10.2z M12 12.6a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z' },
  tetes: { label: 'Water', path: 'M12 3.6c3 3.7 5.7 6.9 5.7 10.3a5.7 5.7 0 0 1-11.4 0c0-3.4 2.7-6.6 5.7-10.3z M9.3 14.2a2.8 2.8 0 0 0 2.5 2.8' },
  kolam: { label: 'Pond', path: 'M3.6 8c1.4 0 1.4 1.3 2.8 1.3S7.8 8 9.2 8s1.4 1.3 2.8 1.3S13.4 8 14.8 8s1.4 1.3 2.8 1.3S19 8 20.4 8 M3.6 12.2c1.4 0 1.4 1.3 2.8 1.3s1.4-1.3 2.8-1.3 1.4 1.3 2.8 1.3 1.4-1.3 2.8-1.3 1.4 1.3 2.8 1.3 1.4-1.3 2.8-1.3 M3.6 16.4c1.4 0 1.4 1.3 2.8 1.3s1.4-1.3 2.8-1.3 1.4 1.3 2.8 1.3 1.4-1.3 2.8-1.3 1.4 1.3 2.8 1.3 1.4-1.3 2.8-1.3' },
  larutan: { label: 'Solution', path: 'M9.2 3.8h5.6 M10.3 3.8v5.1l-4.7 8.5a2 2 0 0 0 1.8 3h9.2a2 2 0 0 0 1.8-3l-4.7-8.5V3.8 M8.1 14.4h7.8' },
  pantau: { label: 'Monitoring', path: 'M12 3.4l6.8 2.5v5.3c0 4.3-2.8 7.5-6.8 9.4-4-1.9-6.8-5.1-6.8-9.4V5.9L12 3.4z M8.7 11.9l2.4 2.4 4.3-4.7' },
} satisfies Record<string, { label: string; path: string }>;
export type IconId = keyof typeof ICONS;
export const ICON_CHOICES = Object.entries(ICONS).map(([id, { label }]) => ({ id, label }));

/** Ikon di tengah (x, y), selebar `size` piksel. */
export function drawIcon(g: CanvasRenderingContext2D, id: string, x: number, y: number, size: number, color: string, weight = 1.9) {
  const k = size / 24;
  g.save();
  g.translate(x - size / 2, y - size / 2);
  g.scale(k, k);
  g.strokeStyle = color;
  g.lineWidth = weight;
  g.lineCap = g.lineJoin = 'round';
  g.stroke(new Path2D((ICONS[id as IconId] ?? ICONS.lokasi).path));
  g.restore();
}
