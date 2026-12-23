/** Rekam lari Ranger untuk The Last Bloom · Gold Run → src/films/last_bloom/gold_run/ride.json.
 *  npx esbuild scripts/bake-gold-run.ts --bundle --platform=node --outfile=scripts/.bake.cjs && node scripts/.bake.cjs
 *  Gerak Caleb di gerbong dihitung terhadap rekaman ini, jadi ulangi keduanya bersama-sama. */
import { writeFileSync } from 'node:fs';
import { Terrain } from '../src/sim/terrain';
import { Kit } from '../src/sim/kit';
import { buildTown } from '../src/sim/town';
import { HorseModel } from '../src/sim/horseModel';
import { bakeRide, packRide } from '../src/films/last_bloom/gold_run/ride';

const ground = new Terrain();
buildTown(new Kit(ground, false));
writeFileSync('src/films/last_bloom/gold_run/ride.json', JSON.stringify(packRide(bakeRide(new HorseModel(), ground))));
