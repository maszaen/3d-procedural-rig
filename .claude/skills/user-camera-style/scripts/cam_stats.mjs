// Ringkasan gaya kamera dari berkas scene (kamera buatan user) — untuk memperbarui skill user-camera-style.
// Pakai: node .claude/skills/user-camera-style/scripts/cam_stats.mjs projects/<project>/scenes/<scene>.json [--dense 6]
//   --dense N : shot dengan jarak key rata-rata < N frame dianggap jalur hasil ekspor kode (bukan buatan user) → ditandai.
import fs from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('pakai: node cam_stats.mjs projects/<project>/scenes/<scene>.json');
  process.exit(2);
}
const denseArg = process.argv.indexOf('--dense');
const DENSE = denseArg > 0 ? Number(process.argv[denseArg + 1]) : 6;
const j = JSON.parse(fs.readFileSync(file, 'utf8')).cinematography;
const H = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const cuts = [...j.cuts].sort((a, b) => a.frame - b.frame);
const lastFrame = Math.max(...j.cameras.flatMap((c) => c.transformKeys.map((k) => k.frame)), cuts.at(-1).frame + 1);

cuts.forEach((c, i) => {
  const cam = j.cameras.find((x) => x.id === c.cameraId);
  const end = cuts[i + 1]?.frame ?? c.end ?? lastFrame;
  const T = cam.transformKeys.filter((k) => k.frame >= c.frame - 1 && k.frame <= end + 1);
  const gaps = T.slice(1).map((k, ix) => k.frame - T[ix].frame);
  const avgGap = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 0;
  const auto = gaps.length > 6 && avgGap < DENSE;
  console.log(`\n== Shot ${i + 1} · ${cam.name} · ${((end - c.frame) / 24).toFixed(1)} s · ${T.length} key${auto ? ' · [JALUR KODE, bukan buatan user]' : ''}`);
  if (auto) return;
  T.forEach((k, ix) => {
    const nx = T[ix + 1];
    const mv = nx ? H(k.eye, nx.eye) : 0;
    const sp = nx ? mv / ((nx.frame - k.frame) / 24) : 0;
    const rot = (k.rot ?? []).map((v) => Math.round(v));
    const ch = k.chCurves ? [...new Set(Object.values(k.chCurves).map((v) => v.preset))].join('/') : '';
    console.log(
      `  +${String(k.frame - c.frame).padStart(4)}f  tinggi ${k.eye[1].toFixed(1).padStart(6)}  rot(tilt,pan) ${JSON.stringify(rot.slice(0, 2))}  ` +
        `ease ${k.curve?.preset}${ch ? ' [' + ch + ']' : ''}  → gerak ${mv.toFixed(1)} m @ ${sp.toFixed(1)} m/s`
    );
  });
  const L = cam.lensKeys.map((k) => `+${k.frame - c.frame}f:${Math.round(k.focal)}mm`).join(' ');
  console.log(`  lensa: dasar ${cam.focal}mm ${L ? '· key ' + L : ''} · f/${cam.fstop ?? '-'} · shake key ${cam.shakeKeys.length}`);
  const tr = (cam.trackKeys ?? []).map((k) => `+${k.frame - c.frame}f aim${k.aim} fol${k.follow} ${String(k.actorId).replace('world:', '')}`);
  if (tr.length) console.log(`  tracking: ${tr.join(' | ')}`);
  const sm = (cam.smoothKeys ?? []).map((k) => `+${k.frame - c.frame}f pos${k.position} trk${k.track}`);
  if (sm.length) console.log(`  smoothness: ${sm.join(' | ')}`);
});
