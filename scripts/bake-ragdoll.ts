/**
 * scripts/bake-ragdoll.ts — CLI Deterministic Ragdoll Keyframe Baker untuk Produksi Film (24 fps).
 *
 * Dua mode pemakaian:
 *
 * 1) Bake seluruh keyframe `kind: "ragdoll"` di dalam file scene film (`.scene.json`):
 *    npm run bake-ragdoll -- --scene input.scene.json --out output.scene.json [--force]
 *
 * 2) Bake satu klip ragdoll mandiri ke file `.ragdoll.json`:
 *    npm run bake-ragdoll -- --map town --x 45.2 --z -1.2 --heading -90 --ix 7.2 --iy 2.8 --iz -2.4 --out jack-hit.ragdoll.json
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { buildTerrain, type MapId } from '../src/sim/world';
import { FIXED_DT } from '../src/sim/engine';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { ActionMachine } from '../src/sim/actionMachine';
import { bakeRagdollClip } from '../src/sim/ragdollBaker';
import {
  FPS,
  parseFilm,
  ragdollFrames,
  type Film,
  type JumpKey,
  type Move,
  type RagdollKey,
} from '../src/studio/scene';

function parseArgs(argv: string[]): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const rest = a.slice(2);
      const eq = rest.indexOf('=');
      if (eq > 0) {
        out[rest.slice(0, eq)] = rest.slice(eq + 1);
        continue;
      }
      const next = argv[i + 1];
      if (!next || (next.startsWith('--') && isNaN(Number(next)))) {
        out[rest] = true;
      } else {
        out[rest] = next;
        i++;
      }
    } else if (a.includes('=')) {
      const eq = a.indexOf('=');
      out[a.slice(0, eq)] = a.slice(eq + 1);
    }
  }
  return out;
}

function numArg(args: Record<string, string | boolean>, key: string, fallback: number): number {
  const raw = args[key];
  if (raw === undefined || typeof raw === 'boolean') return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function boolArg(args: Record<string, string | boolean>, key: string, fallback: boolean): boolean {
  const raw = args[key];
  if (raw === undefined) return fallback;
  if (typeof raw === 'boolean') return raw;
  return raw !== 'false' && raw !== '0';
}

function bakeFilmSceneFile(scenePath: string, outPath: string, force: boolean) {
  const rawJson = JSON.parse(fs.readFileSync(scenePath, 'utf8'));
  const film: Film = parseFilm(rawJson);
  const terrain = buildTerrain(film.map);

  const ragdollKeys = film.keys
    .filter((k): k is RagdollKey => k.kind === 'ragdoll')
    .sort((a, b) => a.frame - b.frame);

  let bakedCount = 0;
  for (const rk of ragdollKeys) {
    if (rk.baked && !force) continue;
    const actor = film.actors.find((a) => a.id === rk.actor);
    if (!actor) continue;

    // Simulasikan pergerakan aktor dari frame 0 sampai tepat `rk.frame` agar pose & kecepatan masuk akurat!
    const moves = film.keys
      .filter((k): k is Move => k.kind === 'move' && k.actor === actor.id)
      .sort((a, b) => a.frame - b.frame);
    const jumps = film.keys
      .filter((k): k is JumpKey => k.kind === 'jump' && k.actor === actor.id)
      .sort((a, b) => a.frame - b.frame);
    const jumpMap = new Map(jumps.map((j) => [j.frame, j]));

    const commands = new Map<number, Move>();
    let prev = 0;
    for (const m of moves) {
      for (const prevRk of ragdollKeys) {
        if (prevRk.actor === actor.id && prevRk.id !== rk.id && prevRk.frame >= prev && prevRk.frame < m.frame) {
          prev = Math.max(prev, prevRk.frame + ragdollFrames(prevRk));
        }
      }
      if (m.frame > prev) commands.set(prev, m);
      prev = Math.max(prev, m.frame);
    }

    const start = moves.find((m) => m.frame === 0) ?? actor;
    const loco = new Locomotion(terrain);
    loco.reset(start.x, start.z, (start.heading * Math.PI) / 180, start.y);
    const rig = new Rig(loco);
    rig.update(1, 0);
    const actions = new ActionMachine(loco, rig);

    for (let f = 0; f < rk.frame; f++) {
      const to = commands.get(f);
      if (to) {
        const dist = Math.hypot(to.x - loco.x, to.z - loco.z);
        if (dist > 0.025) loco.moveTo(to.x, to.z, (dist * FPS) / Math.max(1, to.frame - f) * 1.14, false, to.y);
        else loco.stopCommand();
        loco.faceTo((to.heading * Math.PI) / 180);
      }
      const jk = jumpMap.get(f);
      if (jk) actions.triggerJump({ height: jk.height, power: jk.power, toX: jk.toX, toZ: jk.toZ });
      for (let tick = 1; tick <= 5; tick++) {
        actions.step(FIXED_DT, undefined, (f + tick / 5) / FPS);
      }
    }

    const inAir = actions.state === 'airborne';
    rk.baked = bakeRagdollClip({
      terrain,
      startX: inAir ? actions.airX : loco.x,
      startZ: inAir ? actions.airZ : loco.z,
      startY: inAir ? actions.airY : loco.groundS.value,
      headingDeg: (loco.heading * 180) / Math.PI,
      initialVx: inAir ? actions.airVx : loco.vx,
      initialVy: inAir ? actions.airVy : 0,
      initialVz: inAir ? actions.airVz : loco.vz,
      impulse: rk.impulse,
      hitPointOffset: rk.hitPointOffset,
      includeRevive: rk.includeRevive,
      fatal: rk.fatal,
      fps: FPS,
      fromExistingPose: actions.curWorldPose,
    });
    bakedCount++;
    console.log(
      `[BAKE] Aktor "${actor.name}" @ frame ${rk.frame}: ${rk.baked.durationFrames} frame (${rk.baked.restOrientation}) → berdiri di (${rk.baked.endPlacement.x}, ${rk.baked.endPlacement.z})`
    );
  }

  const verified = parseFilm(film);
  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(verified, null, 2));
  console.log(`Selesai: ${bakedCount} keyframe ragdoll di-bake ke ${outPath}`);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(
      [
        'Pemakaian Ragdoll Keyframe Baker:',
        '  1) Bake scene film (.scene.json):',
        '     npm run bake-ragdoll -- --scene in.scene.json --out out.scene.json [--force]',
        '  2) Bake klip mandiri (.ragdoll.json):',
        '     npm run bake-ragdoll -- --map town --x 0 --z 2 --heading 0 --ix 6.5 --iy 2.5 --iz 0 --revive true --out clip.ragdoll.json',
      ].join('\n')
    );
    return;
  }

  if (typeof args.scene === 'string') {
    const inFile = args.scene;
    const outFile = typeof args.out === 'string' ? args.out : inFile;
    bakeFilmSceneFile(inFile, outFile, boolArg(args, 'force', false));
    return;
  }

  const map: MapId = args.map === 'arena' ? 'arena' : 'town';
  const terrain = buildTerrain(map);
  const startX = numArg(args, 'x', 0);
  const startZ = numArg(args, 'z', 2);
  const startY = args.y !== undefined ? numArg(args, 'y', 0) : undefined;
  const headingDeg = numArg(args, 'heading', 0);
  const initialVx = numArg(args, 'vx', 0);
  const initialVy = numArg(args, 'vy', 0);
  const initialVz = numArg(args, 'vz', 0);
  const ix = numArg(args, 'ix', 6.2);
  const iy = numArg(args, 'iy', 2.5);
  const iz = numArg(args, 'iz', 0);
  const fps = Math.round(numArg(args, 'fps', 24));
  const fatal = boolArg(args, 'fatal', false);
  const includeRevive = boolArg(args, 'revive', !fatal);

  const clip = bakeRagdollClip({
    terrain,
    startX,
    startZ,
    startY,
    headingDeg,
    initialVx,
    initialVy,
    initialVz,
    impulse: [ix, iy, iz],
    includeRevive,
    fatal,
    fps,
  });

  const json = JSON.stringify(clip, null, 2);
  if (typeof args.out === 'string') {
    fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
    fs.writeFileSync(args.out, json);
    console.log(
      `[BAKE OK] ${clip.durationFrames} frame @ ${clip.fps}fps | settle F${clip.settleFrame} (${clip.restOrientation}) | revive=${clip.includedRevive} | end=(${clip.endPlacement.x}, ${clip.endPlacement.z}) -> ${args.out} (${(Buffer.byteLength(json) / 1024).toFixed(1)} KB)`
    );
  } else {
    console.log(json);
  }
}

main();
